-- شغل هذا السكريبت مرة واحدة في Supabase SQL Editor لتجهيز قاعدة البيانات وتخزين الصور

-- 1. جدول المنتجات
create table if not exists public.products (
  id text primary key,
  name text not null,
  notes text default '',
  images jsonb not null default '[]'::jsonb,
  content jsonb not null default '{}'::jsonb,
  published jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. جدول روابط المنصات الثابتة
create table if not exists public.workspace_settings (
  id text primary key,
  platform_links jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. تفعيل الحماية (Row Level Security)
alter table public.products enable row level security;
alter table public.workspace_settings enable row level security;

-- الخيار (أ) الموصى به للخصوصية: السماح فقط لأعضاء الفريق المسجلين (Authenticated)
drop policy if exists "Team members full access" on public.products;
create policy "Team members full access"
on public.products
for all
to authenticated
using (true)
with check (true);

drop policy if exists "Team members settings access" on public.workspace_settings;
create policy "Team members settings access"
on public.workspace_settings
for all
to authenticated
using (true)
with check (true);

-- الخيار (ب): لو عاوز الرابط يفتح مباشرة بدون تسجيل دخول
-- احذف التعليق (--) من السطور التالية لو أردت فتحه بدون تسجيل دخول:
-- create policy "Public read write products" on public.products for all to anon using (true) with check (true);
-- create policy "Public read write settings" on public.workspace_settings for all to anon using (true) with check (true);

-- 4. إنشاء Bucket لتخزين صور المنتجات
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public view product images" on storage.objects;
create policy "Public view product images"
on storage.objects for select
to public
using (bucket_id = 'product-images');

drop policy if exists "Team upload product images" on storage.objects;
create policy "Team upload product images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'product-images');

drop policy if exists "Team delete product images" on storage.objects;
create policy "Team delete product images"
on storage.objects for delete
to authenticated
using (bucket_id = 'product-images');
