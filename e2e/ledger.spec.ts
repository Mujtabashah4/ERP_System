import { test, expect } from "@playwright/test";
import { getServiceClient, parsePkr, uniqueSuffix } from "./helpers";

// Spec §7.3 critical path: "add ledger entry -> totals update".

const marker = `E2E ledger test ${uniqueSuffix()}`;
const AMOUNT = 1234;

// A minimal valid 8x8 red PNG, inline so the suite doesn't need a binary
// fixture file on disk (see e2e/employees-photo.spec.ts for why this can't
// just be a hand-rolled 1x1 PNG — Chromium's decoder rejects those).
const TEST_RECEIPT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP8z4AdMOEQH6QSAM1BAQ/oQeJvAAAAAElFTkSuQmCC",
  "base64"
);

test.afterAll(async () => {
  // The entry has no id captured client-side (createLedgerEntry doesn't
  // return one) — the unique description marker is what makes cleanup
  // targeted instead of a blanket "delete today's entries".
  const supabase = getServiceClient();
  const { data: entry } = await supabase
    .from("ledger_entries")
    .select("id, attachment_url")
    .eq("description", marker)
    .maybeSingle();
  if (entry?.attachment_url) {
    await supabase.storage.from("ledger-receipts").remove([entry.attachment_url]);
  }
  await supabase.from("ledger_entries").delete().eq("description", marker);
});

test("adding an expense entry updates the day's total-out", async ({ page }) => {
  await page.goto("/ledger");
  await expect(page.getByRole("heading", { name: "Ledger" })).toBeVisible();

  const totalOutCard = page.getByText("Total out").locator("xpath=..");
  const before = parsePkr((await totalOutCard.textContent()) ?? "");

  await page.getByRole("button", { name: "Add Entry" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  // Kind defaults to "Expense" already.
  await dialog.getByRole("button", { name: "Fuel" }).click();
  await dialog.getByLabel("Amount (PKR)").fill(String(AMOUNT));

  // Attach a unique description so teardown can find (and only) this row.
  await dialog.getByRole("button", { name: "Add party / description / reference / photo" }).click();
  await dialog.getByLabel("Description").fill(marker);

  // Also attach a receipt photo (spec §4.6 "optional party/description/
  // photo") — covers the upload -> private-bucket storage -> signed-URL
  // round trip end to end, not just the entry-totals path above.
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "receipt.png",
    mimeType: "image/png",
    buffer: TEST_RECEIPT_PNG,
  });
  await expect(dialog.getByRole("button", { name: "Remove" })).toBeVisible({ timeout: 10_000 });

  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved — add another or close this dialog.")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();

  await expect(async () => {
    const after = parsePkr((await totalOutCard.textContent()) ?? "");
    expect(after).toBe(before + AMOUNT);
  }).toPass({ timeout: 10_000 });

  const row = page.getByText(marker).locator("xpath=../../..");
  await expect(row).toBeVisible();
  await expect(row.getByRole("link", { name: "Receipt" })).toBeVisible();
});
