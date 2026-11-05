# Atlas Library: setup guide (all free)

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
| `ADMIN_PASSWORD` | A long password (16+ characters). Anyone with it can edit everything |
| `NEXT_PUBLIC_ATLAS_URL` | Optional. The link to your separate Atlas AI. Shows an **Ask Atlas** button on the home page |
| `AI_AUTO_APPROVE` | `true` lets the AI publish clearly safe comments. `false` makes you approve every comment |

Do not put quotes around values. Save the file.

## Step 5: Test it locally
1. Run `npm run dev` and open http://localhost:3000
2. Go to `/admin`, sign in, open **Guides**, click **Import starter guides**.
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
- The service key and admin password live only in Vercel and `.env.local`, never in code or GitHub.
- If a key leaks: Supabase > Project Settings > API to reset it, update Vercel, redeploy.
- Use a unique, long `ADMIN_PASSWORD`. There is one shared password, so share it only with people you trust.
- Keep the GitHub repo private.

## Troubleshooting
| Problem | Fix |
|---|---|
| Admin says "not set up" | `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` or `ADMIN_PASSWORD` is missing. Add it and redeploy |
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
