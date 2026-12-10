-- NANHI SI DUNIYA: customer accounts and "My orders". Run ONCE in Supabase > SQL Editor (safe to run again).
-- Run add-sizes-and-stock.sql first if you have not already.
alter table public.orders add column if not exists user_id uuid references auth.users(id) on delete set null;
create index if not exists orders_user_id_idx on public.orders(user_id);

-- A signed-in customer can read ONLY their own orders and the items in them.
drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders" on public.orders for select to authenticated using (user_id = auth.uid());
drop policy if exists "Customers read own order items" on public.order_items;
create policy "Customers read own order items" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
grant select on public.orders, public.order_items to authenticated;

-- Orders placed while signed in are now linked to the customer. Guest orders still work (user_id stays empty).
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
  v_size text;
  v_avail integer;
begin
  if length(trim(coalesce(p_customer_name,''))) < 2 or length(trim(coalesce(p_phone,''))) < 10 or length(trim(coalesce(p_address,''))) < 8 then
    raise exception 'Please provide a valid name, phone number and delivery address';
  end if;
  if p_payment_method not in ('UPI','COD','WhatsApp') then raise exception 'Invalid payment method'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your cart is empty'; end if;

  insert into public.orders(order_number,customer_name,phone,address,payment_method,total,status,user_id)
  values(v_order_number,trim(p_customer_name),trim(p_phone),trim(p_address),p_payment_method,0,'New',auth.uid()) returning id into v_order_id;

  -- Each product row is locked while we check and reduce its stock, so two customers cannot buy the last piece together.
  -- If anything fails below, the whole order is cancelled automatically.
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid and is_active = true for update;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    v_qty := greatest(1, least(20, (v_item->>'quantity')::integer));
    v_size := nullif(trim(coalesce(v_item->>'size','')),'');
    if coalesce(array_length(v_product.sizes,1),0) > 0 then
      if v_size is null or not (v_size = any(v_product.sizes)) then
        raise exception 'Please choose a valid size for %', v_product.name;
      end if;
      v_avail := coalesce((v_product.size_stock->>v_size)::integer, 0);
      if v_avail < v_qty then
        raise exception 'Sorry, size % of % is out of stock (only % left)', v_size, v_product.name, v_avail;
      end if;
      update public.products
        set size_stock = jsonb_set(size_stock, array[v_size], to_jsonb(v_avail - v_qty)),
            stock = greatest(0, stock - v_qty), updated_at = now()
        where id = v_product.id;
    else
      v_size := null;
      if v_product.stock < v_qty then raise exception 'Insufficient stock for %', v_product.name; end if;
      update public.products set stock = stock - v_qty, updated_at = now() where id = v_product.id;
    end if;
    insert into public.order_items(order_id,product_id,product_name,quantity,unit_price,size)
    values(v_order_id,v_product.id,v_product.name,v_qty,v_product.price,v_size);
    v_total := v_total + (v_product.price * v_qty);
  end loop;

  update public.orders set total = v_total where id = v_order_id;
  return v_order_number;
end;
$$;
grant execute on function public.create_public_order(text,text,text,text,jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
