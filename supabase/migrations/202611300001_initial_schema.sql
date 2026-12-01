create extension if not exists pgcrypto;

create type public.user_role as enum ('admin', 'investor');
create type public.tree_status as enum (
  'seedling',
  'growing',
  'inoculated',
  'harvest-ready',
  'harvested',
  'dead'
);
create type public.health_status as enum ('excellent', 'good', 'fair', 'poor');
create type public.inoculation_status as enum ('not_inoculated', 'inoculated');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.user_role not null default 'investor',
  phone text,
  created_at timestamptz not null default now()
);

create table public.investors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  investment_amount numeric(14, 2) not null default 0 check (investment_amount >= 0),
  investment_date date not null default current_date,
  status text not null default 'active' check (status in ('pending', 'active', 'inactive')),
  notes text,
  created_at timestamptz not null default now()
);

create table public.plots (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  location_name text not null,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  area_sqm numeric(12, 2) not null check (area_sqm > 0),
  planting_date date not null,
  notes text,
  public_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.trees (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  plot_id uuid not null references public.plots(id) on delete restrict,
  investor_id uuid references public.investors(id) on delete set null,
  species text not null default 'Aquilaria',
  planting_date date not null,
  status public.tree_status not null default 'seedling',
  public_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.growth_records (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete cascade,
  measured_at date not null,
  height_cm numeric(8, 2) not null check (height_cm > 0),
  diameter_cm numeric(8, 2) not null check (diameter_cm > 0),
  health_status public.health_status not null,
  inoculation_status public.inoculation_status not null default 'not_inoculated',
  inoculation_date date,
  inoculation_method text,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (inoculation_status = 'inoculated' and inoculation_date is not null)
    or (inoculation_status = 'not_inoculated' and inoculation_date is null)
  ),
  unique (tree_id, measured_at)
);

create table public.growth_record_revisions (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null,
  tree_id uuid not null references public.trees(id) on delete cascade,
  action text not null check (action in ('update', 'delete')),
  previous_values jsonb not null,
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz not null default now()
);

create table public.growth_photos (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.growth_records(id) on delete cascade,
  tree_id uuid not null references public.trees(id) on delete cascade,
  storage_path text not null unique,
  caption text,
  taken_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.qr_scans (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid references public.trees(id) on delete cascade,
  plot_id uuid references public.plots(id) on delete cascade,
  scanned_at timestamptz not null default now(),
  user_agent text,
  check ((tree_id is not null)::int + (plot_id is not null)::int = 1)
);

create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

create index trees_plot_id_idx on public.trees(plot_id);
create index trees_investor_id_idx on public.trees(investor_id);
create index trees_status_idx on public.trees(status);
create index investors_status_idx on public.investors(status);
create index growth_records_tree_measured_idx on public.growth_records(tree_id, measured_at desc);
create index growth_record_revisions_tree_changed_idx on public.growth_record_revisions(tree_id, changed_at desc);
create index growth_photos_tree_taken_idx on public.growth_photos(tree_id, taken_at desc);
create index qr_scans_tree_scanned_idx on public.qr_scans(tree_id, scanned_at desc) where tree_id is not null;
create index qr_scans_plot_scanned_idx on public.qr_scans(plot_id, scanned_at desc) where plot_id is not null;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.owns_tree(target_tree_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trees t
    join public.investors i on i.id = t.investor_id
    where t.id = target_tree_id and i.profile_id = (select auth.uid())
  );
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger growth_records_touch_updated_at
before update on public.growth_records
for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;
alter table public.investors enable row level security;
alter table public.plots enable row level security;
alter table public.trees enable row level security;
alter table public.growth_records enable row level security;
alter table public.growth_record_revisions enable row level security;
alter table public.growth_photos enable row level security;
alter table public.qr_scans enable row level security;
alter table public.settings enable row level security;

create policy "Profiles readable by self or admins" on public.profiles
for select to authenticated using (id = (select auth.uid()) or public.is_admin());
create policy "Admins manage profiles" on public.profiles
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Investors read own investor record or admins" on public.investors
for select to authenticated using (profile_id = (select auth.uid()) or public.is_admin());
create policy "Admins manage investors" on public.investors
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Plots readable by assigned investors or admins" on public.plots
for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.trees t where t.plot_id = plots.id and public.owns_tree(t.id)
  )
);
create policy "Admins manage plots" on public.plots
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Trees readable by owner or admins" on public.trees
for select to authenticated using (public.is_admin() or public.owns_tree(id));
create policy "Admins manage trees" on public.trees
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Growth records readable by owner or admins" on public.growth_records
for select to authenticated using (public.is_admin() or public.owns_tree(tree_id));

create policy "Revisions readable by owner or admins" on public.growth_record_revisions
for select to authenticated using (public.is_admin() or public.owns_tree(tree_id));

create policy "Photos readable by owner or admins" on public.growth_photos
for select to authenticated using (public.is_admin() or public.owns_tree(tree_id));
create policy "Admins manage photos" on public.growth_photos
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Admins read scan analytics" on public.qr_scans
for select to authenticated using (public.is_admin());
create policy "Admins manage scans" on public.qr_scans
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Settings readable by authenticated users" on public.settings
for select to authenticated using (true);
create policy "Admins manage settings" on public.settings
for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'growth-photos',
  'growth-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Admins upload growth photos" on storage.objects
for insert to authenticated
with check (bucket_id = 'growth-photos' and public.is_admin());
create policy "Owners and admins read growth photos" on storage.objects
for select to authenticated
using (
  bucket_id = 'growth-photos' and (
    public.is_admin() or exists (
      select 1 from public.growth_photos p where p.storage_path = name and public.owns_tree(p.tree_id)
    )
  )
);
create policy "Admins update growth photos" on storage.objects
for update to authenticated
using (bucket_id = 'growth-photos' and public.is_admin())
with check (bucket_id = 'growth-photos' and public.is_admin());
create policy "Admins delete growth photos" on storage.objects
for delete to authenticated
using (bucket_id = 'growth-photos' and public.is_admin());
