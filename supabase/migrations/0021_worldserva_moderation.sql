-- WORLDSERVA moderation controls.
-- Reuses the existing owner-managed admin_memberships table. Admins are granted
-- manually by the project owner in trusted SQL; browser users cannot self-promote.

create or replace function public.worldserva_moderation_queue()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.admin_memberships m
    where m.user_id=v_uid and m.is_active=true and m.role in ('owner','operations')
  ) then
    raise exception 'WORLDSERVA moderation access required';
  end if;

  select jsonb_build_object(
    'providerApplications', coalesce((
      select jsonb_agg(jsonb_build_object(
        'userId',p.user_id,'publicName',p.public_name,'legalBusinessName',p.legal_business_name,
        'bio',p.bio,'countryCode',p.country_code,'city',p.city,'websiteUrl',p.website_url,
        'status',p.status,'createdAt',p.created_at
      ) order by p.created_at asc)
      from public.provider_profiles p where p.status='submitted'
    ),'[]'::jsonb),
    'serviceSubmissions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',s.id,'providerUserId',s.provider_user_id,'providerName',p.public_name,
        'category',c.name,'title',s.title,'description',s.description,
        'serviceRegion',s.service_region,'countryCode',s.country_code,'city',s.city,
        'priceModel',s.price_model,'priceAmount',s.price_amount,'currency',s.currency,
        'status',s.status,'createdAt',s.created_at
      ) order by s.created_at asc)
      from public.service_listings s
      join public.provider_profiles p on p.user_id=s.provider_user_id
      join public.service_categories c on c.id=s.category_id
      where s.status='submitted'
    ),'[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.worldserva_review_provider(p_user_id uuid,p_decision text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_new_status text;
begin
  if v_uid is null or not exists (
    select 1 from public.admin_memberships m
    where m.user_id=v_uid and m.is_active=true and m.role in ('owner','operations')
  ) then raise exception 'WORLDSERVA moderation access required'; end if;
  if p_decision not in ('approve','reject') then raise exception 'Invalid moderation decision'; end if;
  update public.provider_profiles
     set status=case when p_decision='approve' then 'approved' else 'rejected' end,
         updated_at=pg_catalog.now()
   where user_id=p_user_id and status='submitted'
   returning status into v_new_status;
  if v_new_status is null then raise exception 'Provider application not found or already reviewed'; end if;
  insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
  values(v_uid,'worldserva.provider.'||p_decision,'provider_profile',p_user_id::text,
         pg_catalog.jsonb_build_object('newStatus',v_new_status));
  return v_new_status;
end;
$$;

create or replace function public.worldserva_review_listing(p_listing_id uuid,p_decision text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_new_status text;
begin
  if v_uid is null or not exists (
    select 1 from public.admin_memberships m
    where m.user_id=v_uid and m.is_active=true and m.role in ('owner','operations')
  ) then raise exception 'WORLDSERVA moderation access required'; end if;
  if p_decision not in ('approve','reject') then raise exception 'Invalid moderation decision'; end if;
  if p_decision='approve' and not exists (
    select 1 from public.service_listings s
    join public.provider_profiles p on p.user_id=s.provider_user_id
    where s.id=p_listing_id and p.status='approved'
  ) then raise exception 'Provider must be approved before a service can be published'; end if;
  update public.service_listings
     set status=case when p_decision='approve' then 'published' else 'rejected' end,
         updated_at=pg_catalog.now()
   where id=p_listing_id and status='submitted'
   returning status into v_new_status;
  if v_new_status is null then raise exception 'Service submission not found or already reviewed'; end if;
  insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
  values(v_uid,'worldserva.listing.'||p_decision,'service_listing',p_listing_id::text,
         pg_catalog.jsonb_build_object('newStatus',v_new_status));
  return v_new_status;
end;
$$;

revoke all on function public.worldserva_moderation_queue() from public, anon;
revoke all on function public.worldserva_review_provider(uuid,text) from public, anon;
revoke all on function public.worldserva_review_listing(uuid,text) from public, anon;
grant execute on function public.worldserva_moderation_queue() to authenticated;
grant execute on function public.worldserva_review_provider(uuid,text) to authenticated;
grant execute on function public.worldserva_review_listing(uuid,text) to authenticated;

comment on function public.worldserva_moderation_queue() is
  'Returns pending WORLDSERVA provider and service submissions to active owner/operations admins.';
