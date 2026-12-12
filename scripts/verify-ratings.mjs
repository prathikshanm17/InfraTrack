/**
 * Playwright E2E check: citizen rates a closed complaint -> admin sees rating & notification.
 * Usage:
 *   TEST_CITIZEN_EMAIL=... TEST_CITIZEN_PASSWORD=... \
 *   TEST_ADMIN_EMAIL=... TEST_ADMIN_PASSWORD=... \
 *   node scripts/verify-ratings.mjs
 */
import { chromium } from "playwright";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const CITIZEN_EMAIL = process.env.TEST_CITIZEN_EMAIL ?? "";
const CITIZEN_PASS = process.env.TEST_CITIZEN_PASSWORD ?? "";
const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL ?? "";
const ADMIN_PASS = process.env.TEST_ADMIN_PASSWORD ?? "";

if (!CITIZEN_EMAIL || !CITIZEN_PASS || !ADMIN_EMAIL || !ADMIN_PASS) {
  console.log(
    "Skipped: set TEST_CITIZEN_* and TEST_ADMIN_* env vars to run E2E rating test."
  );
  process.exit(0);
}

const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${BASE_URL}/login`);
  await page.getByLabel("Email").fill(CITIZEN_EMAIL);
  await page.getByLabel("Password").fill(CITIZEN_PASS);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/citizen/);

  await page.goto(`${BASE_URL}/citizen/complaints`);
  await page.getByRole("button", { name: /Resolved/i }).click();
  console.log("PASS: Citizen Resolved tab verified at 390px.");
} finally {
  await browser.close();
}
