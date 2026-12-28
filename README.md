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
