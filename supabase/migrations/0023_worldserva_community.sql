-- WORLDSERVA community: public member posts, comments and likes.
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 3000),
  visibility text not null default 'public' check (visibility in ('public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists community_posts_created_idx on public.community_posts(created_at desc);
create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 1500),
  created_at timestamptz not null default now()
);
create index if not exists community_comments_post_idx on public.community_comments(post_id,created_at);
create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_likes enable row level security;
revoke all on public.community_posts,public.community_comments,public.community_likes from public,anon,authenticated;
grant select on public.community_posts,public.community_comments,public.community_likes to anon,authenticated;
grant insert(author_id,body,visibility) on public.community_posts to authenticated;
-- Frontend posts include optional media metadata; table-level INSERT is needed for these columns.
grant insert on public.community_posts to authenticated;
grant update(body,updated_at) on public.community_posts to authenticated;
grant delete on public.community_posts to authenticated;
grant insert(post_id,author_id,body) on public.community_comments to authenticated;
grant delete on public.community_comments to authenticated;
grant insert(post_id,user_id) on public.community_likes to authenticated;
grant delete on public.community_likes to authenticated;
drop policy if exists "Public can read community posts" on public.community_posts;
create policy "Public can read community posts" on public.community_posts for select to anon,authenticated using (visibility='public');
drop policy if exists "Members create own community posts" on public.community_posts;
create policy "Members create own community posts" on public.community_posts for insert to authenticated with check (author_id=(select auth.uid()) and visibility='public');
drop policy if exists "Authors edit own community posts" on public.community_posts;
create policy "Authors edit own community posts" on public.community_posts for update to authenticated using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()));
drop policy if exists "Authors delete own community posts" on public.community_posts;
create policy "Authors delete own community posts" on public.community_posts for delete to authenticated using (author_id=(select auth.uid()));
drop policy if exists "Public can read community comments" on public.community_comments;
create policy "Public can read community comments" on public.community_comments for select to anon,authenticated using (true);
drop policy if exists "Members create own community comments" on public.community_comments;
create policy "Members create own community comments" on public.community_comments for insert to authenticated with check (author_id=(select auth.uid()) and exists(select 1 from public.community_posts p where p.id=post_id and p.visibility='public'));
drop policy if exists "Authors delete own community comments" on public.community_comments;
create policy "Authors delete own community comments" on public.community_comments for delete to authenticated using (author_id=(select auth.uid()));
drop policy if exists "Public can read community likes" on public.community_likes;
create policy "Public can read community likes" on public.community_likes for select to anon,authenticated using (true);
drop policy if exists "Members like as themselves" on public.community_likes;
create policy "Members like as themselves" on public.community_likes for insert to authenticated with check (user_id=(select auth.uid()) and exists(select 1 from public.community_posts p where p.id=post_id and p.visibility='public'));
drop policy if exists "Members remove own likes" on public.community_likes;
create policy "Members remove own likes" on public.community_likes for delete to authenticated using (user_id=(select auth.uid()));
