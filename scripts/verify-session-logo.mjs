/**
 * Playwright E2E check: sign in, click the logo twice, confirm still signed in.
 * Usage: TEST_CITIZEN_EMAIL=... TEST_CITIZEN_PASSWORD=... node scripts/verify-session-logo.mjs
 */
import { chromium } from "playwright";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const EMAIL = process.env.TEST_CITIZEN_EMAIL ?? "";
const PASSWORD = process.env.TEST_CITIZEN_PASSWORD ?? "";

if (!EMAIL || !PASSWORD) {
  console.log(
    "Skipped: set TEST_CITIZEN_EMAIL and TEST_CITIZEN_PASSWORD to run E2E logo session check."
  );
  process.exit(0);
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

try {
  await page.goto(`${BASE_URL}/login`);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(citizen|admin|worker)/);

  // Click logo once
  await page.getByRole("link", { name: /InfraTrack/i }).first().click();
  await page.waitForLoadState("networkidle");
  if (page.url().includes("/login")) {
    throw new Error("Redirected to /login after first logo click");
  }

  // Click logo a second time
  await page.getByRole("link", { name: /InfraTrack/i }).first().click();
  await page.waitForLoadState("networkidle");
  if (page.url().includes("/login")) {
    throw new Error("Redirected to /login after second logo click");
  }

  // Visit "/" directly while signed in
  await page.goto(`${BASE_URL}/`);
  await page.getByRole("link", { name: "Go to dashboard" }).waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Sign out" }).waitFor({ state: "visible" });

  console.log("PASS: Session preserved across logo clicks and / home page.");
} finally {
  await browser.close();
}
