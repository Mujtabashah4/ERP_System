-- RK Engineering ERP — 0014: settings helper RPCs
-- Spec: RK_ERP_MASTER_SPEC.md §5.10 "storage usage meter (DB size vs 500 MB)"

create or replace function public.get_db_size ()
returns bigint
language plpgsql
stable
security definer set search_path = public
as $$
begin
  if not public.authorize ('settings.manage') then
    raise exception 'settings.manage permission required';
  end if;

  return pg_database_size (current_database ());
end;
$$;
