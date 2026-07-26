"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AUDITED_TABLES } from "@/lib/audit-tables";

const FILTER_KEYS = ["table", "user", "from", "to", "record"] as const;

export function AuditFilters({ users }: { users: { id: string; name: string }[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function setParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    router.push(`/audit?${params.toString()}`);
  }

  const hasFilters = FILTER_KEYS.some((k) => searchParams.get(k));

  function clearAll() {
    router.push("/audit");
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
      <Select value={searchParams.get("table") ?? "all"} onValueChange={(v) => setParam("table", v === "all" ? null : v)}>
        <SelectTrigger size="sm" className="w-44">
          <SelectValue placeholder="Table" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All tables</SelectItem>
          {AUDITED_TABLES.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={searchParams.get("user") ?? "all"} onValueChange={(v) => setParam("user", v === "all" ? null : v)}>
        <SelectTrigger size="sm" className="w-40">
          <SelectValue placeholder="User" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Anyone</SelectItem>
          {users.map((u) => (
            <SelectItem key={u.id} value={u.id}>
              {u.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        type="date"
        value={searchParams.get("from") ?? ""}
        onChange={(e) => setParam("from", e.target.value || null)}
        className="w-40"
        aria-label="From date"
      />
      <Input
        type="date"
        value={searchParams.get("to") ?? ""}
        onChange={(e) => setParam("to", e.target.value || null)}
        className="w-40"
        aria-label="To date"
      />
      <Input
        placeholder="Record ID"
        defaultValue={searchParams.get("record") ?? ""}
        onBlur={(e) => setParam("record", e.target.value || null)}
        className="w-40"
      />

      {hasFilters ? (
        <Button type="button" variant="ghost" size="sm" onClick={clearAll}>
          Clear
        </Button>
      ) : null}
    </div>
  );
}
