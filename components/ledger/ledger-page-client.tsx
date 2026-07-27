"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatPkr } from "@/lib/format";
import { formatPeriodLabel, shiftPeriod, type LedgerView } from "@/lib/ledger-period";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LedgerEntryForm } from "@/components/ledger/ledger-entry-form";
import { LedgerEntriesList, type LedgerEntryRow } from "@/components/ledger/ledger-entries-list";
import { LedgerAnalytics, type LedgerAnalyticsData } from "@/components/ledger/ledger-analytics";
import { LedgerFilters } from "@/components/ledger/ledger-filters";

export type LedgerTab = LedgerView | "analytics";

type Category = {
  id: string;
  name: string;
  name_ur: string | null;
  kind: string;
  color: string;
  usageRank: number;
};

export function LedgerPageClient({
  tab,
  referenceDate,
  categories,
  amountTypoThreshold,
  entries,
  receiptUrls,
  canWrite,
  canVoid,
  analytics,
  filterCategories,
  enteredByOptions,
}: {
  tab: LedgerTab;
  referenceDate: string;
  categories: Category[];
  amountTypoThreshold: number;
  entries: LedgerEntryRow[];
  /** entry id -> signed URL; ledger_entries.attachment_url is a private Storage path. */
  receiptUrls: Record<string, string>;
  canWrite: boolean;
  canVoid: boolean;
  analytics?: LedgerAnalyticsData;
  filterCategories?: { id: string; name: string }[];
  enteredByOptions?: { id: string; name: string }[];
}) {
  const t = useTranslations("Ledger");
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const isAnalytics = tab === "analytics";

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of entries) {
      if (e.is_voided) continue;
      if (e.kind === "income") income += e.amount;
      else expense += e.amount;
    }
    return { income, expense, net: income - expense };
  }, [entries]);

  function goTo(nextTab: LedgerTab, date: string) {
    router.push(`/ledger?view=${nextTab}&date=${date}`);
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
          <p className="text-muted-foreground">{t("subtitle")}</p>
        </div>
        {canWrite ? (
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <Button onClick={() => setAddOpen(true)} className="h-11">
              <Plus className="size-4" />
              {t("addEntry")}
            </Button>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
              <DialogHeader>
                <DialogTitle>{t("addEntryDialogTitle")}</DialogTitle>
              </DialogHeader>
              <LedgerEntryForm
                categories={categories}
                amountTypoThreshold={amountTypoThreshold}
                onSaved={() => router.refresh()}
              />
            </DialogContent>
          </Dialog>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onValueChange={(v) => goTo(v as LedgerTab, referenceDate)}>
          <TabsList>
            <TabsTrigger value="day">{t("tabs.day")}</TabsTrigger>
            <TabsTrigger value="week">{t("tabs.week")}</TabsTrigger>
            <TabsTrigger value="month">{t("tabs.month")}</TabsTrigger>
            <TabsTrigger value="year">{t("tabs.year")}</TabsTrigger>
            <TabsTrigger value="analytics">{t("tabs.analytics")}</TabsTrigger>
          </TabsList>
        </Tabs>

        {!isAnalytics ? (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => goTo(tab, shiftPeriod(tab, referenceDate, -1))}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="min-w-40 text-center text-sm font-medium">
              {formatPeriodLabel(tab, referenceDate)}
            </span>
            <Button
              variant="outline"
              size="icon"
              onClick={() => goTo(tab, shiftPeriod(tab, referenceDate, 1))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        ) : null}
      </div>

      {isAnalytics ? (
        analytics ? <LedgerAnalytics data={analytics} /> : null
      ) : (
        <>
          <LedgerFilters categories={filterCategories ?? []} enteredByOptions={enteredByOptions ?? []} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">{t("totals.totalIn")}</span>
                <span className="text-2xl font-semibold text-income">{formatPkr(totals.income)}</span>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">{t("totals.totalOut")}</span>
                <span className="text-2xl font-semibold text-expense">{formatPkr(totals.expense)}</span>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">{t("totals.net")}</span>
                <span
                  className={`text-2xl font-semibold ${totals.net >= 0 ? "text-income" : "text-expense"}`}
                >
                  {formatPkr(totals.net)}
                </span>
              </CardContent>
            </Card>
          </div>

          <LedgerEntriesList entries={entries} view={tab} canVoid={canVoid} receiptUrls={receiptUrls} />
        </>
      )}
    </div>
  );
}
