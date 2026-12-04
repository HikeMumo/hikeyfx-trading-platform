-- WORLDSERVA jobs board: employer-owned job drafts, moderated publishing and private applications.
create table if not exists public.job_posts(
 id uuid primary key default gen_random_uuid(),
 employer_id uuid not null references auth.users(id) on delete cascade,
 company_name text not null check(length(btrim(company_name)) between 2 and 120),
 title text not null check(length(btrim(title)) between 4 and 140),
 description text not null check(length(btrim(description)) between 30 and 6000),
 location_text text not null default 'Remote' check(length(location_text)<=160),
 work_mode text not null default 'remote' check(work_mode in ('remote','hybrid','onsite')),
 employment_type text not null default 'full_time' check(employment_type in ('full_time','part_time','contract','temporary','internship')),
 application_url text check(application_url is null or application_url ~ '^https://'),
 deadline date,
 status text not null default 'draft' check(status in ('draft','submitted','published','rejected','closed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists job_posts_public_idx on public.job_posts(status,created_at desc);
create index if not exists job_posts_employer_idx on public.job_posts(employer_id,created_at desc);
create table if not exists public.job_applications(
 id uuid primary key default gen_random_uuid(),
 job_id uuid not null references public.job_posts(id) on delete cascade,
 applicant_id uuid not null references auth.users(id) on delete cascade,
 cover_message text not null check(length(btrim(cover_message)) between 20 and 3000),
 cv_url text check(cv_url is null or cv_url ~ '^https://'),
 status text not null default 'received' check(status in ('received','reviewing','shortlisted','declined')),
 created_at timestamptz not null default now(),
 unique(job_id,applicant_id)
);
create index if not exists job_applications_job_idx on public.job_applications(job_id,created_at desc);
alter table public.job_posts enable row level security;
alter table public.job_applications enable row level security;
revoke all on public.job_posts,public.job_applications from public,anon,authenticated;
grant select(id,company_name,title,description,location_text,work_mode,employment_type,application_url,deadline,status,created_at,updated_at) on public.job_posts to anon,authenticated;
grant select(employer_id) on public.job_posts to authenticated;
grant insert(employer_id,company_name,title,description,location_text,work_mode,employment_type,application_url,deadline) on public.job_posts to authenticated;
grant update(company_name,title,description,location_text,work_mode,employment_type,application_url,deadline,updated_at) on public.job_posts to authenticated;
grant select on public.job_applications to authenticated;
drop policy if exists "Public read published jobs" on public.job_posts;
create policy "Public read published jobs" on public.job_posts for select to anon,authenticated using(status='published' or employer_id=(select auth.uid()));
drop policy if exists "Employers create own job drafts" on public.job_posts;
create policy "Employers create own job drafts" on public.job_posts for insert to authenticated with check(employer_id=(select auth.uid()) and status='draft');
drop policy if exists "Employers edit own jobs" on public.job_posts;
create policy "Employers edit own jobs" on public.job_posts for update to authenticated using(employer_id=(select auth.uid()) and status in ('draft','rejected')) with check(employer_id=(select auth.uid()) and status in ('draft','rejected'));
drop policy if exists "Applicants and employers read related applications" on public.job_applications;
create policy "Applicants and employers read related applications" on public.job_applications for select to authenticated using(applicant_id=(select auth.uid()) or exists(select 1 from public.job_posts j where j.id=job_id and j.employer_id=(select auth.uid())));
create or replace function public.worldserva_submit_job(p_job_id uuid)
returns text language plpgsql security definer set search_path=''
as $$
declare v_status text;
begin
 if auth.uid() is null then raise exception 'Sign in to submit a job'; end if;
 update public.job_posts set status='submitted',updated_at=pg_catalog.now()
 where id=p_job_id and employer_id=auth.uid() and status in ('draft','rejected')
 returning status into v_status;
 if v_status is null then raise exception 'Job draft not found or cannot be submitted'; end if;
 return v_status;
end $$;
revoke all on function public.worldserva_submit_job(uuid) from public,anon;
grant execute on function public.worldserva_submit_job(uuid) to authenticated;
create or replace function public.worldserva_apply_job(p_job_id uuid,p_cover_message text,p_cv_url text default null)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_id uuid;
begin
 if v_uid is null then raise exception 'Sign in to apply'; end if;
 if p_cover_message is null or length(btrim(p_cover_message))<20 or length(p_cover_message)>3000 then raise exception 'Application message must be 20 to 3000 characters'; end if;
 if p_cv_url is not null and p_cv_url !~ '^https://' then raise exception 'CV link must use HTTPS'; end if;
 if not exists(select 1 from public.job_posts where id=p_job_id and status='published' and employer_id<>v_uid and (deadline is null or deadline>=current_date)) then raise exception 'This job is not accepting applications'; end if;
 insert into public.job_applications(job_id,applicant_id,cover_message,cv_url) values(p_job_id,v_uid,btrim(p_cover_message),p_cv_url)
 on conflict(job_id,applicant_id) do nothing returning id into v_id;
 if v_id is null then raise exception 'You have already applied for this job'; end if;
 return v_id;
end $$;
revoke all on function public.worldserva_apply_job(uuid,text,text) from public,anon;
grant execute on function public.worldserva_apply_job(uuid,text,text) to authenticated;
create or replace function public.worldserva_admin_job_queue()
returns table(id uuid,company_name text,title text,description text,location_text text,work_mode text,employment_type text,created_at timestamptz)
language plpgsql security definer set search_path=''
as $$
begin
 if not exists(select 1 from public.admin_memberships a where a.user_id=auth.uid() and a.is_active=true and a.role in ('owner','operations')) then raise exception 'Operations access required'; end if;
 return query select j.id,j.company_name,j.title,j.description,j.location_text,j.work_mode,j.employment_type,j.created_at from public.job_posts j where j.status='submitted' order by j.created_at limit 200;
end $$;
revoke all on function public.worldserva_admin_job_queue() from public,anon;
grant execute on function public.worldserva_admin_job_queue() to authenticated;
create or replace function public.worldserva_admin_review_job(p_job_id uuid,p_decision text)
returns text language plpgsql security definer set search_path=''
as $$
declare v_status text;
begin
 if not exists(select 1 from public.admin_memberships a where a.user_id=auth.uid() and a.is_active=true and a.role in ('owner','operations')) then raise exception 'Operations access required'; end if;
 if p_decision not in ('approve','reject') then raise exception 'Invalid moderation decision'; end if;
 update public.job_posts set status=case when p_decision='approve' then 'published' else 'rejected' end,updated_at=pg_catalog.now()
 where id=p_job_id and status='submitted' returning status into v_status;
 if v_status is null then raise exception 'Submitted job not found'; end if;
 return v_status;
end $$;
revoke all on function public.worldserva_admin_review_job(uuid,text) from public,anon;
grant execute on function public.worldserva_admin_review_job(uuid,text) to authenticated;
