-- RK Engineering ERP — 0006: attendance
-- Spec: RK_ERP_MASTER_SPEC.md §4.3
--
-- The finalized-payroll-month lock ("editing attendance for a month whose
-- payroll is already finalized is blocked by trigger") is added alongside
-- the Payroll migration once salary_runs exists — it can't reference a
-- table that isn't created yet.

create table public.attendance (
  id uuid primary key default gen_random_uuid (),
  employee_id uuid not null references public.employees (id),
  att_date date not null,
  status text not null
    check (status in ('present', 'absent', 'half_day', 'paid_leave', 'unpaid_leave', 'holiday')),
  check_in time,
  check_out time,
  overtime_hours numeric(4, 2) not null default 0 check (overtime_hours between 0 and 12),
  note text,
  marked_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, att_date)
);

create index on public.attendance (att_date);
create index on public.attendance (employee_id, att_date);

create trigger set_updated_at
  before update on public.attendance
  for each row
  execute function public.set_updated_at ();

create trigger audit_attendance
  after insert or update or delete on public.attendance
  for each row
  execute function public.audit_trigger_fn ();

alter table public.attendance enable row level security;
grant select, insert, update on public.attendance to authenticated;

-- Every role that can see attendance can also mark it (spec matrix:
-- attendance.read/write is ✅/✅ for super_admin, admin, and moderator
-- alike — this is the shared daily task, not permission-tiered like the
-- rest of the app).
create policy "attendance: attendance.read views"
  on public.attendance for select
  to authenticated
  using (public.authorize ('attendance.read'));

create policy "attendance: attendance.write inserts"
  on public.attendance for insert
  to authenticated
  with check (public.authorize ('attendance.write'));

create policy "attendance: attendance.write updates"
  on public.attendance for update
  to authenticated
  using (public.authorize ('attendance.write'))
  with check (public.authorize ('attendance.write'));
