DO $$
DECLARE
  conflicting_rows bigint;
BEGIN
  SELECT count(*) INTO conflicting_rows
  FROM public.contact_messages
  WHERE NOT (
    email ~ '^[^@\s.]+(?:\.[^@\s.]+)*@[^@\s.]+(?:\.[^@\s.]+)+$'
    AND char_length(email) <= 254
  );

  IF conflicting_rows > 0 THEN
    RAISE EXCEPTION
      'contact_messages has % row(s) accepted by the old email constraint but rejected by the new one; resolve them according to project policy and rerun the migration',
      conflicting_rows;
  END IF;
END $$;

ALTER TABLE public.contact_messages
DROP CONSTRAINT contact_messages_email_check,
ADD CONSTRAINT contact_messages_email_check
CHECK (
  email ~ '^[^@\s.]+(?:\.[^@\s.]+)*@[^@\s.]+(?:\.[^@\s.]+)+$'
  AND char_length(email) <= 254
);
