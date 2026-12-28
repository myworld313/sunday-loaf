# Sunday Loaf

A bakery website designed in Figma and built with React and TypeScript. It's a portfolio project, not a real bakery.

**Status:** in progress. The navbar, the phone menu and the "Page not found" page work. Home, About and Contact Us are headings only for now.

## Built with

- React, TypeScript and Vite
- Tailwind CSS and shadcn/ui
- React Router
- Supabase (set up, not used by the site yet)
- Vitest and Oxlint

## Run it locally

You need Node.js 24 (24.15 or newer).

```bash
git clone https://github.com/myworld313/sunday-loaf.git
cd sunday-loaf
npm install
npm run dev
```

Then open http://localhost:5173.

The site doesn't use Supabase yet. When it does, copy `.env.example` to `.env.local` and fill in the two values.

## Checks

```bash
npm run lint
npm test
npm run build
```

These also run on every pull request into `main`, along with a code security scan, a check for committed secret files and a check for unsafe packages.

## Folders

- `src/pages`: one file per page
- `src/components`: shared pieces, such as the navbar
- `src/components/ui`: small building blocks from shadcn/ui
- `src/lib`: helper code
- `tests`: automated tests
- `supabase`: database settings and migrations

## Next

- Build the Home, About and Contact Us pages from the Figma design
- Add a working contact form
- Put the site online
