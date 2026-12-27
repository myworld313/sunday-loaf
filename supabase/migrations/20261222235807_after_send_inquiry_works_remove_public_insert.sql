-- RUN THIS LAST. Only after the send-inquiry function is deployed and a real
-- test message has been saved through it. Before that, it breaks the form.
--
-- While this public insert exists, anyone with the publishable key can write to
-- the table directly and skip the spam check. The function saves with the secret
-- key (service_role), which these statements don't touch.

drop policy if exists "Anyone can send a message" on public.contact_messages;

revoke insert on public.contact_messages from anon, authenticated;
