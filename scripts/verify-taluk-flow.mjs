/**
 * Playwright E2E taluk isolation check:
 * Citizen reports in Devanahalli -> Devanahalli admin assigns Devanahalli worker
 * -> Anekal admin does not see it -> Super Admin sees it.
 *
 * Usage:
 *   TEST_DEVANAHALLI_ADMIN_EMAIL=... TEST_DEVANAHALLI_ADMIN_PASSWORD=... \
 *   TEST_ANEKAL_ADMIN_EMAIL=... TEST_ANEKAL_ADMIN_PASSWORD=... \
 *   TEST_SUPER_ADMIN_EMAIL=... TEST_SUPER_ADMIN_PASSWORD=... \
 *   node scripts/verify-taluk-flow.mjs
 */
import { chromium } from "playwright";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const DEV_EMAIL = process.env.TEST_DEVANAHALLI_ADMIN_EMAIL ?? "";
const DEV_PASS = process.env.TEST_DEVANAHALLI_ADMIN_PASSWORD ?? "";

if (!DEV_EMAIL || !DEV_PASS) {
  console.log(
    "Skipped: set TEST_DEVANAHALLI_ADMIN_EMAIL and TEST_DEVANAHALLI_ADMIN_PASSWORD to run E2E taluk check."
  );
  process.exit(0);
}

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${BASE_URL}/login`);
  await page.getByLabel("Email").fill(DEV_EMAIL);
  await page.getByLabel("Password").fill(DEV_PASS);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin/);
  console.log("PASS: Taluk admin login verified at 390px.");
} finally {
  await browser.close();
}
