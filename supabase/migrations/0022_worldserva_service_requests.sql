-- WORLDSERVA customer service requests and participant messaging.
-- This is a request workflow, not payment, escrow or guaranteed booking fulfilment.

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.service_listings(id) on delete restrict,
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  provider_user_id uuid not null references public.provider_profiles(user_id) on delete restrict,
  request_message text not null check (length(btrim(request_message)) between 10 and 3000),
  status text not null default 'new' check (status in ('new','accepted','declined','cancelled','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint no_self_service_request check (customer_user_id <> provider_user_id)
);

create index service_requests_customer_idx on public.service_requests(customer_user_id,created_at desc);
create index service_requests_provider_idx on public.service_requests(provider_user_id,status,created_at desc);

create table public.service_request_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete restrict,
  body text not null check (length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index service_request_messages_request_idx on public.service_request_messages(request_id,created_at asc);

alter table public.service_requests enable row level security;
alter table public.service_request_messages enable row level security;
revoke all on public.service_requests, public.service_request_messages from public, anon, authenticated;
grant select on public.service_requests to authenticated;
grant select, insert on public.service_request_messages to authenticated;

create policy "Customers and assigned providers can read service requests"
  on public.service_requests for select to authenticated
  using (customer_user_id=(select auth.uid()) or provider_user_id=(select auth.uid()));

create policy "Request participants can read messages"
  on public.service_request_messages for select to authenticated
  using (exists (
    select 1 from public.service_requests r
    where r.id=service_request_messages.request_id
      and (r.customer_user_id=(select auth.uid()) or r.provider_user_id=(select auth.uid()))
  ));

create policy "Participants can send messages while request is active"
  on public.service_request_messages for insert to authenticated
  with check (
    sender_user_id=(select auth.uid())
    and exists (
      select 1 from public.service_requests r
      where r.id=service_request_messages.request_id
        and (r.customer_user_id=(select auth.uid()) or r.provider_user_id=(select auth.uid()))
        and r.status in ('new','accepted')
    )
  );

create or replace function public.worldserva_create_service_request(p_listing_id uuid,p_message text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_provider uuid;
  v_request_id uuid;
begin
  if v_uid is null then raise exception 'Sign in to request a service'; end if;
  if p_message is null or length(btrim(p_message)) < 10 or length(p_message) > 3000 then
    raise exception 'Please provide a request message between 10 and 3000 characters';
  end if;
  select s.provider_user_id into v_provider
    from public.service_listings s
    join public.provider_profiles p on p.user_id=s.provider_user_id
   where s.id=p_listing_id and s.status='published' and p.status='approved';
  if v_provider is null then raise exception 'This service is not currently available'; end if;
  if v_provider=v_uid then raise exception 'You cannot request your own service'; end if;
  insert into public.service_requests(listing_id,customer_user_id,provider_user_id,request_message)
  values(p_listing_id,v_uid,v_provider,btrim(p_message))
  returning id into v_request_id;
  insert into public.audit_events(actor_user_id,action,target_type,target_id)
  values(v_uid,'worldserva.service_request.created','service_request',v_request_id::text);
  return v_request_id;
end;
$$;

create or replace function public.worldserva_update_service_request(p_request_id uuid,p_decision text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_request public.service_requests%rowtype;
  v_status text;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select * into v_request from public.service_requests where id=p_request_id for update;
  if not found then raise exception 'Service request not found'; end if;

  if v_uid=v_request.provider_user_id then
    if p_decision='accept' and v_request.status='new' then v_status='accepted';
    elsif p_decision='decline' and v_request.status='new' then v_status='declined';
    elsif p_decision='complete' and v_request.status='accepted' then v_status='completed';
    else raise exception 'This provider action is not allowed for the current request status'; end if;
  elsif v_uid=v_request.customer_user_id then
    if p_decision='cancel' and v_request.status in ('new','accepted') then v_status='cancelled';
    else raise exception 'This customer action is not allowed for the current request status'; end if;
  else
    raise exception 'Only the customer or assigned provider can update this request';
  end if;

  update public.service_requests set status=v_status,updated_at=pg_catalog.now() where id=p_request_id;
  insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
  values(v_uid,'worldserva.service_request.'||v_status,'service_request',p_request_id::text,
         pg_catalog.jsonb_build_object('previousStatus',v_request.status,'newStatus',v_status));
  return v_status;
end;
$$;

revoke all on function public.worldserva_create_service_request(uuid,text) from public, anon;
revoke all on function public.worldserva_update_service_request(uuid,text) from public, anon;
grant execute on function public.worldserva_create_service_request(uuid,text) to authenticated;
grant execute on function public.worldserva_update_service_request(uuid,text) to authenticated;

comment on table public.service_requests is
  'Customer-to-provider service enquiries and agreed service workflow; no payment or fulfilment guarantee.';
comment on table public.service_request_messages is
  'Private messages visible only to the customer and assigned provider for the related request.';
