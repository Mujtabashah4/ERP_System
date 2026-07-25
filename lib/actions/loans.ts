"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  issueLoanSchema,
  recordRepaymentSchema,
  updateLoanStatusSchema,
} from "@/lib/validators/loan";

export type LoanFormState = { error?: string; fieldErrors?: Record<string, string> };

export async function issueLoan(
  _prevState: LoanFormState,
  formData: FormData
): Promise<LoanFormState> {
  const user = await requirePermission("loans.write");

  const parsed = issueLoanSchema.safeParse({
    employee_id: formData.get("employee_id"),
    kind: formData.get("kind") || "advance",
    principal: formData.get("principal"),
    installment_amount: formData.get("installment_amount"),
    start_period: formData.get("start_period"),
    reason: formData.get("reason") || undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string> };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("loans")
    .insert({
      employee_id: parsed.data.employee_id,
      kind: parsed.data.kind,
      principal: parsed.data.principal,
      outstanding: parsed.data.principal,
      installment_amount: parsed.data.installment_amount,
      start_period: parsed.data.start_period,
      reason: parsed.data.reason || null,
      approved_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/loans");
  redirect(`/loans/${data.id}`);
}

export type RepaymentState = { error?: string };

export async function recordRepayment(
  _prevState: RepaymentState,
  formData: FormData
): Promise<RepaymentState> {
  const user = await requirePermission("loans.write");

  const parsed = recordRepaymentSchema.safeParse({
    loan_id: formData.get("loan_id"),
    amount: formData.get("amount"),
    method: formData.get("method"),
  });

  if (!parsed.success) {
    return { error: "Enter a valid amount and method." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("loan_repayments").insert({
    loan_id: parsed.data.loan_id,
    amount: parsed.data.amount,
    method: parsed.data.method,
    recorded_by: user.id,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/loans/${parsed.data.loan_id}`);
  revalidatePath("/loans");
  return {};
}

export async function updateLoanStatus(
  _prevState: RepaymentState,
  formData: FormData
): Promise<RepaymentState> {
  await requirePermission("loans.write");

  const parsed = updateLoanStatusSchema.safeParse({
    loan_id: formData.get("loan_id"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return { error: "Invalid status." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("loans")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.loan_id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/loans/${parsed.data.loan_id}`);
  revalidatePath("/loans");
  return {};
}
