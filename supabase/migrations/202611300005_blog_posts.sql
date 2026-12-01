create type public.blog_post_status as enum ('draft', 'published');

create table public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(btrim(title)) between 1 and 240),
  excerpt text not null check (char_length(btrim(excerpt)) between 1 and 500),
  content_md text not null check (char_length(btrim(content_md)) between 1 and 100000),
  cover_image_path text check (cover_image_path is null or char_length(cover_image_path) <= 500),
  tags text[] not null default '{}',
  author_name text not null check (char_length(btrim(author_name)) between 1 and 120),
  status public.blog_post_status not null default 'draft',
  published_at timestamptz,
  reading_time_minutes integer not null default 1 check (reading_time_minutes between 1 and 240),
  seo_title text check (seo_title is null or char_length(seo_title) <= 240),
  seo_description text check (seo_description is null or char_length(seo_description) <= 320),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'draft' or published_at is not null)
);

create index blog_posts_published_at_idx
  on public.blog_posts (published_at desc, id)
  where status = 'published';
create index blog_posts_tags_idx on public.blog_posts using gin (tags);
create index blog_posts_search_idx
  on public.blog_posts using gin (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(excerpt, ''))
  );
create trigger blog_posts_touch_updated_at
before update on public.blog_posts
for each row execute function public.touch_updated_at();

alter table public.blog_posts enable row level security;
grant select on public.blog_posts to anon, authenticated;
grant insert, update, delete on public.blog_posts to authenticated;

create policy "Anyone reads published blog posts" on public.blog_posts
for select to anon, authenticated using (status = 'published' or public.is_admin());
create policy "Admins create blog posts" on public.blog_posts
for insert to authenticated with check (public.is_admin());
create policy "Admins update blog posts" on public.blog_posts
for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins delete blog posts" on public.blog_posts
for delete to authenticated using (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'blog-covers',
  'blog-covers',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Admins upload blog covers" on storage.objects
for insert to authenticated
with check (bucket_id = 'blog-covers' and public.is_admin());
create policy "Admins update blog covers" on storage.objects
for update to authenticated
using (bucket_id = 'blog-covers' and public.is_admin())
with check (bucket_id = 'blog-covers' and public.is_admin());
create policy "Admins delete blog covers" on storage.objects
for delete to authenticated
using (bucket_id = 'blog-covers' and public.is_admin());
