import { expect, test, type Page } from "@playwright/test";
import { totpCode } from "../src/lib/totp";

const password = "Correct-Horse-9";
const email = `e2e-${Date.now()}@example.com`;
let adminSecret = "";

const appRoutes = [
  "/app",
  "/app/projects",
  "/app/employees",
  "/app/tailgates",
  "/app/meetings",
  "/app/training",
  "/app/inspections",
  "/app/incidents",
  "/app/check-in",
  "/app/documents",
  "/app/iipp",
  "/app/heat",
  "/app/smoke",
  "/app/regulatory",
  "/app/guidance",
  "/app/packets",
  "/app/sign",
  "/app/audit",
  "/app/settings",
];

const hiddenRoutes = [
  "/bids",
  "/app/bids",
  "/app/bids/prequal",
  "/app/opportunities",
  "/app/solicitations",
  "/app/public-works",
  "/app/contracts",
  "/app/licensing",
  "/app/permits",
  "/app/jurisdictions",
  "/app/local-rules",
];

function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  return problems;
}

async function signIn(page: Page, user = email, pass = password) {
  await page.goto("/sign-in");
  await page.locator("#field-email").fill(user);
  await page.locator("#field-password").fill(pass);
  if (adminSecret) await page.locator("#field-totp").fill(totpCode(adminSecret));
  await page.locator("#content form button[type=submit]").click();
}

async function enrollAdmin(page: Page) {
  await expect(page).toHaveURL(/\/app\/mfa$/);
  const heading = page.getByRole("heading", { name: "Admin authenticator" });
  const offline = page.getByText("You're offline");
  await expect(heading.or(offline)).toBeVisible({ timeout: 15_000 });
  if (await offline.isVisible()) await page.reload();
  await expect(heading).toBeVisible({ timeout: 15_000 });
  adminSecret = (await page.locator("#content .font-mono").innerText()).trim();
  await page.locator("#field-code").fill(totpCode(adminSecret));
  await page.getByRole("button", { name: "Turn on authenticator" }).click();
  await expect(page.getByText("Save these recovery codes")).toBeVisible();
}

async function openCreateForm(page: Page) {
  const details = page.locator("details.card").first();
  if (!(await details.evaluate((node) => (node as HTMLDetailsElement).open))) await details.locator("summary").click();
}

test.describe.configure({ mode: "serial" });

test("health endpoint reports the database and version", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body).toMatchObject({ ok: true, db: "up" });
  expect(body.version).toMatch(/^\d+\.\d+\.\d+/);
});

test("public pages send security headers with a per-request CSP nonce", async ({ request }) => {
  const first = await request.get("/");
  const second = await request.get("/");
  const csp = first.headers()["content-security-policy"];
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toMatch(/'nonce-[^']+'/);
  expect(csp).not.toBe(second.headers()["content-security-policy"]);
  expect(first.headers()["strict-transport-security"]).toContain("max-age=");
  expect(first.headers()["x-content-type-options"]).toBe("nosniff");
  expect(first.headers()["x-powered-by"]).toBeUndefined();
});

test("marketing pages return 200 and appear in the sitemap", async ({ page, request }) => {
  for (const path of ["/features", "/help", "/contact", "/demo", "/security"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
  }
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  for (const path of ["/features", "/help", "/contact", "/demo", "/security", "/pricing"]) {
    expect(xml).toContain(path);
  }
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Features" }).first()).toBeVisible();
  await expect(page.locator("footer")).toContainText("Help Center");
  await expect(page.locator("footer")).toContainText("Security and Privacy");
});

test("demo and inquiry forms show fields and a safe failure when Netlify Forms is unavailable", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { level: 1, name: "Book a FieldBrim demo" })).toBeVisible();
  await page.getByLabel("Your name").fill("Demo Person");
  await page.getByLabel("Work email").fill("demo.person@example.com");
  await page.getByLabel("Company").fill("Demo Co");
  await page.getByLabel("Your role").fill("Safety manager");
  await page.getByLabel("What should we cover?").fill("Tailgate records and inspections.");
  await expect(page.getByRole("button", { name: "Request a demo" })).toBeEnabled();
  await page.getByRole("button", { name: "Request a demo" }).click();
  await expect(page.locator("p.alert")).toContainText("The form could not be sent");

  await page.goto("/contact");
  await expect(page.getByRole("heading", { name: "Business inquiry" })).toBeVisible();
  await page.getByLabel("Your name").fill("Inquiry Person");
  await page.getByLabel("Work email").fill("inquiry.person@example.com");
  await page.getByLabel("Company").fill("Inquiry Co");
  await page.getByLabel("Topic").fill("Pricing");
  await page.getByLabel("How can we help?").fill("Please describe the contractor plans.");
  await expect(page.getByRole("button", { name: "Send inquiry" })).toBeEnabled();
  await page.getByRole("button", { name: "Send inquiry" }).click();
  await expect(page.locator("p.alert")).toContainText("The form could not be sent");
});

test("Spanish public pages use Spanish browser titles", async ({ page }) => {
  await page.context().addCookies([{ name: "locale", value: "es", url: "http://127.0.0.1:3100" }]);
  await page.goto("/");
  await expect(page).toHaveTitle(/FieldBrim/);
  await page.goto("/features");
  await expect(page).toHaveTitle(/Funciones/);
  await page.goto("/pricing");
  await expect(page).toHaveTitle(/Precios/);
  await page.goto("/help");
  await expect(page).toHaveTitle(/Centro de ayuda/);
  await page.goto("/contact");
  await expect(page).toHaveTitle(/Contacto/);
  await page.goto("/demo");
  await expect(page).toHaveTitle(/demostración/);
  await page.goto("/sign-in");
  await expect(page).toHaveTitle(/Entrar/);
});

test("privacy deletion form stores a request", async ({ page }) => {
  await page.goto("/privacy#deletion");
  await page.getByLabel("Your name").fill("Privacy Person");
  await page.locator("#field-email").fill("privacy.person@example.com");
  await page.getByLabel("What should be removed").fill("Please delete the demonstration account for this test.");
  await page.getByLabel(/I am asking Rosenex to delete the personal information/).check();
  await page.getByRole("button", { name: "Send deletion request" }).click();
  await expect(page.getByText(/We saved your request/)).toBeVisible();
});

test("privacy and terms are public, including the deletion request", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/privacy");
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
  await expect(page.locator("#content")).toContainText("FieldBrim");
  await expect(page.locator("#deletion")).toContainText("info@fieldbrim.com");
  await expect(page.locator("#categories")).toContainText("injury or illness");
  await expect(page.getByLabel("Your name")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send deletion request" })).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByRole("heading", { level: 1, name: "Terms of use" })).toBeVisible();
  await expect(page.locator("#content")).toContainText("FieldBrim");
});

test("signed-out visitors are sent to sign-in and files need a session", async ({ page, request }) => {
  await page.goto("/app/projects");
  await expect(page).toHaveURL(/\/sign-in/);
  const file = await request.get("/api/documents/does-not-exist");
  expect(file.status()).toBe(401);
});

test("a new company signs up, records a project and an incident @mobile", async ({ page }) => {
  const problems = watchConsole(page);
  const unique = `${email.replace("@", `-${test.info().project.name}@`)}`;
  await page.goto("/sign-up");
  await page.locator("#field-companyName").fill("E2E Paving Co");
  await page.locator("#field-name").fill("Erin Estimator");
  await page.locator("#field-email").fill(test.info().project.name === "desktop" ? email : unique);
  await page.locator("#field-password").fill(password);
  await page.locator("#field-confirmPassword").fill(password);
  await page.locator("#content form button[type=submit]").click();
  await enrollAdmin(page);

  await page.goto("/app/projects");
  await openCreateForm(page);
  await page.locator("#field-name").fill("Lincoln ES Parking Lot Rehab");
  await page.locator("#field-streetAddress").fill("100 School Way");
  await page.locator("#field-city").fill("Fresno");
  await page.locator("#field-county").fill("Fresno");
  await page.locator("details.card form button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/projects\/[a-z0-9]+$/);
  await expect(page.getByText("Lincoln ES Parking Lot Rehab").first()).toBeVisible();

  await page.goto("/app/incidents");
  await openCreateForm(page);
  await page.locator("#field-occurredAt").fill("2026-12-01T09:30");
  await page.locator("#field-description").fill("Near miss: skid steer reversed toward flagger without spotter.");
  await page.locator("details.card form button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/incidents\/[a-z0-9]+$/);
  await expect(page.getByText("Near miss: skid steer reversed toward flagger without spotter.")).toBeVisible();
  await page.goto("/app/incidents");
  await expect(page.locator("#content ul li a").first()).toBeVisible();

  expect(problems.filter((text) => /Content Security Policy|Hydration|Minified React error/i.test(text))).toEqual([]);
});

test("home page positions the product and states the safety guardrail", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your Entire Construction Safety Program. One Platform.");
  await expect(page.locator("#content")).toContainText("safety documentation, inspections, employee training, tailgate meetings, projects, and compliance records");
  await expect(page.locator("#content")).toContainText("not a company record");
  await expect(page.locator("#content")).toContainText("compliance score");
  await expect(page.locator("footer")).toContainText("competent person");
  await expect(page.locator("footer")).toContainText("human review");
  await expect(page.getByRole("link", { name: "Open bids" })).toHaveCount(0);
  await page.goto("/pricing");
  await expect(page.locator("#content")).toContainText("competent person");
  await expect(page.getByRole("heading", { name: "Organizations" })).toBeVisible();
});

test("legacy non-safety routes 404 and the menu keeps a single Tailgates item", async ({ page, request }) => {
  expect((await request.get("/bids")).status()).toBe(404);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  const nav = page.locator('nav[aria-label="Primary"]');
  await expect(nav.locator('a[href="/app/tailgates"]')).toHaveCount(1);
  await expect(nav.locator('a[href="/app/meetings"]')).toHaveCount(0);
  await expect(nav.locator('a[href="/app/bids"]')).toHaveCount(0);
  await expect(nav.locator('a[href="/app/licensing"]')).toHaveCount(0);
  for (const route of hiddenRoutes) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(404);
  }
  const meetings = await page.goto("/app/meetings");
  expect(meetings?.status()).toBeLessThan(400);
  await expect(page.locator("h1").first()).toBeVisible();
});

test("every app section renders for an admin without errors", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  for (const route of appRoutes) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBeLessThan(400);
    await expect(page.locator("h1").first(), route).toBeVisible();
    await expect(page.getByText(/Application error|Internal Server Error/i), route).toHaveCount(0);
    if (route === "/app/settings") {
      await expect(page.getByRole("heading", { name: "Delete sign-in" }), route).toBeVisible();
      await expect(page.getByRole("heading", { name: "Experience modification rate (EMR)" }), route).toBeVisible();
      await expect(page.getByLabel("Type DELETE WORKSPACE"), route).toHaveCount(0);
    }
  }
  expect(problems.filter((text) => /Content Security Policy|Hydration|Minified React error/i.test(text))).toEqual([]);
});

test("wrong password is refused and the right one signs in", async ({ page }) => {
  await signIn(page, email, "Wrong-Horse-0");
  await expect(page.locator("[role=alert], .error, .note").first()).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in/);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
});
