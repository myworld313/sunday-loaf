ALTER TABLE public.contact_messages
DROP CONSTRAINT contact_messages_email_check,
ADD CONSTRAINT contact_messages_email_check
CHECK (
  email ~ '^[^@\s.]+(?:\.[^@\s.]+)*@[^@\s.]+(?:\.[^@\s.]+)+$'
  AND char_length(email) <= 254
) NOT VALID;
