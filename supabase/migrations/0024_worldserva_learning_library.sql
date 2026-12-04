-- WORLDSERVA public learning resource library with private member bookmarks.
create table if not exists public.learning_resources (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(btrim(title)) between 3 and 160),
 description text not null check(length(btrim(description)) between 10 and 1200),
 topic text not null check(length(btrim(topic)) between 2 and 80),
 resource_url text not null check(resource_url ~ '^https://'),
 created_at timestamptz not null default now()
);
create index if not exists learning_resources_created_idx on public.learning_resources(created_at desc);
create index if not exists learning_resources_topic_idx on public.learning_resources(topic);
create table if not exists public.learning_bookmarks (
 user_id uuid not null references auth.users(id) on delete cascade,
 resource_id uuid not null references public.learning_resources(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,resource_id)
);
alter table public.learning_resources enable row level security;
alter table public.learning_bookmarks enable row level security;
revoke all on public.learning_resources,public.learning_bookmarks from public,anon,authenticated;
grant select on public.learning_resources to anon,authenticated;
grant insert(author_id,title,description,topic,resource_url) on public.learning_resources to authenticated;
grant delete on public.learning_resources to authenticated;
grant select,insert,delete on public.learning_bookmarks to authenticated;
drop policy if exists "Public can read learning resources" on public.learning_resources;
create policy "Public can read learning resources" on public.learning_resources for select to anon,authenticated using(true);
drop policy if exists "Members submit learning resources" on public.learning_resources;
create policy "Members submit learning resources" on public.learning_resources for insert to authenticated with check(author_id=(select auth.uid()));
drop policy if exists "Authors delete own learning resources" on public.learning_resources;
create policy "Authors delete own learning resources" on public.learning_resources for delete to authenticated using(author_id=(select auth.uid()));
drop policy if exists "Members read own learning bookmarks" on public.learning_bookmarks;
create policy "Members read own learning bookmarks" on public.learning_bookmarks for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists "Members save own learning bookmarks" on public.learning_bookmarks;
create policy "Members save own learning bookmarks" on public.learning_bookmarks for insert to authenticated with check(user_id=(select auth.uid()));
drop policy if exists "Members remove own learning bookmarks" on public.learning_bookmarks;
create policy "Members remove own learning bookmarks" on public.learning_bookmarks for delete to authenticated using(user_id=(select auth.uid()));
