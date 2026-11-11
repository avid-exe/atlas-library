# Atlas Library: handoff

Last updated: Part A complete. install, tsc, build and unit tests all pass. Not yet committed. Waiting for the Part B brief.

## 1. Goal
Extend the existing app. Do not duplicate or redesign. Match design tokens (app/globals.css), status colours and code style. Free tiers only.
Order: Part A, then Part B, then Part C. After each part run `npm install`, `npx tsc --noEmit`, `npm run build` and fix errors.
Part B and Part C briefs were not given yet. Ask the owner for them after Part A passes.

Part A scope:
- A1 bug: "Go to notification settings" link in app/install/page.tsx points at /updates#notifications. It must open /notifications. If browser permission is blocked, do not link; show steps for Chrome, Safari/iPhone, Android.
- A2 admin search input on every admin tab (Comments, Guides, Updates, Departments, Reports, Searches, History, plus a Suggestions tab if one exists). Filters as you type, shows "n results" and an empty state, keeps its text when switching tabs. History combines it with the person filter.
- A3 updates can recommend up to 3 guides (announcements.recommended_guides). Public cards on /updates and home "Recent updates". Hide quietly if unpublished or deleted. One recommended guide + push means the notification opens that guide.
- A4 header "More" menu (Notifications, Feedback, About), quick links row under the home hero, footer links, and pages /notifications, /feedback, /about.

## 2. Done (files changed)
- supabase.sql: appended Part A block (announcements.recommended_guides, push_subscriptions.topics, reports.guide_slug nullable, reports.type, reports.page).
- lib/recommend.ts (new): cleanGuideSlugs, resolveRecommended, withRecommended, notificationPath.
- lib/feedback.ts (new): FEEDBACK_TYPES, parseFeedback.
- lib/push-validate.ts: TOPICS, cleanTopics.
- lib/push.ts: topic filter, optional url in payload (only /guides/<slug> accepted, else /updates).
- lib/db.ts: Update type has recommended_guides.
- app/api/admin/push/route.ts: reads recommended_guides, sends url when exactly one guide is still published.
- app/api/push/subscribe/route.ts: stores topics.
- app/api/admin/data/[table]/route.ts: recommended_guides allowed and cleaned; reports label for general feedback.
- app/api/feedback/route.ts (new): public feedback POST (honeypot, rate limit, 400 cap, no contact details). Stored in reports with type 'general'.
- public/sw.js: VERSION atlas-v2, notification data.url, notificationclick opens it, WARM list includes new pages.

## 3. In progress
Nothing. Part A is complete. Part A frontend items 4 to 9 are done: NotifyPanel and /notifications, the A1 fix (NotifySettingsLink on /install), /feedback and /about, header More menu, home quick links, footer links, sitemap entries, unit tests (14 pass), SETUP.md and README.md. The privacy page now links to /notifications.

## 4. Not started
Part B and Part C. Ask the owner for the briefs.

## 5. Decisions and assumptions
- General feedback reuses the reports table (type 'general', guide_slug null, kind = feedback type, note = message, page = optional page).
- Topics: 'urgent' and 'guides'. Existing devices default to ["urgent"]. Updates sent as push use topic 'urgent'. The "New guides" topic is stored but no sender exists yet (not built, see section 10).
- "For my faculty/department only" is the existing department choice (localStorage plus push_subscriptions.departments). Not a topic.
- No Suggestions tab exists in the admin today, so there is nothing to add search to for it.
- Do not invent UNILESA names, dates, fees or contacts. The owner enters data.

## 6. Database
SQL added at the end of supabase.sql (idempotent). The owner has NOT yet been told to run it. Data shapes not to break: announcements.recommended_guides is a jsonb array of slugs; push_subscriptions.topics is a jsonb array of strings; reports.type is 'guide' or 'general'.

## 7. Environment variable names
SUPABASE_URL, SUPABASE_SERVICE_KEY, IP_SALT, ADMIN_USERS, ADMIN_PASSWORD, GEMINI_API_KEY, GEMINI_MODEL, AI_AUTO_APPROVE, NEXT_PUBLIC_ATLAS_URL, NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, NEXT_DIST_DIR (test only).
No new variables so far.

## 8. Manual steps for the owner
- Re-run supabase.sql in the Supabase SQL Editor (new Part A block).
- Redeploy so the new service worker (atlas-v2) rolls out.

## 9. Last result of install, tsc, build
npm install ok. npx tsc --noEmit: 0 errors. npm run build: passed, 35 static pages (built with NEXT_DIST_DIR=.next-check because a dev server was using .next). npm test: 14 of 14 pass. Not committed yet.

## 10. Known bugs and risks
- Unit tests only cover pure helpers; the UI harness is in .tmp-test (git-ignored, local only).
- "New guides" topic has no sender. Do not claim it sends anything until one exists.
- Rate limit in lib/rate.ts is per serverless instance (best effort).

## 11. Test checklist
- Install page link opens /notifications.
- Update with 1 recommended guide: card shows on /updates and home; unpublish the guide and the card disappears.
- Push for that update opens the guide; with 0 or 2 or 3 guides it opens /updates.
- Feedback form rejects links, phone numbers, emails, over 400 chars; honeypot returns ok without saving.
- Admin search on each tab filters, shows n results, keeps text when switching tabs.

## 12. Single next action
Owner reviews and commits Part A, runs supabase.sql, redeploys. Then ask the owner for the Part B brief.

