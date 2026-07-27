"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { deactivateEmployeeSchema, employeeSchema } from "@/lib/validators/employee";

export type EmployeeFormState = {
  error?: string;
  fieldErrors?: Partial<Record<keyof typeof employeeSchema.shape, string>>;
};

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Private bucket (spec §4.2) — returns the Storage PATH, not a public URL.
 * Every read goes through a server-generated signed URL instead, gated by
 * the same employees.read permission as the row (see the "employee-photos:
 * employees.read can view" RLS policy, 0018_employee_photos_storage.sql).
 */
async function uploadEmployeePhoto(
  supabase: ServerSupabase,
  employeeId: string,
  file: File
): Promise<string> {
  const path = `${employeeId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from("employee-photos")
    .upload(path, file, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

function extractPhotoFile(formData: FormData): File | null {
  const file = formData.get("photo");
  return file instanceof File && file.size > 0 ? file : null;
}

/**
 * Next numeric suffix after the highest existing `RK-###` code. Good enough
 * for a single factory's headcount; string ordering only stays numerically
 * correct as long as everyone keeps the zero-padded 3-digit convention the
 * form pre-fills (editable, per spec §4.2 "auto-suggested").
 */
export async function suggestEmployeeCode(): Promise<string> {
  await requirePermission("employees.read");
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select("emp_code")
    .like("emp_code", "RK-%")
    .order("emp_code", { ascending: false })
    .limit(1);

  const last = data?.[0]?.emp_code;
  const lastNum = last ? parseInt(last.replace("RK-", ""), 10) : 0;
  const next = Number.isFinite(lastNum) ? lastNum + 1 : 1;
  return `RK-${String(next).padStart(3, "0")}`;
}

// FormData.get() returns null for a field with no matching <input> at all
// (e.g. date_left, absent from the create form) and "" for one that exists
// but is empty. zod's `.optional()` only accepts undefined, not null or ""
// — normalize both here so every optional field behaves the same regardless
// of which form rendered it, instead of relying on `.or(z.literal(""))` per
// field and still missing the null case.
function optionalStr(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

function parseEmployeeForm(formData: FormData) {
  return employeeSchema.safeParse({
    emp_code: formData.get("emp_code"),
    full_name: formData.get("full_name"),
    father_name: optionalStr(formData, "father_name"),
    cnic: optionalStr(formData, "cnic"),
    phone: optionalStr(formData, "phone"),
    address: optionalStr(formData, "address"),
    designation: formData.get("designation"),
    department: optionalStr(formData, "department"),
    date_joined: formData.get("date_joined"),
    date_left: optionalStr(formData, "date_left"),
    employment_status: optionalStr(formData, "employment_status") ?? "active",
    salary_type: optionalStr(formData, "salary_type") ?? "monthly",
    base_salary: formData.get("base_salary"),
    standard_monthly_days: optionalStr(formData, "standard_monthly_days") ?? 26,
    standard_daily_hours: optionalStr(formData, "standard_daily_hours") ?? 8,
    overtime_multiplier: optionalStr(formData, "overtime_multiplier") ?? 1.5,
    emergency_contact: optionalStr(formData, "emergency_contact"),
    notes: optionalStr(formData, "notes"),
  });
}

export async function createEmployee(
  _prevState: EmployeeFormState,
  formData: FormData
): Promise<EmployeeFormState> {
  const user = await requirePermission("employees.write");
  const parsed = parseEmployeeForm(formData);

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors as EmployeeFormState["fieldErrors"] };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .insert({
      ...parsed.data,
      cnic: parsed.data.cnic || null,
      date_left: parsed.data.date_left || null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  const photo = extractPhotoFile(formData);
  if (photo) {
    try {
      const path = await uploadEmployeePhoto(supabase, data.id, photo);
      const { error: photoError } = await supabase
        .from("employees")
        .update({ photo_url: path })
        .eq("id", data.id);
      if (photoError) return { error: photoError.message };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Photo upload failed." };
    }
  }

  revalidatePath("/employees");
  redirect(`/employees/${data.id}`);
}

export async function updateEmployee(
  id: string,
  _prevState: EmployeeFormState,
  formData: FormData
): Promise<EmployeeFormState> {
  await requirePermission("employees.write");
  const parsed = parseEmployeeForm(formData);

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors as EmployeeFormState["fieldErrors"] };
  }

  const supabase = await createClient();

  let photo_url: string | null | undefined;
  const photo = extractPhotoFile(formData);
  if (photo) {
    try {
      photo_url = await uploadEmployeePhoto(supabase, id, photo);
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Photo upload failed." };
    }
  } else if (formData.get("remove_photo") === "on") {
    photo_url = null;
  }

  const { error } = await supabase
    .from("employees")
    .update({
      ...parsed.data,
      cnic: parsed.data.cnic || null,
      date_left: parsed.data.date_left || null,
      ...(photo_url !== undefined ? { photo_url } : {}),
    })
    .eq("id", id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/employees");
  revalidatePath(`/employees/${id}`);
  redirect(`/employees/${id}`);
}

export type DeactivateState = { error?: string };

export async function deactivateEmployee(
  _prevState: DeactivateState,
  formData: FormData
): Promise<DeactivateState> {
  await requirePermission("employees.delete");

  const parsed = deactivateEmployeeSchema.safeParse({
    id: formData.get("id"),
    employment_status: formData.get("employment_status"),
    date_left: formData.get("date_left"),
  });

  if (!parsed.success) {
    return { error: "Pick a status and a date left." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("employees")
    .update({
      employment_status: parsed.data.employment_status,
      date_left: parsed.data.date_left,
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/employees");
  revalidatePath(`/employees/${parsed.data.id}`);
  return {};
}
