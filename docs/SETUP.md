ï»¿# Atlas Library: setup guide (all free)

Do these in order. Dashboard button names can change slightly, but the steps stay the same.

## What you need
- A computer with **Node.js 20 or newer** (nodejs.org) and a code editor (VS Code is fine)
- Free accounts on: **GitHub**, **Vercel**, **Supabase**, **Google AI Studio**
- About 30 to 45 minutes

---

## Step 1: Run the project on your computer
1. Unzip `atlas-library.zip` and open the folder in a terminal.
2. Run: `npm install`
3. Copy `.env.example` to a new file named `.env.local`. You will fill it in over the next steps.

## Step 2: Set up Supabase (database, image storage)
1. Go to supabase.com, sign up, click **New project**.
2. Name it `atlas-library`. Create a **database password** and save it somewhere safe. Pick the region closest to Nigeria that is listed (Europe or South Africa). Click **Create project** and wait a few minutes.
3. Create the tables:
   - Left menu: **SQL Editor** > **New query**.
   - Open `supabase.sql` from the project, copy everything, paste it, click **Run**.
   - You should see "Success". It is safe to run again later.
4. Check it worked:
   - **Table Editor** should list `comments`, `guides`, `announcements`.
   - **Storage** should list a bucket named `guide-images`.
5. Get your keys: **Project Settings** > **API** (or **API Keys**).
   - Copy the **Project URL**. This is `SUPABASE_URL`.
   - Copy the **service_role** key (shown as the secret key on newer dashboards). This is `SUPABASE_SERVICE_KEY`.
   - Keep the service key secret. Never post it, never put it in a message or in GitHub. It gives full access to your data.
6. Free Supabase projects can pause after a period with no activity. If the site stops loading data, open the dashboard and click **Restore**.

### Existing installations: shared rate-limit update
Before deploying the shared rate-limit update to an existing installation, run
`migrations/shared-rate-limits.sql` in the Supabase SQL Editor. Fresh installations
get the same migration from `supabase.sql`. It adds a private counter table and a
service-role-only function; it does not change guides, comments or accounts.
Deploy the application code only after the SQL succeeds. Without the function,
new sign-ins and comment submissions return 503 instead of bypassing limits.
Existing signed-in sessions and public reading keep working.

Login attempts (including successful ones) are limited to 5 per IP and 10 per
normalized account in 15 minutes. Comment attempts default to 10 per IP per
10 minutes and 300 across the site per hour. Rejections and AI failures count.
Use `COMMENT_LIMIT`, `COMMENT_WINDOW_MINUTES` and `COMMENT_GLOBAL_LIMIT` to tune
comment capacity. Expired counters are cleaned automatically without a scheduler.

## Step 3: Get the AI key (Gemini)

1. Go to aistudio.google.com and sign in with a Google account.
2. Click **Get API key** > **Create API key**. Copy it. This is `GEMINI_API_KEY`.
3. This key is only used to screen anonymous comments. Your main Atlas AI runs separately. The free tier has limits; if it is unavailable, comments simply wait for your review.
4. If you get model errors, set `GEMINI_MODEL` to a current model name from AI Studio.

## Step 4: Fill in `.env.local`
| Variable | What to put |
|---|---|
| `GEMINI_API_KEY` | Key from Step 3 |
| `SUPABASE_URL` | Project URL from Step 2 |
| `SUPABASE_SERVICE_KEY` | service_role key from Step 2 |
| `IP_SALT` | Any long random text, e.g. run `openssl rand -hex 16` or mash the keyboard for 30 characters. Never change it later or the comment rate limit resets |
| `ADMIN_USERS` | Named editors as `name:password` pairs separated by commas, e.g. `ada:a-long-password,tunde:another-long-password`. Use 12+ characters per password and no commas inside passwords. Names use lowercase letters, numbers, `-` and `_`. Each editor signs in with their own name and their changes appear in Admin > History |
| `ADMIN_PASSWORD` | Optional legacy login that works as user `admin`. Remove it once everyone has a named login |
| `NEXT_PUBLIC_ATLAS_URL` | Optional. The link to your separate Atlas AI. Shows an **Ask Atlas** button on the home page |
| `AI_AUTO_APPROVE` | `true` lets the AI publish clearly safe comments. `false` makes you approve every comment |
| `NEXT_PUBLIC_SITE_URL` | Recommended. Your live address, e.g. `https://atlas-library.vercel.app`, used for share previews, the sitemap and robots.txt |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Optional, for push notifications. See "Push notifications" below |

Do not put quotes around values. Save the file.

## Step 5: Test it locally
1. Run `npm run dev` and open http://localhost:3000
2. Go to `/admin`, sign in with one of your `ADMIN_USERS` names, open **Departments** and add yours, then open **Guides** and click **Import starter guides**.
3. Open **Guides**, open a guide, post a test comment. Then check **Admin > Comments** to see it with the AI verdict.
4. Check the home page, **Guides** and **Sources**: guides with no verified date show yellow "Needs review", recently verified ones show green "Verified", and ones not re-verified in 90 days show red "Expired".
5. In Admin, edit a guide, upload an image (with alt text), press **Verified today**, save, and confirm it shows on the guide page.

## Step 6: Put the code on GitHub
1. On github.com click **New repository**, name it `atlas-library`, keep it **Private**, create it.
2. In the project folder run:
```
git init
git add .
git commit -m "Atlas Library"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/atlas-library.git
git push -u origin main
```
3. `.env.local` is already ignored by git, so your secrets are not uploaded. Check that it does not appear on GitHub.

## Step 7: Deploy on Vercel
1. Go to vercel.com, sign in with GitHub, click **Add New** > **Project**, pick `atlas-library`.
2. Before clicking Deploy, open **Environment Variables** and add all the variables from Step 4 (same names, same values).
3. Click **Deploy**. You will get a link like `atlas-library.vercel.app`.
4. Whenever you change an environment variable later, go to **Deployments** and **Redeploy** so it takes effect.
5. Vercel's free Hobby plan is meant for personal, non-commercial projects. A free student help tool is normally fine, but check their terms if you ever charge for it.

## Step 8: Fill the library with real content
1. Open `your-link/admin` and sign in.
2. **Guides**: replace every `REPLACE-ME` link with the real official UNILESA link. Press **Verified today** only after you open the link and confirm it. Guides with no verified date show "Needs review" to students.
3. Add more guides: portal login, course registration, hostel, results, clearance, department contacts, anything students ask about.
4. **Updates**: post notices, each with its official source link.
5. Check **Comments** every few days, especially items marked "AI: review".

## Step 9: Connect it to your main Atlas
Add a button or link in your Atlas app to your Vercel link (or a custom domain, if you buy one later). The footer links in `app/page.tsx` (Terms, Privacy, Contact) still point to `#`: replace them with real pages. Your privacy policy should say that comments are anonymous, are screened by AI, and that a scrambled form of the IP address is kept briefly to limit spam.

---

## Security checklist
- The service key, admin passwords and VAPID private key live only in Vercel and `.env.local`, never in code or GitHub.
- If a key leaks: Supabase > Project Settings > API to reset it, update Vercel, redeploy.
- Give each editor their own long password in `ADMIN_USERS`. Remove someone by deleting their entry and redeploying. Shared limits allow 5 sign-in attempts per IP and 10 per account every 15 minutes, including successful attempts.
- Keep the GitHub repo private.

## Troubleshooting
| Problem | Fix |
|---|---|
| Admin says "not set up" | `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `IP_SALT` or `ADMIN_USERS` (or `ADMIN_PASSWORD`) is missing. Add it and redeploy |
| History or push fail | Re-run `supabase.sql`. It creates the `audit_log` and `push_subscriptions` tables |
| Push checkbox is disabled in Admin | The VAPID variables are not set. See "Push notifications" below |
| Feedback or recommended guides fail to save | Re-run `supabase.sql`. The new columns `recommended_guides`, `topics`, `type` and `page` are missing |
| Student says "notifications are blocked" | Show them the steps on `/notifications`. Only the student can allow notifications again in their browser or phone settings |
| Notification opens Updates instead of a guide | Only an update with exactly one recommended guide, still published, opens that guide |
| Old notification behaviour after a deploy | The service worker updates on the next visit. Close and reopen the app, or clear site data |
| Admin sign-in loops on a LAN address | The admin cookie is `Secure` in production, so it needs HTTPS or `localhost` |
| "Comments are not set up yet" | Supabase variables missing, or the SQL was not run |
| Image upload fails | Run `supabase.sql` again and check the `guide-images` bucket exists. Images must be PNG, JPG, WebP or GIF under 3 MB |
| Comments all stay pending | `GEMINI_API_KEY` is missing or invalid, or `AI_AUTO_APPROVE=false`. Pending is the safe default |
| Site shows old starter guides | The database has no published guides yet. Import or add one in Admin |
| Data stops loading after a quiet period | Supabase free project paused. Restore it in the dashboard |
| Build fails on Vercel | Open the failed deployment, copy the red error, and send it to me |

---

## Extended features (guide upgrades, reports, search log, link checker)
1. Re-run `supabase.sql` in the SQL Editor (safe to repeat). It adds the new guide fields and the `reports` and `search_misses` tables.
2. Optional: set `NEXT_PUBLIC_SITE_URL` to your live address (e.g. `https://atlas-library.vercel.app`) so WhatsApp previews use the right link.
3. Link checker: in GitHub open Settings > Secrets and variables > Actions, add `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`. It runs every Monday and can be started by hand from the Actions tab. If a site blocks GitHub's servers you may get false alarms. Guides whose link fails show up under "Needs attention" in Admin.
4. New admin features: **Needs attention** panel (Guides tab), **Reports** tab (students flagging outdated guides) and **Searches** tab (what students looked for and did not find).
5. New guide fields in the editor: At a glance, If something goes wrong, Related guides, Valid until. A guide shows Closed (grey) automatically after its Valid until date.

---

## Editors and history
1. **Editors:** each person in `ADMIN_USERS` signs in with their own username and password. The name appears as "Signed in as ..." in Admin.
2. **Verified by:** when an editor changes a guide's last verified date, the guide records who verified it. Students and editors see "Last verified by <name>".
5. **History:** Admin > History lists the last 200 changes (who, what, when, in UTC) and can be filtered by person. It cannot be edited or cleared from Admin.

## Push notifications (optional)
1. Generate keys: `npx web-push generate-vapid-keys`
2. Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (the public key), `VAPID_PRIVATE_KEY` (the private key, keep it secret) and `VAPID_SUBJECT` (e.g. `mailto:you@example.com`) in `.env.local` and Vercel, then redeploy.
3. Re-run `supabase.sql` so the `push_subscriptions` table exists.
4. Students turn notifications on from the **Notifications** page (`/notifications`, also reachable from the header More menu and the footer). Push and the service worker need HTTPS (or `localhost`).
5. Editors tick **Send as push notification** when saving an update. A confirmation shows how many devices will be notified for the chosen audience.
6. Subscriptions store only the device endpoint, its keys, chosen topics. No names or emails are saved.
7. Topics are **Urgent notices** and **New guides**. Updates sent as push use the Urgent topic. The New guides choice is saved, but nothing sends alerts for new guides yet.
8. If a student has blocked notifications, the page shows steps for Chrome, Safari on iPhone and Android instead of a link, because a page cannot open browser settings.

## Recommended guides, feedback and new pages
1. **Re-run `supabase.sql` once** (safe to repeat). The new block adds `announcements.recommended_guides`, `push_subscriptions.topics`, and `reports.type` and `reports.page`, and makes `reports.guide_slug` optional.
2. In Admin > Updates, pick up to 3 recommended guides. They show as cards on `/updates` and under Recent updates on the home page. A guide that is later unpublished or deleted disappears from the card without any message.
3. A push update with exactly one recommended published guide opens that guide when tapped. With none, two or three guides it opens `/updates`.
4. `/feedback` sends general feedback to Admin > Reports (labelled General feedback). It rejects links, phone numbers and email addresses, and is limited to 400 characters.
5. `/about` and `/notifications` are new. The header More menu, the home quick links and the footer link to them.
6. Every Admin tab has a search box that filters as you type and keeps its text when you switch tabs. In History it works together with the person filter.
7. **Redeploy** so the new service worker (`atlas-v2`) reaches students' devices.

## Install as an app (PWA)
The site ships a manifest, icons, a service worker and `/offline` and `/install` pages. To regenerate the icons run `npm run icons`.

## Local test harness (`.tmp-test`)
Optional scripts that run the site against an in-memory fake Supabase.
1. `npm install --no-save puppeteer-core` (it is not in `package.json`). Chrome must be at `C:\Program Files\Google\Chrome\Application\chrome.exe`, or edit `launch` in `.tmp-test/common.mjs`.
2. Load the test environment: `. .\.tmp-test\env.ps1`. It sets the fake Supabase URL, test editors `ada` and `tunde`, and fresh VAPID keys.
3. Build and start (use a separate folder if `npm run dev` is running, so `.next` is not overwritten): `npm run build` then `$env:NODE_ENV='production'; npx next start -p 3111`. To build into `.next-test`, set `NEXT_DIST_DIR` and add `distDir: process.env.NEXT_DIST_DIR || '.next'` to `next.config.mjs` for the test run.
4. In another terminal start `node .tmp-test/fake-supabase.mjs`. Restart it before each full run for an empty database.
5. Run `node .tmp-test/smoke.mjs`, `node .tmp-test/ui1.mjs` and `node .tmp-test/ui3.mjs`.


### Replies and removal of faculty/department targeting
Deploy the updated app and run the current `supabase.sql` in Supabase SQL Editor. It adds comment replies and admin labels, and removes the retired faculty/department tables and targeting columns (including their old data). Guides, updates, comments and notification subscriptions are preserved. Notification delivery now follows topic preferences only.

### Guide writing suggestions and live content
Scheduled publishing: run the latest `supabase.sql`, set `CRON_SECRET` to a long random value on your host, and configure a scheduler to GET `https://YOUR-SITE/api/cron/publish` every minute with the header `Authorization: Bearer YOUR_SECRET`. Until that scheduler is configured, scheduled items stay unpublished. Times are entered in the editor's local timezone and stored in UTC. Scheduled updates do not send urgent push alerts. First-time published guides notify devices subscribed to New guides. Existing published guides are marked during migration so they do not trigger a backlog of alerts. Alert attempts are claimed once to avoid duplicates; failed delivery does not automatically retry.

The guide and update editors save recovery drafts in this browser. Restore or discard the saved copy when reopening an editor. Saving successfully removes the recovery copy. Preview is a draft content view with an optional phone-width layout; the surrounding public page navigation is not shown.
- In the guide editor, write the steps and click **Suggest with Groq**. This uses the existing `GROQ_API_KEY` and optional `GROQ_MODEL` used by moderation. Review the preview, then apply either field and save normally. Suggestions do not verify the guide or change its status.
- **Last source check** records when an editor checked the official source. A manually selected status takes priority over that date. **Checked today** updates only the date; use **Automatic** to let dates control the status again.
- Open public guide, home, update and source pages check for saved admin changes every 60 seconds and refresh their content without a full-page reload. Hidden/offline tabs pause their checks. The `audit_log` table from `supabase.sql` is required. This is polling, so changes can take up to the polling interval plus network time, rather than guaranteed instantaneous delivery.
