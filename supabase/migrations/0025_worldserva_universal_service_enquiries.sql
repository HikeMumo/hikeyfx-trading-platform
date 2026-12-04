-- WORLDSERVA universal category enquiries. Every category can accept a request even
-- before providers are available. This does not promise fulfilment or enable regulated actions.
insert into public.service_categories(slug,name,description,group_key,sort_order) values
('writing-editing-publishing','Writing, editing & publishing','Copywriting, proofreading, editing, blogs, ebooks and digital publishing.','business',250),
('translation-localization','Translation & localization','Language translation, localization, transcription and subtitling.','knowledge',260),
('websites-app-development','Websites & app development','Website builds, mobile apps, APIs, integrations and maintenance.','technology',270),
('cloud-devops-it-support','Cloud, DevOps & IT support','Cloud setup, deployments, technical support and remote troubleshooting.','technology',280),
('cybersecurity-privacy','Cybersecurity & privacy','Security assessments, privacy support, secure configuration and incident guidance.','technology',290),
('data-analytics-visualization','Data, analytics & visualization','Data cleaning, dashboards, reporting, statistics and analytics.','technology',300),
('graphic-brand-ui-design','Graphic, brand & UI design','Logos, branding, interfaces, illustrations and digital design.','technology',310),
('video-audio-animation','Video, audio & animation production','Remote editing, animation, podcasts, voice work and media production.','technology',320),
('virtual-assistance-remote-operations','Virtual assistance & remote operations','Online administration, scheduling, document handling and operations support.','business',330),
('customer-service-support','Customer service & support','Remote help desks, customer care, live chat and support operations.','business',340),
('online-tutoring-exam-preparation','Online tutoring & exam preparation','Remote lessons, coaching, exam prep and study support.','knowledge',350),
('courses-training-certifications','Courses, training & certifications','Online learning programs, professional training and skills development.','knowledge',360),
('remote-recruitment-hr','Remote recruitment & HR','Hiring support, CV services, interviews, HR administration and onboarding.','business',370),
('accounting-bookkeeping','Accounting & bookkeeping','Remote bookkeeping, financial records, payroll assistance and reporting.','business',380),
('digital-legal-compliance','Digital legal & compliance support','Online legal information, document preparation and compliance assistance from qualified professionals.','business',390),
('remote-consulting-strategy','Remote consulting & strategy','Business, technology, management, marketing and specialist consulting.','business',400),
('research-academic-services','Research & academic services','Research assistance, literature searches, data collection and scholarly editing.','knowledge',410),
('ai-tools-agents-automation','AI tools, agents & automation','AI workflows, chatbot creation, automation and AI integration services.','technology',420),
('digital-finance-education','Digital finance & financial education','Financial literacy, budgeting guidance and digital finance support, subject to applicable rules.','money',430),
('digital-products-downloads','Digital products & downloads','Templates, software, ebooks, assets and other downloadable products.','everyday',440),
('ecommerce-online-store-services','E-commerce & online store services','Store setup, product catalog management, online selling and marketplace support.','business',450),
('remote-wellness-coaching','Remote wellness & coaching','Online wellness coaching, fitness instruction and non-emergency support.','life',460),
('online-travel-planning','Online travel planning','Virtual itinerary planning, booking assistance and travel information.','life',470),
('remote-property-housing-assistance','Remote property & housing assistance','Virtual property consultations, listings support and document coordination.','life',480),
('online-events-communities','Online events & communities','Virtual events, webinars, memberships, moderation and community management.','life',490),
('gaming-interactive-digital-services','Gaming & interactive digital services','Game development, coaching, streaming support and digital experiences.','everyday',500),
('sales-lead-generation-outreach','Sales, lead generation & outreach','Remote sales support, prospect research and business outreach.','business',510),
('presentation-document-services','Presentation & document services','Slides, reports, forms, formatting, transcription and document design.','business',520),
('language-learning-conversation-practice','Language learning & conversation practice','Online language instruction, practice sessions and learning support.','knowledge',530)
on conflict(slug) do update set name=excluded.name,description=excluded.description,group_key=excluded.group_key,is_active=true;

create table if not exists public.service_enquiries (
 id uuid primary key default gen_random_uuid(),
 category_id integer not null references public.service_categories(id) on delete restrict,
 customer_user_id uuid not null references auth.users(id) on delete cascade,
 request_message text not null check(length(btrim(request_message)) between 10 and 3000),
 location_text text not null default '' check(length(location_text)<=160),
 status text not null default 'new' check(status in ('new','reviewing','referred','closed')),
 operations_note text not null default '' check(length(operations_note)<=1500),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists service_enquiries_customer_idx on public.service_enquiries(customer_user_id,created_at desc);
create index if not exists service_enquiries_queue_idx on public.service_enquiries(status,created_at desc);
alter table public.service_enquiries enable row level security;
revoke all on public.service_enquiries from public,anon,authenticated;
grant select(id,category_id,customer_user_id,request_message,location_text,status,created_at,updated_at) on public.service_enquiries to authenticated;
create policy "Customers read own service enquiries" on public.service_enquiries
 for select to authenticated using(customer_user_id=(select auth.uid()));

create or replace function public.worldserva_create_category_enquiry(p_category_slug text,p_message text,p_location text default '')
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_category integer; v_id uuid;
begin
 if v_uid is null then raise exception 'Sign in to send a service request'; end if;
 if p_message is null or length(btrim(p_message))<10 or length(p_message)>3000 then
   raise exception 'Describe what you need in 10 to 3000 characters';
 end if;
 if p_location is not null and length(p_location)>160 then raise exception 'Location is too long'; end if;
 select id into v_category from public.service_categories where slug=p_category_slug and is_active=true;
 if v_category is null then raise exception 'This service category is unavailable'; end if;
 insert into public.service_enquiries(category_id,customer_user_id,request_message,location_text)
 values(v_category,v_uid,btrim(p_message),coalesce(btrim(p_location),'')) returning id into v_id;
 return v_id;
end $$;
revoke all on function public.worldserva_create_category_enquiry(text,text,text) from public,anon;
grant execute on function public.worldserva_create_category_enquiry(text,text,text) to authenticated;

create or replace function public.worldserva_admin_enquiry_queue()
returns table(id uuid,category_name text,customer_user_id uuid,request_message text,location_text text,status text,operations_note text,created_at timestamptz)
language plpgsql security definer set search_path=''
as $$
begin
 if not exists(select 1 from public.admin_memberships a where a.user_id=auth.uid() and a.is_active=true and a.role in ('owner','operations')) then
   raise exception 'Operations access required';
 end if;
 return query select e.id,c.name,e.customer_user_id,e.request_message,e.location_text,e.status,e.operations_note,e.created_at
 from public.service_enquiries e join public.service_categories c on c.id=e.category_id
 order by e.created_at desc limit 250;
end $$;
revoke all on function public.worldserva_admin_enquiry_queue() from public,anon;
grant execute on function public.worldserva_admin_enquiry_queue() to authenticated;

create or replace function public.worldserva_admin_update_enquiry(p_enquiry_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=''
as $$
begin
 if not exists(select 1 from public.admin_memberships a where a.user_id=auth.uid() and a.is_active=true and a.role in ('owner','operations')) then
   raise exception 'Operations access required';
 end if;
 if p_status not in ('new','reviewing','referred','closed') then raise exception 'Invalid enquiry status'; end if;
 if p_note is not null and length(p_note)>1500 then raise exception 'Operations note is too long'; end if;
 update public.service_enquiries set status=p_status,operations_note=coalesce(p_note,''),updated_at=pg_catalog.now()
 where id=p_enquiry_id;
 if not found then raise exception 'Enquiry not found'; end if;
end $$;
revoke all on function public.worldserva_admin_update_enquiry(uuid,text,text) from public,anon;
grant execute on function public.worldserva_admin_update_enquiry(uuid,text,text) to authenticated;
