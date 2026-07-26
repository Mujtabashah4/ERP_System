-- RK Engineering ERP — 0010: ledger analytics RPCs
-- Spec: RK_ERP_MASTER_SPEC.md §5.6, §6
--
-- Security invoker (the default — no `security definer` here): each
-- function's internal query runs as the calling user, so the existing
-- `ledger.read` RLS policy on ledger_entries applies exactly as it does to
-- a direct select. No separate permission check needed inside — a caller
-- without ledger.read simply gets empty aggregates back, which is the
-- correct, safe outcome for a chart.

create or replace function public.ledger_category_breakdown (p_start date, p_end date, p_kind text default null)
returns table (category_id uuid, category_name text, category_color text, total numeric)
language sql
stable
as $$
  select lc.id, lc.name, lc.color, coalesce(sum(le.amount), 0) as total
  from public.ledger_categories lc
  left join public.ledger_entries le
    on le.category_id = lc.id
    and le.is_voided = false
    and le.entry_date >= p_start and le.entry_date < p_end
    and (p_kind is null or le.kind = p_kind)
  where lc.deleted_at is null
  group by lc.id, lc.name, lc.color
  having coalesce(sum(le.amount), 0) > 0
  order by total desc;
$$;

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
    on le.entry_date = d::date and le.is_voided = false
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
    on date_trunc('month', le.entry_date) = gs.month and le.is_voided = false
  group by gs.month
  order by gs.month;
$$;

create or replace function public.ledger_payment_method_split (p_start date, p_end date)
returns table (payment_method text, total numeric)
language sql
stable
as $$
  select le.payment_method, sum(le.amount) as total
  from public.ledger_entries le
  where le.is_voided = false
    and le.entry_date >= p_start and le.entry_date < p_end
  group by le.payment_method
  order by total desc;
$$;

revoke all on function public.ledger_category_breakdown from public;
revoke all on function public.ledger_daily_trend from public;
revoke all on function public.ledger_month_over_month from public;
revoke all on function public.ledger_payment_method_split from public;

grant execute on function public.ledger_category_breakdown to authenticated;
grant execute on function public.ledger_daily_trend to authenticated;
grant execute on function public.ledger_month_over_month to authenticated;
grant execute on function public.ledger_payment_method_split to authenticated;
