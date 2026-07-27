-- RK Engineering ERP — 0022: fix ledger_daily_trend / ledger_month_over_month
-- full-table scans (performance pass, spec §12 "explain analyze")
--
-- Found via EXPLAIN ANALYZE against a synthetic 8,000-row ledger_entries
-- table: ledger_category_breakdown and ledger_payment_method_split both
-- filter `le.entry_date >= p_start and le.entry_date < p_end` directly, so
-- the planner uses ledger_entries_entry_date_idx and only touches rows in
-- the requested range. ledger_daily_trend and ledger_month_over_month only
-- joined on date *equality* against a small generate_series, with no range
-- predicate on the ledger_entries side — the planner has no way to know
-- most rows can't match, so it seq-scans the ENTIRE table every call
-- regardless of the requested period. Unlike audit_logs (which has a
-- retention job, 0020), ledger_entries has no pruning at all — it grows
-- forever, so this is a genuine unbounded-growth cost, not a
-- current-scale-only concern (both dashboard KPI charts call these).
--
-- Fix: add the same explicit date-range predicate the other two RPCs
-- already use, on the join condition. Same output for every valid input;
-- the generate_series bounds already implied it, this just lets the
-- planner act on it.

create or replace function public.ledger_daily_trend (p_start date, p_end date)
returns table (day date, income numeric, expense numeric)
language sql
stable
as $$
  select d::date as day,
    coalesce(sum(le.amount) filter (where le.kind = 'income'), 0) as income,
    coalesce(sum(le.amount) filter (where le.kind = 'expense'), 0) as expense
  from generate_series(p_start, p_end - interval '1 day', interval '1 day') d
  left join public.ledger_entries le
    on le.entry_date = d::date
    and le.is_voided = false
    and le.entry_date >= p_start and le.entry_date < p_end
  group by d
  order by d;
$$;

create or replace function public.ledger_month_over_month (p_months int default 12)
returns table (month date, income numeric, expense numeric)
language sql
stable
as $$
  select gs.month,
    coalesce(sum(le.amount) filter (where le.kind = 'income'), 0) as income,
    coalesce(sum(le.amount) filter (where le.kind = 'expense'), 0) as expense
  from generate_series(
    date_trunc('month', current_date) - ((p_months - 1) || ' months')::interval,
    date_trunc('month', current_date),
    interval '1 month'
  ) as gs (month)
  left join public.ledger_entries le
    on date_trunc('month', le.entry_date) = gs.month
    and le.is_voided = false
    and le.entry_date >= date_trunc('month', current_date) - ((p_months - 1) || ' months')::interval
    and le.entry_date < date_trunc('month', current_date) + interval '1 month'
  group by gs.month
  order by gs.month;
$$;
