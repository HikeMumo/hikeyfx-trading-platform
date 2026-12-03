-- WORLDSERVA marketplace foundation.
-- Provider applications and service listings start private. Publishing/moderation
-- status is controlled by trusted server-side operations, never by browser writes.
-- No payments, escrow, booking fulfilment or regulated service execution is enabled.

create table public.service_categories (
  id integer generated always as identity primary key,
  slug text not null unique,
  name text not null,
  description text not null,
  group_key text not null check (group_key in ('everyday','business','money','knowledge','life','technology')),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.service_categories (slug,name,description,group_key,sort_order) values
('shopping-marketplaces','Shopping & marketplaces','Products, sellers and online marketplaces.','everyday',10),
('social-communities','Social & communities','People, groups and shared interests.','everyday',20),
('education-learning','Education & learning','Courses, tutoring, learning resources and skills.','knowledge',30),
('messaging-communication','Messaging & communication','Communication tools and connected conversations.','everyday',40),
('banking-payments','Banking & payments','Payment experiences through authorised providers.','money',50),
('currency-exchange','Currency & exchange','Currency information and compliant exchange services.','money',60),
('investing-markets','Investing & markets','Market information and regulated partner services.','money',70),
('marketing-advertising','Marketing & advertising','Campaigns, promotion and audience growth tools.','business',80),
('jobs-careers','Jobs & careers','Employment, recruitment and career development.','business',90),
('professional-services','Professional services','Experts, consultants and independent professionals.','business',100),
('home-property','Home & property','Property discovery, home services and maintenance.','life',110),
('health-wellbeing','Health & wellbeing','Health information and authorised care providers.','life',120),
('travel-accommodation','Travel & accommodation','Travel planning, stays and destination services.','life',130),
('transport-logistics','Transport & logistics','Mobility, delivery, freight and logistics services.','life',140),
('ai-digital-technology','AI & digital technology','Digital tools, automation and technology solutions.','technology',150),
('entertainment-media','Entertainment & media','Media, creative content and entertainment experiences.','everyday',160),
('legal-business-support','Legal & business support','Legal information, accounting and business assistance.','business',170),
('public-civic-services','Public & civic services','Public information and verified civic service links.','business',180),
('food-agriculture','Food & agriculture','Food systems, farming and agricultural marketplaces.','business',190),
('events-experiences','Events & experiences','Events, activities, bookings and local experiences.','life',200),
('industry-procurement','Industry & procurement','Industrial suppliers, sourcing and procurement.','business',210),
('research-innovation','Research & innovation','Research discovery, collaboration and innovation.','knowledge',220),
('personal-lifestyle','Personal & lifestyle','Personal services, hobbies and lifestyle needs.','life',230),
('giving-social-impact','Giving & social impact','Community projects, volunteering and charitable causes.','life',240);

create table public.provider_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  public_name text not null check (length(btrim(public_name)) between 2 and 100),
  legal_business_name text,
  bio text not null default '' check (length(bio) <= 2000),
  country_code char(2) not null,
  city text not null,
  website_url text,
  status text not null default 'draft' check (status in ('draft','submitted','approved','rejected','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.service_listings (
  id uuid primary key default gen_random_uuid(),
  provider_user_id uuid not null references public.provider_profiles(user_id) on delete cascade,
  category_id integer not null references public.service_categories(id) on delete restrict,
  title text not null check (length(btrim(title)) between 4 and 120),
  description text not null check (length(btrim(description)) between 20 and 5000),
  service_region text not null default 'Online',
  country_code char(2) not null,
  city text,
  price_model text not null default 'quote' check (price_model in ('free','fixed','hourly','quote')),
  price_amount numeric(14,2) check (price_amount is null or price_amount >= 0),
  currency char(3),
  status text not null default 'draft' check (status in ('draft','submitted','published','paused','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listing_price_currency_pair check (
    (price_model in ('fixed','hourly') and price_amount is not null and currency is not null)
    or (price_model in ('free','quote') and price_amount is null)
  )
);

create index service_listings_public_idx on public.service_listings(category_id,country_code,city,created_at desc) where status='published';
create index service_listings_provider_idx on public.service_listings(provider_user_id,created_at desc);
create index provider_profiles_public_idx on public.provider_profiles(country_code,city) where status='approved';

alter table public.service_categories enable row level security;
alter table public.provider_profiles enable row level security;
alter table public.service_listings enable row level security;

revoke all on public.service_categories, public.provider_profiles, public.service_listings from public, anon, authenticated;
grant select on public.service_categories to anon, authenticated;
grant select on public.provider_profiles to anon, authenticated;
grant insert (user_id,public_name,legal_business_name,bio,country_code,city,website_url) on public.provider_profiles to authenticated;
grant update (public_name,legal_business_name,bio,country_code,city,website_url,updated_at) on public.provider_profiles to authenticated;
grant select on public.service_listings to anon, authenticated;
grant insert (provider_user_id,category_id,title,description,service_region,country_code,city,price_model,price_amount,currency) on public.service_listings to authenticated;
grant update (category_id,title,description,service_region,country_code,city,price_model,price_amount,currency,updated_at) on public.service_listings to authenticated;

create policy "Anyone can view active WORLDSERVA categories"
  on public.service_categories for select to anon, authenticated using (is_active=true);

create policy "Providers can view their own profile and the public can view approved profiles"
  on public.provider_profiles for select to anon, authenticated
  using (status='approved' or user_id=(select auth.uid()));

create policy "Users can create only their own provider profile"
  on public.provider_profiles for insert to authenticated
  with check (user_id=(select auth.uid()) and status='draft');

create policy "Users can edit only their own provider profile"
  on public.provider_profiles for update to authenticated
  using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()));

create policy "Public can view published services from approved providers"
  on public.service_listings for select to anon, authenticated
  using (
    (status='published' and exists (
      select 1 from public.provider_profiles p
      where p.user_id=service_listings.provider_user_id and p.status='approved'
    ))
    or provider_user_id=(select auth.uid())
  );

create policy "Providers can create their own draft listings"
  on public.service_listings for insert to authenticated
  with check (
    provider_user_id=(select auth.uid())
    and status='draft'
    and exists (select 1 from public.provider_profiles p where p.user_id=(select auth.uid()))
  );

create policy "Providers can edit only their own listings"
  on public.service_listings for update to authenticated
  using (provider_user_id=(select auth.uid()))
  with check (provider_user_id=(select auth.uid()));

create or replace function public.worldserva_submit_provider_profile()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  update public.provider_profiles
     set status='submitted', updated_at=now()
   where user_id=v_uid and status in ('draft','rejected')
   returning status into v_status;
  if v_status is null then raise exception 'Provider profile is missing or cannot be submitted'; end if;
  return v_status;
end;
$$;

create or replace function public.worldserva_submit_service_listing(p_listing_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists (
    select 1 from public.provider_profiles p
    where p.user_id=v_uid and p.status='approved'
  ) then raise exception 'An approved provider profile is required before publishing a service'; end if;
  update public.service_listings
     set status='submitted', updated_at=now()
   where id=p_listing_id and provider_user_id=v_uid and status in ('draft','rejected')
   returning status into v_status;
  if v_status is null then raise exception 'Service listing is missing or cannot be submitted'; end if;
  return v_status;
end;
$$;

revoke all on function public.worldserva_submit_provider_profile() from public, anon;
revoke all on function public.worldserva_submit_service_listing(uuid) from public, anon;
grant execute on function public.worldserva_submit_provider_profile() to authenticated;
grant execute on function public.worldserva_submit_service_listing(uuid) to authenticated;

comment on table public.provider_profiles is
  'WORLDSERVA provider applications. Status changes are controlled by trusted moderation operations.';
comment on table public.service_listings is
  'WORLDSERVA provider service catalogue. Public visibility requires an approved provider and published listing.';
