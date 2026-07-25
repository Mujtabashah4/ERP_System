-- RK Engineering ERP — 0001: roles, permissions, profiles
-- Spec: RK_ERP_MASTER_SPEC.md §3.2, §4.1
--
-- Establishes the RBAC primitives every other migration and every RLS policy
-- in this project depends on: the role enum, the permission enum, the
-- role -> permission seed matrix, and the profiles table that mirrors
-- auth.users with the app-level role.

create type public.app_role as enum ('super_admin', 'admin', 'moderator');

create type public.app_permission as enum (
  'employees.read', 'employees.write', 'employees.delete',
  'attendance.read', 'attendance.write',
  'payroll.read', 'payroll.write', 'payroll.finalize',
  'loans.read', 'loans.write',
  'ledger.read', 'ledger.write', 'ledger.delete',
  'products.read', 'products.write', 'products.delete',
  'bookings.read', 'bookings.write', 'bookings.delete',
  'customers.read', 'customers.write',
  'reports.read',
  'users.manage', 'settings.manage', 'audit.read'
);

-- profiles mirrors auth.users 1:1 and carries the app-level role.
-- role_version bumps whenever role changes, so middleware can force a JWT
-- refresh on stale-claim mismatch (spec §3.2 "JWT staleness").
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  role public.app_role not null default 'moderator',
  role_version int not null default 1,
  is_active boolean not null default true,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.role_permissions (
  id bigint generated always as identity primary key,
  role public.app_role not null,
  permission public.app_permission not null,
  unique (role, permission)
);

-- updated_at maintenance trigger, reused by every table with an updated_at column.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- New auth.users row -> profiles row, so every authenticated user always has
-- a profile. Users are created invite-only via supabase.auth.admin (server,
-- service-role key); full_name/role are supplied in that call's user_metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    new.email,
    coalesce((new.raw_user_meta_data ->> 'role')::public.app_role, 'moderator')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Seed the permission matrix (spec §3.2 permission matrix table).
insert into public.role_permissions (role, permission) values
  -- super_admin: everything
  ('super_admin', 'employees.read'), ('super_admin', 'employees.write'), ('super_admin', 'employees.delete'),
  ('super_admin', 'attendance.read'), ('super_admin', 'attendance.write'),
  ('super_admin', 'payroll.read'), ('super_admin', 'payroll.write'), ('super_admin', 'payroll.finalize'),
  ('super_admin', 'loans.read'), ('super_admin', 'loans.write'),
  ('super_admin', 'ledger.read'), ('super_admin', 'ledger.write'), ('super_admin', 'ledger.delete'),
  ('super_admin', 'products.read'), ('super_admin', 'products.write'), ('super_admin', 'products.delete'),
  ('super_admin', 'bookings.read'), ('super_admin', 'bookings.write'), ('super_admin', 'bookings.delete'),
  ('super_admin', 'customers.read'), ('super_admin', 'customers.write'),
  ('super_admin', 'reports.read'),
  ('super_admin', 'users.manage'), ('super_admin', 'settings.manage'), ('super_admin', 'audit.read'),

  -- admin: full read/write except employees.delete, payroll.finalize, loans (read/write ok),
  -- ledger.delete allowed, users/settings.manage not allowed, audit.read (read-only, enforced in UI)
  ('admin', 'employees.read'), ('admin', 'employees.write'),
  ('admin', 'attendance.read'), ('admin', 'attendance.write'),
  ('admin', 'payroll.read'), ('admin', 'payroll.write'),
  ('admin', 'loans.read'), ('admin', 'loans.write'),
  ('admin', 'ledger.read'), ('admin', 'ledger.write'), ('admin', 'ledger.delete'),
  ('admin', 'products.read'), ('admin', 'products.write'), ('admin', 'products.delete'),
  ('admin', 'bookings.read'), ('admin', 'bookings.write'), ('admin', 'bookings.delete'),
  ('admin', 'customers.read'), ('admin', 'customers.write'),
  ('admin', 'reports.read'),
  ('admin', 'audit.read'),

  -- moderator: data-entry role. Zero salary/loan visibility.
  ('moderator', 'employees.read'),
  ('moderator', 'attendance.read'), ('moderator', 'attendance.write'),
  ('moderator', 'ledger.read'), ('moderator', 'ledger.write'),
  ('moderator', 'products.read'),
  ('moderator', 'bookings.read'), ('moderator', 'bookings.write'),
  ('moderator', 'customers.read'), ('moderator', 'customers.write');

-- authorize(): the single check every RLS policy in this project calls.
-- Reads the role straight off the request JWT (the custom access token hook
-- in 0002_auth_hook.sql puts it there as `user_role`), so it never has to
-- hit the profiles table — cheap enough to call from every policy.
create or replace function public.authorize (requested_permission public.app_permission)
returns boolean
language plpgsql
stable
security definer set search_path = public
as $$
declare
  jwt_role public.app_role;
  has_permission boolean;
begin
  jwt_role := nullif((select auth.jwt () ->> 'user_role'), '')::public.app_role;

  if jwt_role is null then
    return false;
  end if;

  select exists (
    select 1
    from public.role_permissions rp
    where rp.role = jwt_role
      and rp.permission = requested_permission
  ) into has_permission;

  return has_permission;
end;
$$;

-- RLS: default deny everywhere. Enabling RLS with no policy already denies
-- all access to non-owning roles; these two tables get narrow read policies
-- for authenticated users (everyone needs to read their own profile + role,
-- and RLS policies elsewhere need to read role_permissions via authorize()).
alter table public.profiles enable row level security;
alter table public.role_permissions enable row level security;

-- RLS policies only ever narrow what a grant already allows; Postgres still
-- requires the baseline table-level grant to the `authenticated` role or
-- every query 42501s before RLS is even evaluated.
grant select, update on public.profiles to authenticated;
grant select on public.role_permissions to authenticated;

create policy "profiles: users read their own row"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid ()));

create policy "profiles: super_admin reads all rows"
  on public.profiles for select
  to authenticated
  using (public.authorize ('users.manage'));

create policy "profiles: super_admin manages roles/status"
  on public.profiles for update
  to authenticated
  using (public.authorize ('users.manage'))
  with check (public.authorize ('users.manage'));

create policy "role_permissions: readable by any authenticated user"
  on public.role_permissions for select
  to authenticated
  using (true);

-- No insert/update/delete policies on role_permissions from the client;
-- the matrix changes only via a migration.
