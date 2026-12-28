# Sunday Loaf

A bakery website designed in Figma and built with React and TypeScript. It's a practice and portfolio project, not a real bakery.

**Status:** in progress, and not online yet. The navbar, the phone menu, the footer, the Contact Us page and the "Page not found" page are built. Home and About are headings only for now, and the Privacy page isn't built yet.

The contact form is set up for local testing with test keys. A real test message was saved on 2026-12-27. The form isn't ready for the public yet.

## Built with

- React 19, TypeScript 7 and Vite 8
- Tailwind CSS 4 and shadcn/ui
- React Router 8
- Supabase: the database and an Edge Function for the contact form
- Cloudflare Turnstile for the spam check
- Vitest 5 and Oxlint 1

## How the contact form works

1. The page checks the name, email and message, and shows an error under any box that needs fixing.
2. Cloudflare Turnstile checks that the visitor isn't a bot. It stays hidden unless it needs the visitor to do something.
3. The page sends the message to a Supabase Edge Function, `send-inquiry`. The function checks which site is asking, checks the fields again and confirms the spam check with Cloudflare.
4. If everything passes, the function saves the message in the database.

The public can't read the messages table or write to it directly. Messages from the site are saved only through the function.

After sending, the form stays on the page, empty, and "Message sent" shows with the button.

If sending fails, or the page can't tell whether the message was saved, it says so and keeps what the visitor typed.

## Run it locally

You need Node.js 24 (24.15 or newer).

```bash
git clone https://github.com/myworld313/sunday-loaf.git
cd sunday-loaf
npm install
npm run dev
```

Then open http://localhost:5173.

The pages work without any settings, but the contact form can't send. To set it up, you need your own Supabase project and Turnstile keys. Copy `.env.example` to `.env.local` and fill in the three values:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_TURNSTILE_SITE_KEY`

The `send-inquiry` function needs two settings of its own, saved as secrets in Supabase and never in this project:

- `TURNSTILE_SECRET_KEY`
- `INQUIRY_ALLOWED_ORIGINS`: the site addresses that may use the form, such as `http://localhost:5173`

### Connect and deploy Supabase

Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), sign in, and use the project dashboard or `supabase projects list` to find the project reference for the project you created.

From the project root:

```bash
supabase login
supabase link --project-ref <project-reference>
supabase db push
supabase secrets set \
  TURNSTILE_SECRET_KEY=<turnstile-secret-key> \
  INQUIRY_ALLOWED_ORIGINS=http://localhost:5173
supabase functions deploy send-inquiry --no-verify-jwt
```

`supabase db push` applies the repository migrations to the linked project. Before the email-constraint migration runs, inspect existing rows whose addresses do not meet the new rule:

```sql
select id, email
from public.contact_messages
where not (
  email ~ '^[^@\s.]+(?:\.[^@\s.]+)*@[^@\s.]+(?:\.[^@\s.]+)+$'
  and char_length(email) <= 254
);
```

The first migration stops with an actionable error if it finds a conflicting row. Resolve each row according to the project's chosen data policy, then rerun `supabase db push`; this procedure does not prescribe deleting or rewriting rows. The constraint is then added `NOT VALID` and validated by the following migration in a separate transaction. `NOT VALID` avoids making the deployment's constraint scan block live writes for the full table scan; validation uses PostgreSQL's lower-blocking validation phase, while subsequent writes remain checked against the constraint. The send-inquiry save path has an eight-second timeout, so deployment operators should monitor and test validation duration for the actual table size and abort or schedule the deploy if live writes cannot safely complete. The SQL migrations are applied automatically; do not edit an older migration. After the function has been deployed and tested, ensure the public-insert removal migration in `supabase/migrations/` has been applied; do not remove public insert access before the function is deployed.
## Checks

```bash
npm run lint
npm test
npm run build
```

The tests cover the page links, the phone menu, the footer, the contact form, the spam check and the `send-inquiry` function. They use made-up replies, so they never send a real message.

These checks also run on every pull request into `main`, along with a code security scan, a check for committed secret files and a check for unsafe packages.

## Folders

- `src/pages`: one file per page
- `src/components`: shared pieces, the navbar and the footer
- `src/components/ui`: small building blocks from shadcn/ui
- `src/lib`: helper code, such as sending the form and the spam check
- `src/assets`: icons
- `tests`: automated tests
- `supabase`: database settings, migrations and the `send-inquiry` function

## Next

- Build the Home, About and Privacy pages from the Figma design
- Put the site online
