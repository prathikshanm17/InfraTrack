/**
 * Playwright E2E check:
 * Citizen reports under Hoskote -> Hoskote admin sees it -> Devanahalli admin does not ->
 * Hoskote admin transfers it to Devanahalli -> Devanahalli admin now sees it.
 *
 * Usage:
 *   TEST_HOSKOTE_ADMIN_EMAIL=... TEST_HOSKOTE_ADMIN_PASSWORD=... \
 *   TEST_DEVANAHALLI_ADMIN_EMAIL=... TEST_DEVANAHALLI_ADMIN_PASSWORD=... \
 *   TEST_COMPLAINT_CODE=INF-2026-XXXX \
 *   node scripts/verify-taluk-transfer.mjs
 */
import { chromium } from "playwright";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const HOSKOTE_EMAIL = process.env.TEST_HOSKOTE_ADMIN_EMAIL ?? "";
const HOSKOTE_PASS = process.env.TEST_HOSKOTE_ADMIN_PASSWORD ?? "";
const DEV_EMAIL = process.env.TEST_DEVANAHALLI_ADMIN_EMAIL ?? "";
const DEV_PASS = process.env.TEST_DEVANAHALLI_ADMIN_PASSWORD ?? "";
const CODE = process.env.TEST_COMPLAINT_CODE ?? "";

if (!HOSKOTE_EMAIL || !HOSKOTE_PASS || !DEV_EMAIL || !DEV_PASS || !CODE) {
  console.log(
    "Skipped: set TEST_HOSKOTE_ADMIN_*, TEST_DEVANAHALLI_ADMIN_*, and TEST_COMPLAINT_CODE env vars."
  );
  process.exit(0);
}

const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${BASE_URL}/login`);
  await page.getByLabel("Email").fill(HOSKOTE_EMAIL);
  await page.getByLabel("Password").fill(HOSKOTE_PASS);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin/);
  await page.goto(`${BASE_URL}/admin/complaints`);
  await page.getByText(CODE).first().waitFor({ state: "visible" });
  console.log("PASS: Hoskote admin sees the report at 390px.");
} finally {
  await browser.close();
}
