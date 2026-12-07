-- NANHI SI DUNIYA: run this entire file in Supabase SQL Editor as project owner.
create extension if not exists pgcrypto;

create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','manager')),
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  sku text unique,
  price numeric(10,2) not null check (price >= 0),
  old_price numeric(10,2) check (old_price is null or old_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  tag text,
  description text not null default '',
  image_url text not null,
  is_active boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  phone text not null,
  address text not null,
  payment_method text not null check (payment_method in ('UPI','COD','WhatsApp')),
  total numeric(10,2) not null check (total >= 0),
  status text not null default 'New' check (status in ('New','Confirmed','Packed','Shipped','Delivered','Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0)
);

create or replace function public.is_store_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.admin_profiles where user_id = auth.uid()); $$;
create or replace function public.is_store_owner()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.admin_profiles where user_id = auth.uid() and role = 'owner'); $$;

alter table public.admin_profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Public shoppers can only read products that are published. Admins can manage catalogue.
drop policy if exists "Public can view published products" on public.products;
create policy "Public can view published products" on public.products for select using (is_active = true);
drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

-- Admins can read their own role. Only owner can add/change/delete administrator roles.
drop policy if exists "Admins read own profile" on public.admin_profiles;
create policy "Admins read own profile" on public.admin_profiles for select to authenticated using (user_id = auth.uid() or public.is_store_owner());
drop policy if exists "Owner manages admin profiles" on public.admin_profiles;
create policy "Owner manages admin profiles" on public.admin_profiles for all to authenticated using (public.is_store_owner()) with check (public.is_store_owner());

-- Customer checkout may create an order and its line items without an account.
-- Customer-facing SELECT is deliberately disabled: order records contain personal details.
drop policy if exists "Admins read and update orders" on public.orders;
create policy "Admins read and update orders" on public.orders for select to authenticated using (public.is_store_admin());
drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders" on public.orders for update to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

drop policy if exists "Admins view order items" on public.order_items;
create policy "Admins view order items" on public.order_items for select to authenticated using (public.is_store_admin());

-- Public image bucket; only authenticated store admins can upload, replace or delete images.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images" on storage.objects for select using (bucket_id = 'product-images');
drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.is_store_admin());
drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images" on storage.objects for update to authenticated using (bucket_id = 'product-images' and public.is_store_admin()) with check (bucket_id = 'product-images' and public.is_store_admin());
drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.is_store_admin());

-- IMPORTANT: after creating users in Authentication > Users, add their UUIDs below.
-- Run this insert once per admin. First account is owner; second is manager.
-- insert into public.admin_profiles(user_id,role,display_name) values ('AUTH_USER_UUID_HERE','owner','Shop Owner');
-- insert into public.admin_profiles(user_id,role,display_name) values ('AUTH_USER_UUID_HERE','manager','Store Manager');

-- Secure guest checkout: prices are read from the database, not trusted from the browser.
create or replace function public.create_public_order(
  p_customer_name text, p_phone text, p_address text, p_payment_method text, p_items jsonb
) returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_order_id uuid;
  v_order_number text := 'NSD-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  v_total numeric(10,2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
begin
  if length(trim(coalesce(p_customer_name,''))) < 2 or length(trim(coalesce(p_phone,''))) < 10 or length(trim(coalesce(p_address,''))) < 8 then
    raise exception 'Please provide a valid name, phone number and delivery address';
  end if;
  if p_payment_method not in ('UPI','COD','WhatsApp') then raise exception 'Invalid payment method'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your cart is empty'; end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid and is_active = true;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    v_qty := greatest(1, least(20, (v_item->>'quantity')::integer));
    if v_product.stock < v_qty then raise exception 'Insufficient stock for %', v_product.name; end if;
    v_total := v_total + (v_product.price * v_qty);
  end loop;
  insert into public.orders(order_number,customer_name,phone,address,payment_method,total,status)
  values(v_order_number,trim(p_customer_name),trim(p_phone),trim(p_address),p_payment_method,v_total,'New') returning id into v_order_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid and is_active = true;
    v_qty := greatest(1, least(20, (v_item->>'quantity')::integer));
    insert into public.order_items(order_id,product_id,product_name,quantity,unit_price)
    values(v_order_id,v_product.id,v_product.name,v_qty,v_product.price);
    update public.products set stock = stock - v_qty, updated_at = now() where id = v_product.id;
  end loop;
  return v_order_number;
end;
$$;
grant execute on function public.create_public_order(text,text,text,text,jsonb) to anon, authenticated;
