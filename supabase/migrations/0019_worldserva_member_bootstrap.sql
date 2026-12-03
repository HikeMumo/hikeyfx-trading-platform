-- WORLDSERVA account foundation.
-- Creates only a member profile for the authenticated user. It does not create
-- trading accounts, accept funds, or enable any regulated service.

create or replace function public.worldserva_bootstrap_member()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_display_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  v_display_name := coalesce(
    nullif(auth.jwt() -> 'user_metadata' ->> 'display_name', ''),
    nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), ''),
    'WORLDSERVA member'
  );

  insert into public.profiles (id, display_name)
  values (v_user_id, v_display_name)
  on conflict (id) do nothing;

  return v_user_id;
end;
$$;

revoke all on function public.worldserva_bootstrap_member() from public, anon;
grant execute on function public.worldserva_bootstrap_member() to authenticated;

comment on function public.worldserva_bootstrap_member() is
  'Creates a basic WORLDSERVA member profile only. Does not create trading accounts or enable services.';
