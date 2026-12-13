import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { totpCode } from "../src/lib/totp";

const password = "Correct-Horse-9";

test.describe.configure({ mode: "serial" });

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

test("an offline incident draft syncs once after reconnect @field @mobile", async ({ page }) => {
  const prisma = new PrismaClient();
  try {
    await prisma.rateLimitEvent.deleteMany({ where: { bucket: "sign_up_ip" } });
  } finally {
    await prisma.$disconnect();
  }
  const email = `e2e-queue-${test.info().project.name}-${Date.now()}@example.com`;
  const description = `Queue draft ${test.info().project.name} ${Date.now()}`;
  await page.context().clearCookies();
  await page.goto("/sign-up");
  await page.locator("#field-companyName").fill("Queue Paving");
  await page.locator("#field-name").fill("Quinn Queue");
  await page.locator("#field-email").fill(email);
  await page.locator("#field-password").fill(password);
  await page.locator("#field-confirmPassword").fill(password);
  await page.locator("#content form button[type=submit]").click();
  await enroll(page);

  await page.goto("/app/incidents");
  const draft = page.locator("section.card").filter({
    has: page.getByRole("heading", { name: "Save an incident draft on this phone" }),
  });
  await page.context().setOffline(true);
  await draft.locator('input[name="occurredAt"]').fill("2026-12-01T09:30");
  await draft.locator('textarea[name="description"]').fill(description);
  await draft.getByRole("button", { name: "Save an incident draft on this phone" }).click();
  await expect(draft.getByText("Saved on this phone. It will send when you are online.")).toBeVisible();

  await page.context().setOffline(false);
  await expect(page.getByText("Synced.")).toBeVisible({ timeout: 15_000 });
  await page.reload();
  const incident = page.getByRole("link", { name: "Near miss" });
  await expect(incident).toHaveCount(1);
  await incident.click();
  await expect(page).toHaveURL(/\/app\/incidents\/[a-z0-9]+$/);
  await expect(page.locator("#field-description")).toHaveValue(description);
});
