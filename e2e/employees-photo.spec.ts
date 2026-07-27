import { test, expect } from "@playwright/test";
import { getServiceClient, uniqueSuffix } from "./helpers";

// Genuine spec gap (§4.2): employees.photo_url has existed since Phase 1
// but nothing ever wrote to it. This covers the upload -> private-bucket
// storage -> signed-URL round trip end to end: edit form upload, detail
// page header, and the employees list avatar column.

// A minimal valid 8x8 red PNG, inline so the suite doesn't need a binary
// fixture file on disk. (A hand-rolled 1x1 PNG failed Chromium's decoder —
// createImageBitmap() rejected it with "The source image could not be
// decoded" even though standard PNG tools read it fine — so this uses a
// slightly larger, PIL-encoded image instead.)
const TEST_PHOTO_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP8z4AdMOEQH6QSAM1BAQ/oQeJvAAAAAElFTkSuQmCC",
  "base64"
);

test.describe.configure({ mode: "serial" });

let employeeId: string;
let fullName: string;

test.beforeAll(async () => {
  const supabase = getServiceClient();
  const suffix = uniqueSuffix();
  fullName = `E2E Photo Employee ${suffix}`;

  const { data, error } = await supabase
    .from("employees")
    .insert({
      emp_code: `E2E-PH-${suffix}`,
      full_name: fullName,
      designation: "E2E Tester",
      date_joined: new Date().toISOString().slice(0, 10),
      employment_status: "active",
      salary_type: "monthly",
      base_salary: 50000,
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(`Failed to seed test employee: ${error?.message}`);
  employeeId = data.id;
});

test.afterAll(async () => {
  if (!employeeId) return;
  const supabase = getServiceClient();

  const { data: employee } = await supabase.from("employees").select("photo_url").eq("id", employeeId).single();
  if (employee?.photo_url) {
    await supabase.storage.from("employee-photos").remove([employee.photo_url]);
  }
  await supabase.from("employees").delete().eq("id", employeeId);
});

test("uploading a photo on the edit form shows up on the detail page and the list", async ({ page }) => {
  await page.goto(`/employees/${employeeId}/edit`);
  await expect(page.getByRole("heading", { name: `Edit ${fullName}` })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: TEST_PHOTO_PNG,
  });

  // Client-side compression (createImageBitmap -> canvas) runs before the
  // preview appears; "Remove" only shows once a photo is staged.
  await expect(page.getByRole("button", { name: "Remove" })).toBeVisible({ timeout: 10_000 });

  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(new RegExp(`/employees/${employeeId}$`));

  const detailPhoto = page.locator("img").first();
  await expect(detailPhoto).toBeVisible();
  await expect(detailPhoto).toHaveJSProperty("complete", true);
  const naturalWidth = await detailPhoto.evaluate((img: HTMLImageElement) => img.naturalWidth);
  expect(naturalWidth).toBeGreaterThan(0);

  await page.goto("/employees");
  const row = page.getByRole("row").filter({ hasText: fullName });
  await expect(row.locator("img")).toBeVisible();
});
