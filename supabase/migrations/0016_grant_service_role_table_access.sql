-- RK Engineering ERP — 0016: grant service_role full table access
--
-- service_role has BYPASSRLS, but bypassing RLS never substitutes for the
-- base table GRANT Postgres checks first — and every migration in this
-- project only ever granted select/insert/update/delete to `authenticated`,
-- assuming service_role's RLS bypass meant it needed no grant of its own.
-- It didn't: `createAdminClient()` (lib/supabase/admin.ts) hit "permission
-- denied for table profiles" the first time it queried a public table
-- directly (Settings → Data export), and the same gap exists on every
-- other table here. Grant service_role full DML now, and default privileges
-- so it's automatic for tables created by future migrations too.
grant select, insert, update, delete on all tables in schema public to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
