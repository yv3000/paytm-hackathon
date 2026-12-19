import { test, expect, Page } from "@playwright/test";

const API = process.env.RESTOCK_API_URL || "http://localhost:8001";

async function reset(request: any) {
  const r = await request.post(`${API}/api/demo/reset`, { data: {} });
  expect(r.ok()).toBeTruthy();
}

async function noHorizontalOverflow(page: Page) {
  const ok = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(ok).toBe(true);
}

test("merchant lifecycle, history and role dashboards", async ({ page, request }) => {
  await reset(request);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`page: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  await page.goto("/");

  await expect(page.getByText("90 days of synthetic settlement history")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your invoice history" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent restock activity" })).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "../docs/screenshots/desktop.png", fullPage: true });

  await page.getByRole("button", { name: "Check my invoice" }).click();
  await page
    .getByRole("button", { name: "Load pre-extracted sample (NOT live AI)", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Review my offer" })).toBeEnabled();
  await expect(page.getByText("Eligible", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Review my offer" }).click();

  await expect(page.getByRole("button", { name: "Accept simulated offer" })).toBeDisabled();
  await page.getByRole("combobox", { name: "Explanation language" }).selectOption("hi-IN");
  await page.getByRole("button", { name: "Explain my offer" }).click();
  await expect(page.getByText("यह सिमुलेटेड प्रस्ताव है।", { exact: false })).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Accept simulated offer" }).click();

  await page.getByRole("button", { name: "Simulate distributor payment", exact: true }).click();
  await expect(page.getByRole("button", { name: "Payment simulated", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "7 days", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Paid", exact: true })).toHaveCount(7);

  await page.getByRole("button", { name: "Distributor", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Recent payments received", exact: true })).toBeVisible();
  await expect(page.getByText("MP-2026-2840").first()).toBeVisible();
  await expect(page.getByRole("cell", { name: /Shree Medical & General Store/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "Invoices", exact: true }).click();
  await expect(page.getByRole("heading", { name: "All assigned invoices", exact: true })).toBeVisible();
  await expect(page.getByText("Needs review").first()).toBeVisible();
  await page.getByRole("button", { name: "Receivables", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Outstanding invoice balances", exact: true })).toBeVisible();
  await expect(page.getByText("Total receivables", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Payment history", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Payments received against financed invoices", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Lending partner", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lending partner portfolio", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Score distribution", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Loan book", exact: true })).toBeVisible();
  await expect(page.getByText("MP-2026-0402").first()).toBeVisible();
  await page.getByRole("button", { name: "Assessments", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Credit assessments", exact: true })).toBeVisible();
  await expect(page.getByText(/of \d+ assessments shown/)).toBeVisible();
  await page.getByRole("button", { name: "Fraud alerts", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fraud and risk alerts", exact: true })).toBeVisible();
  await expect(page.getByText("Flagged invoices").first()).toBeVisible();
  await page.getByRole("button", { name: "Repayment collections", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Repayment collections", exact: true })).toBeVisible();
  await expect(page.getByText("Total collected (all collections)").first()).toBeVisible();

  await page.getByRole("button", { name: "Merchant", exact: true }).click();
  await page.getByRole("button", { name: "Invoice intelligence", exact: true }).click();
  await page.getByRole("combobox", { name: "Scenario", exact: true }).selectOption("B");
  await page
    .getByRole("button", { name: "Load pre-extracted sample (NOT live AI)", exact: true })
    .click();
  await expect(page.getByText("Duplicate invoice", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("already financed on 20 Dec 2026", { exact: false })).toBeVisible();
  await expect(page.getByText("DUPLICATE_INVOICE", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Restock insights", exact: true }).click();
  await expect(page.getByText("Planning assumptions")).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile layout, file upload preview and offline AI fallback", async ({ page, request }) => {
  await reset(request);
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByText("90 days of synthetic settlement history")).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "../docs/screenshots/mobile.png", fullPage: true });
  await noHorizontalOverflow(page);

  await page.getByRole("button", { name: "Check my invoice" }).click();
  await noHorizontalOverflow(page);
  await page.getByLabel("Upload invoice", { exact: true }).setInputFiles("../demo/invoices/A.pdf");
  await expect(page.getByText("A.pdf", { exact: true })).toBeVisible();
  await expect(page.getByText("Ready to analyse", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Analyse invoice" }).click();
  await expect(page.getByText("AI unavailable · Manual field entry", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Enter invoice fields manually" }).click();
  await expect(page.getByLabel("Invoice number", { exact: true })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "../docs/screenshots/mobile-invoice.png", fullPage: true });
  await noHorizontalOverflow(page);

  await page
    .getByRole("button", { name: "Load pre-extracted sample (NOT live AI)", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Review my offer" })).toBeEnabled();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: "../docs/screenshots/after-invoice-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Review my offer" }).click();
  await expect(page.getByRole("button", { name: "Accept simulated offer" })).toBeDisabled();
  await noHorizontalOverflow(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Accept simulated offer" }).click();
  await expect(page.getByRole("button", { name: "Simulate distributor payment", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);

  await page.getByRole("button", { name: "Distributor", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Recent payments received", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole("button", { name: "Invoices", exact: true }).click();
  await expect(page.getByRole("heading", { name: "All assigned invoices", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: "../docs/screenshots/after-distributor-mobile.png", fullPage: true });

  await page.getByRole("button", { name: "Lending partner", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lending partner portfolio", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole("button", { name: "Assessments", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Credit assessments", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole("button", { name: "Fraud alerts", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fraud and risk alerts", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole("button", { name: "Repayment collections", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Repayment collections", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);
  expect(errors).toEqual([]);
});

test("sample scenarios show plain-language findings and partial offer", async ({ page, request }) => {
  await reset(request);
  await page.goto("/");
  await page.getByRole("button", { name: "Check my invoice" }).click();
  const scenario = page.getByRole("combobox", { name: "Scenario", exact: true });
  const load = page.getByRole("button", {
    name: "Load pre-extracted sample (NOT live AI)",
    exact: true,
  });

  await scenario.selectOption("C");
  await load.click();
  await expect(page.getByText("Invoice arithmetic does not add up", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Review my offer" })).toBeDisabled();

  await scenario.selectOption("D");
  await load.click();
  await expect(page.getByText("Distributor not verified", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Review my offer" })).toBeDisabled();

  await scenario.selectOption("E");
  await load.click();
  await expect(page.getByText("Repayment too high", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Review my offer" })).toBeDisabled();
  await expect(
    page.getByText(/INVALID_ARITHMETIC|UNVERIFIED_DISTRIBUTOR|UNAFFORDABLE_REPAYMENT/),
  ).toHaveCount(0);

  await scenario.selectOption("F");
  await load.click();
  await page.getByRole("button", { name: "Review my offer" }).click();
  await expect(page.getByText("PARTIAL OFFER · SIMULATED", { exact: true })).toBeVisible();
  await expect(page.getByText("Your co-payment is ₹13,400.00.", { exact: false })).toBeVisible();
});

test("role and screen persist across refresh", async ({ page, request }) => {
  await reset(request);
  await page.goto("/");
  await page.getByRole("button", { name: "Lending partner", exact: true }).click();
  await page.getByRole("button", { name: "Fraud alerts", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fraud and risk alerts", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Fraud and risk alerts", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Lending partner", exact: true })).toHaveAttribute("aria-pressed", "true");
});
