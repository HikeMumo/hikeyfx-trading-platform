-- WORLDSERVA product marketplace: moderated seller catalogue and private buyer enquiries.
create table if not exists public.marketplace_products(
 id uuid primary key default gen_random_uuid(),seller_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(btrim(title)) between 3 and 140),description text not null check(length(btrim(description)) between 20 and 5000),
 category_id integer not null references public.service_categories(id) on delete restrict,
 product_type text not null default 'physical' check(product_type in ('physical','digital')),
 condition text not null default 'new' check(condition in ('new','used','not_applicable')),
 price_amount numeric(14,2) not null check(price_amount>=0),currency char(3) not null,
 location_text text not null default 'Online' check(length(location_text)<=160),
 delivery_notes text not null default '' check(length(delivery_notes)<=1000),
 image_url text check(image_url is null or image_url ~ '^https://'),
 status text not null default 'draft' check(status in ('draft','submitted','published','rejected','removed')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index if not exists marketplace_products_public_idx on public.marketplace_products(status,created_at desc);
create index if not exists marketplace_products_category_idx on public.marketplace_products(category_id,status);
create table if not exists public.product_enquiries(
 id uuid primary key default gen_random_uuid(),product_id uuid not null references public.marketplace_products(id) on delete cascade,
 buyer_id uuid not null references auth.users(id) on delete cascade,message text not null check(length(btrim(message)) between 10 and 2000),
 status text not null default 'new' check(status in ('new','replied','closed')),created_at timestamptz not null default now(),
 unique(product_id,buyer_id)
);
create index if not exists product_enquiries_seller_idx on public.product_enquiries(product_id,created_at desc);
alter table public.marketplace_products enable row level security; alter table public.product_enquiries enable row level security;
revoke all on public.marketplace_products,public.product_enquiries from public,anon,authenticated;
grant select(id,title,description,category_id,product_type,condition,price_amount,currency,location_text,delivery_notes,image_url,status,created_at,updated_at) on public.marketplace_products to anon,authenticated;
grant select(seller_id) on public.marketplace_products to authenticated;
grant insert(seller_id,title,description,category_id,product_type,condition,price_amount,currency,location_text,delivery_notes,image_url) on public.marketplace_products to authenticated;
grant select on public.product_enquiries to authenticated;
drop policy if exists "Public read published products and sellers read own" on public.marketplace_products;
create policy "Public read published products and sellers read own" on public.marketplace_products for select to anon,authenticated using(status='published' or seller_id=(select auth.uid()));
drop policy if exists "Sellers create own product drafts" on public.marketplace_products;
create policy "Sellers create own product drafts" on public.marketplace_products for insert to authenticated with check(seller_id=(select auth.uid()) and status='draft');
drop policy if exists "Buyers and sellers read product enquiries" on public.product_enquiries;
create policy "Buyers and sellers read product enquiries" on public.product_enquiries for select to authenticated using(buyer_id=(select auth.uid()) or exists(select 1 from public.marketplace_products p where p.id=product_id and p.seller_id=(select auth.uid())));
create or replace function public.worldserva_submit_product(p_product_id uuid)
returns text language plpgsql security definer set search_path=''
as $$ declare v_status text; begin if auth.uid() is null then raise exception 'Sign in to submit a product'; end if;
update public.marketplace_products set status='submitted',updated_at=pg_catalog.now() where id=p_product_id and seller_id=auth.uid() and status in ('draft','rejected') returning status into v_status;
if v_status is null then raise exception 'Product draft not found or cannot be submitted'; end if; return v_status; end $$;
revoke all on function public.worldserva_submit_product(uuid) from public,anon; grant execute on function public.worldserva_submit_product(uuid) to authenticated;
create or replace function public.worldserva_enquire_product(p_product_id uuid,p_message text)
returns uuid language plpgsql security definer set search_path=''
as $$ declare v_uid uuid:=auth.uid();v_seller uuid;v_id uuid;begin if v_uid is null then raise exception 'Sign in to contact the seller';end if;
if p_message is null or length(btrim(p_message))<10 or length(p_message)>2000 then raise exception 'Message must be 10 to 2000 characters';end if;
select seller_id into v_seller from public.marketplace_products where id=p_product_id and status='published';
if v_seller is null then raise exception 'Product is not available';end if;if v_seller=v_uid then raise exception 'You cannot enquire about your own product';end if;
insert into public.product_enquiries(product_id,buyer_id,message) values(p_product_id,v_uid,btrim(p_message)) on conflict(product_id,buyer_id) do nothing returning id into v_id;
if v_id is null then raise exception 'You have already contacted this seller about this product';end if;return v_id;end $$;
revoke all on function public.worldserva_enquire_product(uuid,text) from public,anon;grant execute on function public.worldserva_enquire_product(uuid,text) to authenticated;
create or replace function public.worldserva_admin_product_queue()
returns table(id uuid,title text,description text,product_type text,condition text,price_amount numeric,currency char(3),location_text text,created_at timestamptz)
language plpgsql security definer set search_path='' as $$ begin
if not exists(select 1 from public.admin_memberships a where a.user_id=auth.uid() and a.is_active=true and a.role in ('owner','operations')) then raise exception 'Operations access required';end if;
return query select p.id,p.title,p.description,p.product_type,p.condition,p.price_amount,p.currency,p.location_text,p.created_at from public.marketplace_products p where p.status='submitted' order by p.created_at limit 200;end $$;
revoke all on function public.worldserva_admin_product_queue() from public,anon;grant execute on function public.worldserva_admin_product_queue() to authenticated;
create or replace function public.worldserva_admin_review_product(p_product_id uuid,p_decision text)
returns text language plpgsql security definer set search_path='' as $$ declare v_status text;begin
if not exists(select 1 from public.admin_memberships a where a.user_id=auth.uid() and a.is_active=true and a.role in ('owner','operations')) then raise exception 'Operations access required';end if;
if p_decision not in ('approve','reject') then raise exception 'Invalid moderation decision';end if;
update public.marketplace_products set status=case when p_decision='approve' then 'published' else 'rejected' end,updated_at=pg_catalog.now() where id=p_product_id and status='submitted' returning status into v_status;
if v_status is null then raise exception 'Submitted product not found';end if;return v_status;end $$;
revoke all on function public.worldserva_admin_review_product(uuid,text) from public,anon;grant execute on function public.worldserva_admin_review_product(uuid,text) to authenticated;
