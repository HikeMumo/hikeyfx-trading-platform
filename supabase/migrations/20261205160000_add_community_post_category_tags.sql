-- Add explicit category metadata for community posts and feed-level filtering.
ALTER TABLE public.community_posts
  ADD COLUMN IF NOT EXISTS category_slug text,
  ADD COLUMN IF NOT EXISTS category_tags text[] NOT NULL DEFAULT '{}'::text[];

CREATE INDEX IF NOT EXISTS community_posts_category_slug_created_at_idx
  ON public.community_posts (category_slug, created_at DESC);

CREATE INDEX IF NOT EXISTS community_posts_category_tags_gin_idx
  ON public.community_posts USING GIN (category_tags);
