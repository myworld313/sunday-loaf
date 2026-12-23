create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  customer_name   text not null check (char_length(btrim(customer_name)) between 1 and 80),
  customer_email  text check (customer_email is null or (customer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(customer_email) <= 254)),
  customer_phone  text check (customer_phone is null or customer_phone ~ '^[0-9+() .-]{7,20}$'),
  pickup_at       timestamptz not null,
  notes           text check (notes is null or char_length(notes) <= 500),
  total_cents     integer not null check (total_cents > 0),
  status          text not null default 'awaiting_payment'
                  check (status in ('awaiting_payment','new','ready','picked_up','cancelled')),
  payment_status  text not null default 'unpaid'
                  check (payment_status in ('unpaid','paid','expired','failed','refunded')),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id   text,
  paid_at         timestamptz,
  created_at      timestamptz not null default now(),
  constraint orders_contact_required check (customer_email is not null or customer_phone is not null),
  constraint orders_paid_has_time check (payment_status not in ('paid','refunded') or paid_at is not null)
);

create table public.order_items (
  id                bigint generated always as identity primary key,
  order_id          uuid not null references public.orders(id) on delete cascade,
  product_id        bigint not null references public.products(id),
  product_name      text not null,
  unit_price_cents  integer not null check (unit_price_cents > 0),
  quantity          integer not null check (quantity between 1 and 20),
  unique (order_id, product_id)
);

create index order_items_product_id_idx on public.order_items (product_id);
create index orders_pickup_at_idx on public.orders (pickup_at);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
revoke all on public.orders, public.order_items from anon, authenticated;

create or replace function public.place_order(
  customer_name  text,
  pickup_at      timestamptz,
  items          jsonb,
  customer_email text default null,
  customer_phone text default null,
  notes          text default null
)
returns table (order_id uuid, total_cents integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_total    integer;
  v_lines    integer;
  v_valid    integer;
begin
  if jsonb_typeof(place_order.items) is distinct from 'array'
     or jsonb_array_length(place_order.items) = 0 then
    raise exception 'Your cart is empty' using errcode = '22023';
  end if;

  if jsonb_array_length(place_order.items) > 30 then
    raise exception 'Too many items in one order' using errcode = '22023';
  end if;

  if place_order.pickup_at < now() + interval '1 hour'
     or place_order.pickup_at > now() + interval '14 days' then
    raise exception 'Pickup time must be between 1 hour and 14 days from now' using errcode = '22023';
  end if;

  with cart as (
    select (e->>'product_id')::bigint as product_id,
           sum((e->>'quantity')::integer) as quantity
    from jsonb_array_elements(place_order.items) as e
    group by 1
  )
  select count(*),
         count(p.id) filter (where p.is_published and not p.sold_out and c.quantity between 1 and 20),
         sum(p.price_cents * c.quantity)
    into v_lines, v_valid, v_total
  from cart c
  left join public.products p on p.id = c.product_id;

  if v_valid <> v_lines then
    raise exception 'Some items are sold out or no longer available. Please refresh your cart.';
  end if;

  insert into public.orders (customer_name, customer_email, customer_phone, pickup_at, notes, total_cents)
  values (
    btrim(place_order.customer_name),
    nullif(btrim(place_order.customer_email), ''),
    nullif(btrim(place_order.customer_phone), ''),
    place_order.pickup_at,
    nullif(btrim(place_order.notes), ''),
    v_total
  )
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, product_name, unit_price_cents, quantity)
  select v_order_id, p.id, p.name, p.price_cents, c.quantity
  from (
    select (e->>'product_id')::bigint as product_id,
           sum((e->>'quantity')::integer) as quantity
    from jsonb_array_elements(place_order.items) as e
    group by 1
  ) c
  join public.products p on p.id = c.product_id;

  return query select v_order_id, v_total;
end;
$$;

revoke all on function public.place_order(text, timestamptz, jsonb, text, text, text) from public, anon, authenticated;
grant execute on function public.place_order(text, timestamptz, jsonb, text, text, text) to service_role;

create or replace function public.get_order_summary(checkout_session_id text)
returns table (status text, payment_status text, total_cents integer, pickup_at timestamptz, items jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select o.status, o.payment_status, o.total_cents, o.pickup_at,
         (select coalesce(jsonb_agg(jsonb_build_object(
                    'name', i.product_name,
                    'quantity', i.quantity,
                    'unit_price_cents', i.unit_price_cents) order by i.id), '[]'::jsonb)
          from public.order_items i
          where i.order_id = o.id)
  from public.orders o
  where get_order_summary.checkout_session_id like 'cs\_%'
    and o.stripe_checkout_session_id = get_order_summary.checkout_session_id;
$$;

revoke all on function public.get_order_summary(text) from public;
grant execute on function public.get_order_summary(text) to anon, authenticated;