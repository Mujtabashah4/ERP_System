export type LedgerView = "day" | "week" | "month" | "year";

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Monday-start week (org_settings.week_start default 1), computed in UTC to avoid TZ drift on date-only values. */
function startOfWeek(d: Date): Date {
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diff = (day + 6) % 7; // days since Monday
  const start = new Date(d);
  start.setUTCDate(d.getUTCDate() - diff);
  return start;
}

export function getPeriodRange(view: LedgerView, referenceDate: string): { start: string; end: string } {
  const d = new Date(`${referenceDate}T00:00:00Z`);

  if (view === "day") {
    const end = new Date(d);
    end.setUTCDate(d.getUTCDate() + 1);
    return { start: toIsoDate(d), end: toIsoDate(end) };
  }

  if (view === "week") {
    const start = startOfWeek(d);
    const end = new Date(start);
    end.setUTCDate(start.getUTCDate() + 7);
    return { start: toIsoDate(start), end: toIsoDate(end) };
  }

  if (view === "month") {
    const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
    const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    return { start: toIsoDate(start), end: toIsoDate(end) };
  }

  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const end = new Date(Date.UTC(d.getUTCFullYear() + 1, 0, 1));
  return { start: toIsoDate(start), end: toIsoDate(end) };
}

export function shiftPeriod(view: LedgerView, referenceDate: string, direction: 1 | -1): string {
  const d = new Date(`${referenceDate}T00:00:00Z`);
  if (view === "day") d.setUTCDate(d.getUTCDate() + direction);
  else if (view === "week") d.setUTCDate(d.getUTCDate() + 7 * direction);
  else if (view === "month") d.setUTCMonth(d.getUTCMonth() + direction);
  else d.setUTCFullYear(d.getUTCFullYear() + direction);
  return toIsoDate(d);
}

export function formatPeriodLabel(view: LedgerView, referenceDate: string): string {
  const { start, end } = getPeriodRange(view, referenceDate);
  const startDate = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  endDate.setUTCDate(endDate.getUTCDate() - 1);

  const fmt = (dt: Date, opts: Intl.DateTimeFormatOptions) =>
    dt.toLocaleDateString("en-PK", { ...opts, timeZone: "UTC" });

  if (view === "day") return fmt(startDate, { dateStyle: "full" });
  if (view === "week") return `${fmt(startDate, { day: "numeric", month: "short" })} – ${fmt(endDate, { day: "numeric", month: "short", year: "numeric" })}`;
  if (view === "month") return fmt(startDate, { month: "long", year: "numeric" });
  return fmt(startDate, { year: "numeric" });
}

export function todayKarachi(): string {
  return new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
