import { test, expect } from "@playwright/test";
import { getServiceClient, parsePkr, uniqueSuffix } from "./helpers";

// Spec §7.3 critical path: "add ledger entry -> totals update".

const marker = `E2E ledger test ${uniqueSuffix()}`;
const AMOUNT = 1234;

test.afterAll(async () => {
  // The entry has no id captured client-side (createLedgerEntry doesn't
  // return one) — the unique description marker is what makes cleanup
  // targeted instead of a blanket "delete today's entries".
  const supabase = getServiceClient();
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
  await dialog.getByRole("button", { name: "Add party / description / reference" }).click();
  await dialog.getByLabel("Description").fill(marker);

  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved — add another or close this dialog.")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();

  await expect(async () => {
    const after = parsePkr((await totalOutCard.textContent()) ?? "");
    expect(after).toBe(before + AMOUNT);
  }).toPass({ timeout: 10_000 });

  await expect(page.getByText(marker)).toBeVisible();
});
