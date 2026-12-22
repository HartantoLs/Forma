# Forma

A private, single-owner vault for your standalone HTML micro-tools. Next.js (App Router) + TypeScript + Tailwind + Supabase, deployable on Vercel.

- Sign-in only (no registration). Every route except `/` and `/login` is protected in `src/middleware.ts` and by Supabase RLS.
- Tools live only in Supabase. Dashboard lists load **metadata only**; `html_content` is fetched lazily on `/tools/[id]` and `/tools/[id]/edit`.

## 1. Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor** → paste and run [`supabase/schema.sql`](supabase/schema.sql) (table, index, `updated_at` trigger, owner-only RLS).
3. **Authentication → Sign In / Providers → Email**: turn **off** “Allow new users to sign up” (and keep email confirmation as you prefer).
4. **Authentication → Users → Add user → Create new user**: enter your email + password and tick *Auto Confirm User*. This is your owner account.
5. **Project Settings → API**: copy the Project URL and the `anon` public key.

## 2. Local development

```bash
cp .env.example .env.local   # then fill in the two values
npm install
npm run dev                  # http://localhost:3000
```

Other scripts: `npm run typecheck`, `npm run build`, `npm start`.

## 3. Deploy to Vercel

1. Push this repo to GitHub and import it in Vercel (framework: Next.js, defaults are fine).
2. Add environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Deploy. In Supabase → Authentication → URL Configuration, set the Site URL to your Vercel domain.

## Notes

- Tools run in an iframe with `allow-scripts allow-same-origin`, as specified. That means a tool’s code can reach this app’s origin (including your session storage). **Only store HTML you wrote or trust.**
- Uploading a file hands its contents to the editor through `sessionStorage` (~5 MB browser limit). For bigger files, paste into the editor instead.
- `reference-prototype.html` is the original prototype, kept in the repo root for reference only. It is not imported and not in `public/`; delete it freely.
- JSON backup (Export/Import in the dashboard) includes full HTML for every tool; import adds tools and never overwrites.
