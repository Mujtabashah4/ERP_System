"use client";

import { startTransition, useActionState, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { createBooking, type BookingFormState } from "@/lib/actions/bookings";
import { createCustomerInline } from "@/lib/actions/customers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatPkr, maskPhone } from "@/lib/format";

type CustomerOption = { id: string; name: string; phone: string | null };
type ProductOption = { id: string; sku: string; name: string; price: number | null };

type ItemRow = { key: number; productId: string | null; label: string; quantity: string; unitPrice: string };

let rowKey = 0;

export function BookingForm({
  customers,
  products,
}: {
  customers: CustomerOption[];
  products: ProductOption[];
}) {
  const t = useTranslations("Bookings");
  const [state, formAction, pending] = useActionState<BookingFormState, FormData>(createBooking, {});
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [subsidyScheme, setSubsidyScheme] = useState("none");
  const [items, setItems] = useState<ItemRow[]>([
    { key: rowKey++, productId: null, label: "", quantity: "1", unitPrice: "" },
  ]);

  const customerMatch = useMemo(
    () => customers.find((c) => c.name.toLowerCase() === customerName.trim().toLowerCase()),
    [customers, customerName]
  );

  const total = useMemo(
    () => items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0),
    [items]
  );

  function addItemRow() {
    setItems((rows) => [...rows, { key: rowKey++, productId: null, label: "", quantity: "1", unitPrice: "" }]);
  }

  function removeItemRow(key: number) {
    setItems((rows) => (rows.length > 1 ? rows.filter((r) => r.key !== key) : rows));
  }

  function updateItemLabel(key: number, label: string) {
    const match = products.find((p) => `${p.sku} — ${p.name}` === label);
    setItems((rows) =>
      rows.map((r) =>
        r.key === key
          ? {
              ...r,
              label,
              productId: match?.id ?? null,
              unitPrice: match?.price != null ? String(match.price) : r.unitPrice,
            }
          : r
      )
    );
  }

  function updateItemField(key: number, field: "quantity" | "unitPrice", value: string) {
    setItems((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }

  async function handleFormAction(formData: FormData) {
    if (!customerName.trim()) {
      toast.error(t("pickCustomerError"));
      return;
    }

    let customerId = customerMatch?.id ?? null;
    if (!customerId) {
      setCreatingCustomer(true);
      const result = await createCustomerInline(customerName);
      setCreatingCustomer(false);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      customerId = result.id;
    }

    const unresolvedRow = items.find((r) => !r.productId);
    if (unresolvedRow) {
      toast.error(t("unrecognizedProduct", { label: unresolvedRow.label || t("emptyPlaceholder") }));
      return;
    }

    formData.set("customer_id", customerId);
    formData.set(
      "items",
      JSON.stringify(
        items.map((r) => ({
          product_id: r.productId,
          quantity: Number(r.quantity) || 1,
          unit_price: Number(r.unitPrice) || 0,
        }))
      )
    );
    // handleFormAction crosses an await boundary (createCustomerInline)
    // before reaching here, which exits the implicit transition React sets
    // up for form actions — without re-entering one, useActionState's
    // pending/redirect handling silently breaks.
    startTransition(() => {
      formAction(formData);
    });
  }

  const errors = state.fieldErrors ?? {};

  return (
    <form action={handleFormAction} className="flex flex-col gap-8">
      {state.error ? (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>
      ) : null}

      <input type="hidden" name="subsidy_scheme" value={subsidyScheme} />

      <FieldSet>
        <Field>
          <FieldLabel htmlFor="customer_name">{t("customerLabel")}</FieldLabel>
          <Input
            id="customer_name"
            list="customer-options"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder={t("customerSearchPlaceholder")}
            required
          />
          <datalist id="customer-options">
            {customers.map((c) => (
              <option key={c.id} value={c.name}>
                {c.phone ? maskPhone(c.phone) : ""}
              </option>
            ))}
          </datalist>
          {customerName.trim() && !customerMatch ? (
            <p className="text-xs text-muted-foreground">{t("willCreateCustomer", { name: customerName.trim() })}</p>
          ) : null}
          {errors.customer_id ? <FieldError errors={[{ message: errors.customer_id }]} /> : null}
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{t("productsLabel")}</span>
          {items.map((row) => (
            <div key={row.key} className="flex items-center gap-2">
              <Input
                list="product-options"
                value={row.label}
                onChange={(e) => updateItemLabel(row.key, e.target.value)}
                placeholder={t("productSearchPlaceholder")}
                className="flex-1"
              />
              <Input
                type="number"
                min="1"
                value={row.quantity}
                onChange={(e) => updateItemField(row.key, "quantity", e.target.value)}
                className="w-20"
                aria-label={t("quantityAriaLabel")}
              />
              <Input
                type="number"
                min="0"
                step="0.01"
                value={row.unitPrice}
                onChange={(e) => updateItemField(row.key, "unitPrice", e.target.value)}
                className="w-32"
                aria-label={t("unitPriceLabel")}
              />
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => removeItemRow(row.key)}>
                <X className="size-4" />
              </Button>
            </div>
          ))}
          <datalist id="product-options">
            {products.map((p) => (
              <option key={p.id} value={`${p.sku} — ${p.name}`} />
            ))}
          </datalist>
          <Button type="button" variant="outline" size="sm" onClick={addItemRow} className="self-start">
            <Plus className="size-3.5" />
            {t("addProduct")}
          </Button>
          {errors.items ? <FieldError errors={[{ message: errors.items }]} /> : null}
          <p className="text-sm font-medium">
            {t("total")}: {formatPkr(total)}
          </p>
        </div>

        <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
          <Field>
            <FieldLabel htmlFor="scheme">{t("subsidySchemeLabel")}</FieldLabel>
            <Select value={subsidyScheme} onValueChange={setSubsidyScheme}>
              <SelectTrigger id="scheme" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("subsidySchemeNone")}</SelectItem>
                <SelectItem value="PCAP">PCAP</SelectItem>
                <SelectItem value="AFMP">AFMP</SelectItem>
                <SelectItem value="PMA">PMA</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {subsidyScheme !== "none" ? (
            <Field>
              <FieldLabel htmlFor="subsidy_ref">{t("subsidyRefLabel")}</FieldLabel>
              <Input id="subsidy_ref" name="subsidy_ref" />
            </Field>
          ) : null}
          <Field>
            <FieldLabel htmlFor="booking_date">{t("bookingDateLabel")}</FieldLabel>
            <Input id="booking_date" name="booking_date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required />
          </Field>
          <Field>
            <FieldLabel htmlFor="expected_delivery">{t("expectedDelivery")}</FieldLabel>
            <Input id="expected_delivery" name="expected_delivery" type="date" />
          </Field>
          <Field>
            <FieldLabel htmlFor="advance_amount">{t("advanceReceivedLabel")}</FieldLabel>
            <Input id="advance_amount" name="advance_amount" type="number" min="0" step="0.01" defaultValue="0" />
          </Field>
        </FieldGroup>

        <Field>
          <FieldLabel htmlFor="notes">{t("notesLabel")}</FieldLabel>
          <Textarea id="notes" name="notes" rows={2} />
        </Field>
      </FieldSet>

      <Button type="submit" disabled={pending || creatingCustomer} className="h-12 self-start text-base">
        {pending || creatingCustomer ? t("saving") : t("saveBooking")}
      </Button>
    </form>
  );
}
