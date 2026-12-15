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

-- 3. تفعيل Row Level Security مع السماح المباشر لتسهيل الاستخدام على الفريق
alter table public.products enable row level security;
alter table public.workspace_settings enable row level security;

drop policy if exists "Direct access products" on public.products;
create policy "Direct access products"
on public.products
for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists "Direct access workspace settings" on public.workspace_settings;
create policy "Direct access workspace settings"
on public.workspace_settings
for all
to anon, authenticated
using (true)
with check (true);

-- 4. إنشاء صف افتراضي لروابط المنصات
insert into public.workspace_settings (id, platform_links)
values ('default', '{"instagram":"","facebook":"","telegram":"","whatsapp":""}'::jsonb)
on conflict (id) do nothing;

-- 5. إنشاء Bucket لتخزين صور المنتجات
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public view product images" on storage.objects;
create policy "Public view product images"
on storage.objects for select
to public
using (bucket_id = 'product-images');

drop policy if exists "Allow upload product images" on storage.objects;
create policy "Allow upload product images"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'product-images');

drop policy if exists "Allow update product images" on storage.objects;
create policy "Allow update product images"
on storage.objects for update
to anon, authenticated
using (bucket_id = 'product-images')
with check (bucket_id = 'product-images');

drop policy if exists "Allow delete product images" on storage.objects;
create policy "Allow delete product images"
on storage.objects for delete
to anon, authenticated
using (bucket_id = 'product-images');
