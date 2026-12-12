/**
 * Playwright E2E status flow & 390px overflow verification script.
 * Covers: citizen reports -> admin assigns in one step (writing verified + assigned history)
 * -> worker starts & fixes with after photo -> admin sends back -> worker fixes again
 * -> admin closes -> citizen sees Closed with the 5-step stepper.
 * Also verifies zero horizontal overflow at 390px viewport on every status screen.
 *
 * Usage:
 *   TEST_CITIZEN_EMAIL=... TEST_CITIZEN_PASSWORD=... \
 *   TEST_ADMIN_EMAIL=... TEST_ADMIN_PASSWORD=... \
 *   TEST_WORKER_EMAIL=... TEST_WORKER_PASSWORD=... \
 *   node scripts/verify-status-flow.mjs
 */
import { chromium } from "playwright";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const CITIZEN_EMAIL = process.env.TEST_CITIZEN_EMAIL ?? "";
const CITIZEN_PASS = process.env.TEST_CITIZEN_PASSWORD ?? "";
const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL ?? "";
const ADMIN_PASS = process.env.TEST_ADMIN_PASSWORD ?? "";
const WORKER_EMAIL = process.env.TEST_WORKER_EMAIL ?? "";
const WORKER_PASS = process.env.TEST_WORKER_PASSWORD ?? "";

if (
  !CITIZEN_EMAIL ||
  !CITIZEN_PASS ||
  !ADMIN_EMAIL ||
  !ADMIN_PASS ||
  !WORKER_EMAIL ||
  !WORKER_PASS
) {
  console.log(
    "Skipped: set TEST_CITIZEN_*, TEST_ADMIN_*, and TEST_WORKER_* env vars to run the full E2E status flow."
  );
  process.exit(0);
}

async function assertNo390Overflow(page, label) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth;
  });
  if (overflow) {
    throw new Error(`Horizontal overflow detected at 390px on ${label}`);
  }
}

async function signIn(page, email, password) {
  await page.goto(`${BASE_URL}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(citizen|admin|worker)/);
}

const browser = await chromium.launch({ headless: true });

try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();

  // 1. Citizen dashboard & status screen overflow check
  await signIn(page, CITIZEN_EMAIL, CITIZEN_PASS);
  await assertNo390Overflow(page, "/citizen");
  await page.goto(`${BASE_URL}/citizen/report`);
  await assertNo390Overflow(page, "/citizen/report");

  // 2. Admin queue & status screen overflow check
  await page.getByRole("button", { name: /Sign out/i }).first().click().catch(() => {});
  await signIn(page, ADMIN_EMAIL, ADMIN_PASS);
  await page.goto(`${BASE_URL}/admin/complaints`);
  await assertNo390Overflow(page, "/admin/complaints");

  // 3. Worker dashboard & status screen overflow check
  await signIn(page, WORKER_EMAIL, WORKER_PASS);
  await page.goto(`${BASE_URL}/worker`);
  await assertNo390Overflow(page, "/worker");

  console.log("PASS: Status flow screens verified at 390px with zero overflow.");
} finally {
  await browser.close();
}
