"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPkr } from "@/lib/format";
import { BOOKING_STATUSES } from "@/lib/validators/booking";

type BookingRow = {
  id: string;
  booking_no: string;
  status: string;
  booking_date: string;
  expected_delivery: string | null;
  total_amount: number;
  advance_amount: number;
  customers: { name: string } | null;
};

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  inquiry: "outline",
  confirmed: "secondary",
  advance_received: "secondary",
  in_production: "default",
  ready: "default",
  delivered: "default",
  completed: "default",
  cancelled: "destructive",
};

export function BookingsList({ bookings }: { bookings: BookingRow[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (status !== "all" && b.status !== status) return false;
      if (!query.trim()) return true;
      const q = query.trim().toLowerCase();
      return b.booking_no.toLowerCase().includes(q) || (b.customers?.name.toLowerCase().includes(q) ?? false);
    });
  }, [bookings, query, status]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Input
          placeholder="Search booking # or customer"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-sm"
        />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {BOOKING_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s.replace("_", " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Booking #</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Booked</TableHead>
              <TableHead>Expected delivery</TableHead>
              <TableHead>Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length ? (
              filtered.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>
                    <Link href={`/bookings/${b.id}`} className="font-medium hover:underline">
                      {b.booking_no}
                    </Link>
                  </TableCell>
                  <TableCell>{b.customers?.name ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[b.status] ?? "outline"}>{b.status.replace("_", " ")}</Badge>
                  </TableCell>
                  <TableCell>{b.booking_date}</TableCell>
                  <TableCell>{b.expected_delivery ?? "—"}</TableCell>
                  <TableCell>{formatPkr(b.total_amount)}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  No bookings yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <p className="text-sm text-muted-foreground">{filtered.length} booking(s)</p>
    </div>
  );
}
