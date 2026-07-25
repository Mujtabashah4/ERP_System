-- RK Engineering ERP — 0002: Custom Access Token Hook
-- Spec: RK_ERP_MASTER_SPEC.md §3.2
--
-- Supabase Auth (GoTrue) calls this function at token-issuance time (login,
-- token refresh) and merges its returned claims into the JWT. It is what
-- makes `auth.jwt() ->> 'user_role'` available to public.authorize() in
-- every RLS policy, without a table lookup on every request.
--
-- Wiring this up in a hosted project also requires enabling it in
-- Dashboard -> Authentication -> Hooks -> Custom Access Token, pointing at
-- public.custom_access_token_hook (supabase/config.toml already declares it
-- for local dev via `supabase start`).

create or replace function public.custom_access_token_hook (event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb;
  user_role public.app_role;
  user_role_version int;
begin
  select role, role_version
    into user_role, user_role_version
  from public.profiles
  where id = (event ->> 'user_id')::uuid;

  claims := event -> 'claims';

  if user_role is not null then
    claims := jsonb_set(claims, '{user_role}', to_jsonb(user_role));
    claims := jsonb_set(claims, '{role_version}', to_jsonb(user_role_version));
  end if;

  event := jsonb_set(event, '{claims}', claims);
  return event;
end;
$$;

-- GoTrue calls this as the supabase_auth_admin role, not as the
-- authenticated/anon roles the rest of the app uses. Lock it down to
-- exactly that.
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;
grant execute on function public.custom_access_token_hook to supabase_auth_admin;

grant usage on schema public to supabase_auth_admin;
grant select on public.profiles to supabase_auth_admin;

-- profiles already has RLS enabled (0001); supabase_auth_admin bypasses RLS
-- as a superuser-owned role, but this policy documents the intent
-- explicitly in case that ever changes.
create policy "profiles: auth admin reads for the token hook"
  on public.profiles for select
  to supabase_auth_admin
  using (true);
