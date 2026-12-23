-- The site only has the contact form. Earlier migrations set up a shop that
-- was never built: products, a newsletter, orders and Stripe checkout. This
-- removes those objects. contact_messages and the secure defaults stay.
--
-- No CASCADE: if anything unexpected still depends on these, the migration
-- fails instead of quietly dropping more.

drop function if exists public.place_order(text, timestamptz, jsonb, text, text, text);
drop function if exists public.get_order_summary(text);

drop table if exists public.order_items;
drop table if exists public.orders;
drop table if exists public.products;
drop table if exists public.newsletter_subscribers;

-- New functions should not be callable by the public role by default.
-- (Earlier this was added by editing an already-applied migration, where it
-- would never run, so it lives here instead.)
alter default privileges for role postgres
  revoke execute on functions from public;
