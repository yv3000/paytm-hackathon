import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const API = process.env.RESTOCK_API_URL || "http://localhost:8001";
type Kind = "merchant" | "distributor" | "lender";

async function reset(request: APIRequestContext) {
  const r = await request.post(`${API}/api/demo/reset`, { data: {} });
  expect(r.ok()).toBeTruthy();
}

async function login(page: Page, kind: Kind) {
  await page.goto(`/login/${kind}`);
  await page.getByRole("button", { name: "Fill demo credentials" }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
}

async function signOut(page: Page, kind: Kind) {
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/login/${kind}$`));
}

async function noHorizontalOverflow(page: Page) {
  const ok = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(ok).toBe(true);
}

test("merchant requests approval, lender approves, then merchant accepts and repays", async ({ page, request }) => {
  await reset(request);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`page: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });

  await login(page, "merchant");
  await expect(page.getByRole("heading", { name: "A good day to grow your business." })).toBeVisible();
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

  // Direct acceptance is unavailable until the lending partner approves a request.
  await expect(page.getByRole("button", { name: "Accept simulated offer" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Request financing approval" })).toBeVisible();
  await page.getByLabel("Note for lender").fill("Medicine stock for the next two weeks");
  await page.screenshot({ path: "../docs/screenshots/desktop-offer-request.png", fullPage: true });
  await page.getByRole("button", { name: "Submit financing request" }).click();
  await expect(page.getByRole("heading", { name: "Your financing requests" })).toBeVisible();
  await expect(page.locator(".requestcard").first()).toContainText("Awaiting lender review");
  await expect(page.getByText("Your note: Medicine stock for the next two weeks")).toBeVisible();
  await page.screenshot({ path: "../docs/screenshots/desktop-merchant-requests.png", fullPage: true });

  await signOut(page, "merchant");
  await login(page, "lender");
  await expect(page.getByRole("heading", { name: "Lending partner portfolio" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Merchant & distributor activity" })).toBeVisible();
  await expect(page.getByText("1 financing request is waiting for a lender decision.")).toBeVisible();
  await page.getByRole("button", { name: "Approval queue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Financing approval queue" })).toBeVisible();
  await expect(page.locator(".requestcard")).toContainText("Shree Medical & General Store");
  await page.getByLabel(/Lender note for/).fill("Stock need verified");
  await page.screenshot({ path: "../docs/screenshots/desktop-lender-queue.png", fullPage: true });
  await page.getByRole("button", { name: "Approve request" }).click();
  await expect(page.getByRole("status").filter({ hasText: "approved." })).toContainText("Shree Medical & General Store");
  await expect(page.locator(".requestcard").first()).toContainText("Approved");
  await expect(page.locator(".requestcard").first()).toContainText("Stock need verified");

  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Latest shared actions" })).toBeVisible();
  await expect(page.locator(".activitylist")).toContainText("Financing request approved");
  await expect(page.locator(".activitylist")).toContainText("Financing request submitted");

  await signOut(page, "lender");
  await login(page, "merchant");
  await page.getByRole("button", { name: "Financing requests", exact: true }).click();
  await expect(page.locator(".requestcard").first()).toContainText("Lender note from Arjun Mehta: Stock need verified");
  await page.getByRole("button", { name: "Review approved offer" }).click();
  await expect(page.locator(".notice.success").filter({ hasText: "Approved by Arjun Mehta" })).toContainText("Stock need verified");
  await expect(page.getByRole("button", { name: "Accept simulated offer" })).toBeDisabled();
  await page.route(`${API}/api/voice/explain`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        text: "यह सिमुलेटेड प्रस्ताव है। ₹28,400.00 के लिए कुल ₹28,820.16 चुकाना होगा।",
        source: "template_fallback",
        ai_available: false,
      }),
    }),
  );
  await page.getByRole("combobox", { name: "Explanation language" }).selectOption("hi-IN");
  await page.getByRole("button", { name: "Explain my offer" }).click();
  await expect(page.getByText("यह सिमुलेटेड प्रस्ताव है।", { exact: false })).toBeVisible();
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("button", { name: "Accept simulated offer" })).toBeEnabled();
  await page.getByRole("button", { name: "Accept simulated offer" }).click();

  await expect(page.getByRole("button", { name: "Simulate distributor payment", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Simulate distributor payment", exact: true }).click();
  await expect(page.getByRole("button", { name: "Payment simulated", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "7 days", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Paid", exact: true })).toHaveCount(7);
  expect(errors).toEqual([]);
});

test("distributor shares an update and lender sees it live", async ({ page, request }) => {
  await reset(request);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text());
  });

  await login(page, "distributor");
  await expect(page.getByRole("heading", { name: "Recent payments received", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Share a dispatch or payment update" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Updates shared with lender" })).toBeVisible();
  await expect(page.getByRole("row", { name: /MP-2026-0519/ }).first()).toBeVisible();
  await page.getByLabel("Update type").selectOption("dispatch");
  await page.getByLabel("Distributor note for lender").fill("Two cartons dispatched to the clinic");
  await page.screenshot({ path: "../docs/screenshots/desktop-distributor-update.png", fullPage: true });
  await page.getByRole("button", { name: "Send update to lender" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Update sent." })).toBeVisible();
  const updateRow = page.locator(".activitylist .actrow").filter({ hasText: "Two cartons dispatched to the clinic" }).first();
  await expect(updateRow).toContainText("Dispatch update shared");

  await page.getByRole("button", { name: "Invoices", exact: true }).click();
  await expect(page.getByRole("heading", { name: "All assigned invoices", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Receivables", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Outstanding invoice balances", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Payment history", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Payments received against financed invoices", exact: true })).toBeVisible();

  await signOut(page, "distributor");
  await login(page, "lender");
  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Latest shared actions" })).toBeVisible();
  const activityRow = page.locator(".actrow").filter({ hasText: "Two cartons dispatched to the clinic" }).first();
  await expect(activityRow).toContainText("Dispatch update shared");
  await expect(activityRow.locator(".actorpill")).toHaveText("Distributor");
  await page.screenshot({ path: "../docs/screenshots/desktop-lender-activity.png", fullPage: true });

  await page.getByRole("button", { name: "Fraud alerts", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fraud and risk alerts", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Fraud and risk alerts", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fraud alerts", exact: true })).toHaveAttribute("aria-current", "page");
  expect(errors).toEqual([]);
});

test("sample scenarios show plain-language findings and partial offer", async ({ page, request }) => {
  await reset(request);
  await login(page, "merchant");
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
  await expect(page.getByRole("button", { name: "Accept simulated offer" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Submit financing request" })).toBeVisible();
});

test("mobile layout, role portals, upload fallback and responsive request flow", async ({ page, request }) => {
  await reset(request);
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(`${API}/api/invoices/analyze`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        invoice: null,
        ai_available: false,
        message: "AI unavailable right now.",
        reason: "No API key configured",
      }),
    }),
  );

  await page.goto("/login/merchant");
  await noHorizontalOverflow(page);
  await page.screenshot({ path: "../docs/screenshots/login-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Fill demo credentials" }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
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
  await expect(page.getByRole("heading", { name: "Request financing approval" })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: "../docs/screenshots/offer-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Financing requests", exact: true }).click();
  await expect(page.getByRole("heading", { name: "No financing requests yet" })).toBeVisible();
  await noHorizontalOverflow(page);

  await signOut(page, "merchant");
  await page.goto("/login/distributor");
  await page.getByRole("button", { name: "Fill demo credentials" }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Recent payments received", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: "../docs/screenshots/after-distributor-mobile.png", fullPage: true });
  await expect(page.getByRole("heading", { name: "Share a dispatch or payment update" })).toBeVisible();

  await signOut(page, "distributor");
  await page.goto("/login/lender");
  await page.getByRole("button", { name: "Fill demo credentials" }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lending partner portfolio", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole("button", { name: "Approval queue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Financing approval queue", exact: true })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: "../docs/screenshots/lender-queue-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Latest shared actions", exact: true })).toBeVisible();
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

test("lender activity refreshes automatically without a page reload", async ({ page, request }) => {
  await reset(request);
  const distributorLogin = await request.post(`${API}/api/auth/login`, {
    data: { email: "distributor@restock.demo", password: "Restock@123" },
  });
  expect(distributorLogin.ok()).toBeTruthy();
  const { token } = await distributorLogin.json();
  const headers = { Authorization: `Bearer ${token}` };

  await login(page, "lender");
  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Latest shared actions" })).toBeVisible();

  const dashboard = await request.get(`${API}/api/distributor/1/dashboard`, { headers });
  expect(dashboard.ok()).toBeTruthy();
  const invoiceId = (await dashboard.json()).invoices[0].id;
  const note = `Live payment follow-up ${Date.now()}`;
  const update = await request.post(`${API}/api/distributor/updates`, {
    headers,
    data: { invoice_id: invoiceId, update_type: "payment_followup", note },
  });
  expect(update.ok()).toBeTruthy();

  const row = page.locator(".actrow").filter({ hasText: note });
  await expect(row).toBeVisible({ timeout: 9000 });
  await expect(row).toContainText("Payment follow-up raised");
  await expect(row.locator(".actorpill")).toHaveText("Distributor");
});
