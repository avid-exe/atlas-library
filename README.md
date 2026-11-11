# Atlas Library (UNILESA)
**New here? Follow SETUP.md step by step.**

Verified guide library (guides, updates, sources, anonymous comments, admin). Your Atlas AI stays separate; set NEXT_PUBLIC_ATLAS_URL to show an Ask Atlas button. Free stack: Next.js on Vercel, optional Gemini free tier.

## UI
Design system: Tailwind CSS v4 + accessible Radix UI components. Colour tokens, status colours and card hover animations live in `app/globals.css`. Components are in `components/atlas` and `components/ui`.
Replace `hello@atlaslibrary.example` in `app/contact/page.tsx` with your real contact email.

## Run
    npm install && npm run dev
Optional: copy `.env.example` to `.env.local` and add `GEMINI_API_KEY` (from Google AI Studio). Without it, chat returns the best-matching guide's steps.

## Add content
Edit `lib/data.ts`. Replace each `REPLACE-ME` url with the official link and set `lastVerified` (e.g. '2026-11-04'). Guides with `lastVerified: null` show "Needs review".

## Deploy
Push to GitHub, import the repo in Vercel, add `GEMINI_API_KEY` in Project Settings, Environment Variables.

## Next steps
Move guides to Supabase, add an admin page, add announcements, feedback and a link-check GitHub Action.

## Anonymous comments (Supabase, free tier)
1. Create a project at supabase.com. Open SQL Editor, paste `supabase.sql`, run it.
2. Project Settings > API: copy the Project URL and the `service_role` key into `.env.local` (and Vercel env vars) as `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`. Never expose the service key in client code.
3. Set `IP_SALT` to any random text. Comments are screened by AI (see below).
4. Approve comments: Supabase > Table Editor > comments > tick `approved`. Delete spam rows there too.

## Admin (/admin)
1. Re-run `supabase.sql` (it now also creates guides, announcements and the image bucket).
2. Add `ADMIN_PASSWORD` (16+ characters) to `.env.local` and Vercel env vars, then redeploy.
3. Open `/admin`, sign in, click Guides > Import starter guides, then edit them: fix URLs, press "Verified today", upload images.
4. Tabs: Comments (approve, hide, delete), Guides (add, edit, delete, images), Updates (notices shown on /updates).
Until the database has guides, the site shows the starter guides from `lib/data.ts`. Once you import or add guides, the database is used.
Images upload to Supabase Storage (max 3 MB; PNG, JPG, WebP, GIF). Alt text is required.

## AI comment moderation
Every anonymous comment is checked before it is saved (`lib/moderate.ts`):
- **approve**: harmless tips go live straight away.
- **review**: claims about fees, dates, deadlines or contacts, off-topic or unsure comments wait for you in Admin > Comments, with the AI's reason shown.
- **reject**: abuse, scams, accusations and personal details (phones, emails) are never saved; the student sees a generic message.
If the AI key is missing, slow or errors, comments go to review, never live. Set `AI_AUTO_APPROVE=false` to review everything yourself.
Re-run `supabase.sql` once (it adds the `ai_verdict` and `ai_reason` columns). To use a different AI, replace `askModel()` in `lib/moderate.ts`.

## Status colours
Green **Verified**: last verified within 90 days. Yellow **Needs review**: never verified. Red **Expired**: not re-verified in over 90 days. Change `STALE_DAYS` in `lib/status.ts`. Pressing "Verified today" in Admin resets the clock.

## Features
Guide "At a glance", troubleshooting, related guides, valid-until (Closed status), tap-to-call links, WhatsApp share, "Report outdated information", Admin: Needs attention, Reports, Searches. Forgiving search (typos, related words). Weekly link checker (`scripts/check-links.mjs`). See SETUP.md.

Also: recommended guides on updates (up to 3), a Notifications page with topic choices and help for blocked browsers, a general Feedback page, an About page, a header More menu, and a search box on every admin tab. Re-run `supabase.sql` once after pulling these changes. Run `npm test` for the unit tests.
