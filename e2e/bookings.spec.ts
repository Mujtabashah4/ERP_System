import { test, expect } from "@playwright/test";
import { getServiceClient, uniqueSuffix } from "./helpers";

// Spec §7.3 critical path: "create booking -> status -> invoice".

const suffix = uniqueSuffix();
const productSku = `RK-E2E-BK-${suffix}`;
const productName = `E2E Booking Product ${suffix}`;
const customerName = `E2E Booking Customer ${suffix}`;
const productPrice = 2000;

let productId: string;
let bookingId: string | undefined;
let customerId: string | undefined;

test.beforeAll(async () => {
  // Seeded directly — the product/customer catalog isn't itself the thing
  // under test here, the booking flow is (products-qr.spec.ts covers
  // product creation; the customer gets created inline by the booking form
  // itself below, which *is* part of this flow).
  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from("products")
    .insert({
      sku: productSku,
      name: productName,
      category: "E2E",
      price: productPrice,
      status: "active",
      stock_qty: 100,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`Failed to seed test product: ${error?.message}`);
  productId = data.id;
});

test.afterAll(async () => {
  const supabase = getServiceClient();
  if (bookingId) {
    await supabase.from("ledger_entries").delete().eq("source", "booking").eq("source_id", bookingId);
    await supabase.from("booking_events").delete().eq("booking_id", bookingId);
    await supabase.from("booking_items").delete().eq("booking_id", bookingId);
    await supabase.from("bookings").delete().eq("id", bookingId);
  }
  if (customerId) {
    await supabase.from("customers").delete().eq("id", customerId);
  } else {
    await supabase.from("customers").delete().eq("name", customerName);
  }
  if (productId) {
    await supabase.from("products").delete().eq("id", productId);
  }
});

test("create a booking end-to-end, change its status, and confirm the invoice control", async ({ page }) => {
  await page.goto("/bookings/new");
  await expect(page.getByRole("heading", { name: "New Booking" })).toBeVisible();

  await page.getByLabel("Customer").fill(customerName);
  await expect(page.getByText(`Will create "${customerName}" as a new customer.`)).toBeVisible();

  // The item row is a free-text input matched against a datalist of
  // "SKU — Name" strings (components/bookings/booking-form.tsx) — must be
  // an exact match for the row to resolve to a product id.
  await page.getByPlaceholder("Search by SKU or name").fill(`${productSku} — ${productName}`);
  await expect(page.getByText(`Total: Rs ${productPrice.toLocaleString("en-PK")}`)).toBeVisible();

  await page.getByRole("button", { name: "Save booking" }).click();

  await expect(page).toHaveURL(/\/bookings\/[0-9a-f-]{36}$/, { timeout: 15_000 });
  bookingId = page.url().split("/bookings/")[1];

  const supabase = getServiceClient();
  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("name", customerName)
    .maybeSingle();
  customerId = customer?.id;

  // "Inquiry"/"Confirmed" also show up in the status <Select>'s combobox
  // value, its <option>, and the timeline — and data-slot="badge" alone
  // isn't specific enough either, since the header's role badge (e.g.
  // "Super Admin") is one too — so scope to the one badge that's a sibling
  // of the booking_no <h1>.
  const statusBadge = page
    .getByRole("heading", { level: 1 })
    .locator("xpath=..")
    .locator('[data-slot="badge"]');
  await expect(statusBadge).toHaveText("Inquiry");

  // Change status.
  await page.getByLabel("Status").click();
  await page.getByRole("option", { name: "Confirmed" }).click();
  await page.getByRole("button", { name: "Update status", exact: true }).click();
  await expect(page.getByText("Status updated.")).toBeVisible();
  await expect(statusBadge).toHaveText("Confirmed");

  // Invoice control is present and produces a download.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download invoice" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^invoice-.*\.pdf$/);
});
