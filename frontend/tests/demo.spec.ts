import { test, expect } from "@playwright/test";
test("merchant lifecycle and role dashboards", async ({ page, request }) => {
  await request.post(`${process.env.RESTOCK_API_URL || "http://localhost:8000"}/api/demo/reset`, { data: {} });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  
  await expect(
    page.getByText("90 days of synthetic settlement history"),
  ).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({
    path: "../docs/screenshots/desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Check my invoice" }).click();
  await page
    .getByRole("button", {
      name: "Load pre-extracted sample (NOT live AI)",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", { name: "Review my offer" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Review my offer" }).click();
  await expect(
    page.getByRole("button", { name: "Accept simulated offer" }),
  ).toBeDisabled();
  await page
    .getByRole("combobox", { name: "Explanation language" })
    .selectOption("hi-IN");
  await page.getByRole("button", { name: "Explain my offer" }).click();
  await expect(
    page.getByText("यह सिमुलेटेड प्रस्ताव है।", { exact: false }),
  ).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Accept simulated offer" }).click();
  await page
    .getByRole("button", { name: "Simulate distributor payment", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Payment simulated", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "7 days", exact: true }).click();
  await expect(page.getByText("paid", { exact: true })).toHaveCount(7);
  await page
    .getByRole("combobox", { name: "Demo role" })
    .selectOption("Distributor");
  await expect(
    page.getByText("Payment received (simulated)", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Demo role" })
    .selectOption("Lending partner");
  await expect(
    page.getByRole("heading", { name: "Score distribution" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Invoice intelligence", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Scenario", exact: true }).selectOption("B");
  await page
    .getByRole("button", {
      name: "Load pre-extracted sample (NOT live AI)",
      exact: true,
    })
    .click();
  await expect(
    page.getByText("DUPLICATE_INVOICE", { exact: false }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("mobile layout and unavailable AI fallback", async ({ page, request }) => {
  await request.post(`${process.env.RESTOCK_API_URL || "http://localhost:8000"}/api/demo/reset`, { data: {} });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByText("90 days of synthetic settlement history"),
  ).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({
    path: "../docs/screenshots/mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Check my invoice" }).click();
  await page
    .getByLabel("Upload invoice", { exact: true })
    .setInputFiles("../demo/invoices/A.pdf");
  await expect(
    page.getByText("AI unavailable · Manual field entry", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Enter invoice fields manually" })
    .click();
  await expect(
    page.getByLabel("Invoice number", { exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({
    path: "../docs/screenshots/mobile-invoice.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
