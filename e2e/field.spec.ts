import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { totpCode } from "../src/lib/totp";

const password = "Correct-Horse-9";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test.describe.configure({ mode: "serial" });

test("a project code asks a signed-out person to sign in @field", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/go/not-a-real-project");
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
});

test("the language switch translates sign-in @field", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "ES" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible();
});

async function enroll(page: Page) {
  await expect(page).toHaveURL(/\/app\/mfa$/);
  const heading = page.getByRole("heading", { name: "Admin authenticator" });
  const offline = page.getByText("You're offline");
  await expect(heading.or(offline)).toBeVisible({ timeout: 15_000 });
  if (await offline.isVisible()) await page.reload();
  await expect(heading).toBeVisible({ timeout: 15_000 });
  const secret = (await page.locator("#content .font-mono").innerText()).trim();
  await page.locator("#field-code").fill(totpCode(secret));
  await page.getByRole("button", { name: "Turn on authenticator" }).click();
  await expect(page.getByText("Save these recovery codes")).toBeVisible();
}

test("offline photo retry, project code, and a missing code @field", async ({ page }) => {
  const prisma = new PrismaClient();
  try {
    await prisma.rateLimitEvent.deleteMany({ where: { bucket: "sign_up_ip" } });
  } finally {
    await prisma.$disconnect();
  }
  const email = `e2e-field-${test.info().project.name}-${Date.now()}@example.com`;
  const projectName = `Field lot ${test.info().project.name}`;
  await page.context().clearCookies();
  await page.goto("/sign-up");
  await page.locator("#field-companyName").fill("E2E Field Co");
  await page.locator("#field-name").fill("Erin Estimator");
  await page.locator("#field-email").fill(email);
  await page.locator("#field-password").fill(password);
  await page.locator("#field-confirmPassword").fill(password);
  await page.locator("#content form button[type=submit]").click();
  await enroll(page);

  await page.goto("/app/projects");
  const details = page.locator("details.card").first();
  if (!(await details.evaluate((node) => (node as HTMLDetailsElement).open))) await details.locator("summary").click();
  await page.locator("#field-name").fill(projectName);
  await page.locator("#field-streetAddress").fill("100 School Way");
  await page.locator("#field-city").fill("Fresno");
  await page.locator("#field-county").fill("Fresno");
  await page.locator("details.card form button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/projects\/[a-z0-9]+$/);
  const projectId = page.url().split("/").pop() ?? "";
  await expect(page.getByRole("heading", { name: "Project code" })).toBeVisible();

  await page.goto("/app/inspections");
  const create = page.locator("details.card").first();
  if (!(await create.evaluate((node) => (node as HTMLDetailsElement).open))) await create.locator("summary").click();
  await page.locator("#field-inspectedAt").fill("2026-12-12T09:30");
  await page.locator("#field-inspectorName").fill("Erin Estimator");
  await page.locator("#field-summary").fill("Walkway check for the field test.");
  await page.locator("details.card form button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/inspections\/[a-z0-9]+$/);

  await page.context().setOffline(true);
  await page.getByLabel("Choose from the library").setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("Photos need a connection. They are not saved on this phone.")).toBeVisible();
  await expect(page.getByText("The photo was not sent. Try again when you have a connection.")).toBeVisible();
  await expect(page.getByText("Choose File")).toHaveCount(0);
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Sent.")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('a[href^="/api/documents/"]')).toBeVisible();

  await page.goto(`/go/${projectId}`);
  await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}$`));
  await expect(page.getByRole("heading", { level: 1, name: projectName })).toBeVisible();

  const missing = await page.goto("/go/not-a-real-project");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
});
