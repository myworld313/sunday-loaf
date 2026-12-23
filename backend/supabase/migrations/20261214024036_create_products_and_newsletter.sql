create table public.products (
  id            bigint generated always as identity primary key,
  name          text not null check (char_length(name) between 1 and 80),
  description   text not null check (char_length(description) <= 300),
  category      text not null check (category in ('pastries','breads','sweets')),
  price_cents   integer not null check (price_cents > 0),
  unit          text not null default 'each',
  ready_by      time,
  serves        text,
  rating        numeric(2,1) check (rating between 0 and 5),
  image_path    text,
  image_alt     text not null default '',
  sold_out      boolean not null default false,
  is_published  boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);

grant select on public.products to anon, authenticated;

create policy "Visitors can view published products"
  on public.products for select
  to anon, authenticated
  using (is_published);

create table public.newsletter_subscribers (
  id          bigint generated always as identity primary key,
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  created_at  timestamptz not null default now()
);

create unique index newsletter_email_unique on public.newsletter_subscribers (lower(email));

grant insert (email) on public.newsletter_subscribers to anon, authenticated;

create policy "Visitors can subscribe"
  on public.newsletter_subscribers for insert
  to anon, authenticated
  with check (true);