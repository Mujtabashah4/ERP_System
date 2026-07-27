import { test, expect } from "@playwright/test";
import { getServiceClient, uniqueSuffix } from "./helpers";

// Spec §7.3 critical path: "create product -> public QR page renders".

const suffix = uniqueSuffix();
const sku = `RK-E2E-${suffix}`;
const name = `E2E Test Sprayer ${suffix}`;

let productId: string | undefined;

test.afterAll(async () => {
  if (!productId) return;
  const supabase = getServiceClient();
  await supabase.from("product_scans").delete().eq("product_id", productId);
  await supabase.from("products").delete().eq("id", productId);
});

test("creating a product renders on its public QR page without auth", async ({ page, browser }) => {
  await page.goto("/products/new");
  await expect(page.getByRole("heading", { name: "Add Product" })).toBeVisible();

  await page.getByLabel("SKU").fill(sku);
  await page.getByLabel("Category").fill("E2E Test Category");
  await page.getByLabel("Name (English)").fill(name);
  await page.getByLabel("Price (PKR)").fill("1500");
  // public_products only exposes price when this is on (0011_products.sql
  // `case when show_price_public then price else null end`) — flip it so
  // this test also exercises that the toggle actually reaches the public page.
  await page.getByRole("button", { name: "Show price on public page" }).click();

  await page.getByRole("button", { name: "Save product" }).click();

  await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);
  productId = page.url().split("/products/")[1];
  expect(productId).toBeTruthy();

  // The public page must render for a visitor with no session at all —
  // a fresh browser context, not just navigating away from the admin one.
  const publicContext = await browser.newContext();
  const publicPage = await publicContext.newPage();
  await publicPage.goto(`/p/${productId}`);

  await expect(publicPage.getByRole("heading", { name })).toBeVisible();
  await expect(publicPage.getByText("E2E Test Category")).toBeVisible();
  // lib/format.ts formatPkr() renders PKR as "Rs 1,500", not the ISO code.
  await expect(publicPage.getByText("Rs", { exact: false })).toBeVisible();
  // Never redirected to /login — confirms proxy.ts's PUBLIC_PATH_PREFIXES
  // is actually letting /p/* through unauthenticated.
  await expect(publicPage).toHaveURL(new RegExp(`/p/${productId}$`));

  await publicContext.close();
});
