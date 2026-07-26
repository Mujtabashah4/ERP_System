"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { customerSchema, type CustomerInput } from "@/lib/validators/customer";

export type CustomerFormState = {
  error?: string;
  fieldErrors?: Partial<Record<keyof CustomerInput, string>>;
};

function optionalStr(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

function parseCustomerForm(formData: FormData) {
  return customerSchema.safeParse({
    name: formData.get("name"),
    phone: optionalStr(formData, "phone"),
    cnic: optionalStr(formData, "cnic"),
    city: optionalStr(formData, "city"),
    district: optionalStr(formData, "district"),
    address: optionalStr(formData, "address"),
    customer_type: optionalStr(formData, "customer_type") ?? "farmer",
    notes: optionalStr(formData, "notes"),
  });
}

export async function createCustomer(
  _prevState: CustomerFormState,
  formData: FormData
): Promise<CustomerFormState> {
  const user = await requirePermission("customers.write");
  const parsed = parseCustomerForm(formData);

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors as CustomerFormState["fieldErrors"] };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .insert({
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      cnic: parsed.data.cnic || null,
      city: parsed.data.city || null,
      district: parsed.data.district || null,
      address: parsed.data.address || null,
      customer_type: parsed.data.customer_type,
      notes: parsed.data.notes || null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/customers");
  redirect(`/customers/${data.id}`);
}

/** Non-redirecting create, for inline "new customer" from the booking form. */
export async function createCustomerInline(name: string): Promise<{ id: string } | { error: string }> {
  const user = await requirePermission("customers.write");
  const trimmed = name.trim();
  if (!trimmed) return { error: "Customer name is required." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .insert({ name: trimmed, created_by: user.id })
    .select("id")
    .single();

  if (error) return { error: error.message };
  return { id: data.id };
}

export async function updateCustomer(
  id: string,
  _prevState: CustomerFormState,
  formData: FormData
): Promise<CustomerFormState> {
  await requirePermission("customers.write");
  const parsed = parseCustomerForm(formData);

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors as CustomerFormState["fieldErrors"] };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update({
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      cnic: parsed.data.cnic || null,
      city: parsed.data.city || null,
      district: parsed.data.district || null,
      address: parsed.data.address || null,
      customer_type: parsed.data.customer_type,
      notes: parsed.data.notes || null,
    })
    .eq("id", id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${id}`);
  redirect(`/customers/${id}`);
}
