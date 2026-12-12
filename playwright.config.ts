import { defineConfig, devices } from "@playwright/test";

// End-to-end smoke suite. Runs against a production build (`npm run build` first).
// E2E_BASE_URL points it at an already running server instead of starting one.
const port = Number(process.env.E2E_PORT ?? 3100);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL,
    trace: "off",
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // Phone and tablet profiles keep the device viewport, touch, and user agent,
    // and run in Chromium because that is the browser CI installs.
    { name: "iphone-se", use: { ...devices["iPhone SE"], defaultBrowserType: "chromium" }, grep: /@field/ },
    { name: "iphone-14", use: { ...devices["iPhone 14"], defaultBrowserType: "chromium" }, grep: /@field/ },
    { name: "iphone-15", use: { ...devices["iPhone 15"], defaultBrowserType: "chromium" }, grep: /@field/ },
    { name: "pixel-7", use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" }, grep: /@field|@mobile/ },
    { name: "ipad", use: { ...devices["iPad (gen 7)"], defaultBrowserType: "chromium" }, grep: /@field/ },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npx next start -p ${port}`,
        url: `${baseURL}/api/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
