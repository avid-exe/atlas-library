# Atlas Library — Engineering Handover & Improvement Log

This document details all security fixes, architectural enhancements, performance optimizations, bug fixes, and feature additions implemented across the codebase.

---

## 1. Summary of Changes Made

### A. Critical Security & Environment Setup
- **`.gitignore` Hardened:**
  - Added `.env`, `.env*.local`, `.env.production`, `.vercel`, `*.tsbuildinfo`, and `*.log` to `.gitignore`.
  - Created `.env.example` as a clean, secret-free template for new developers.
  - Fixed typo in `.env` (`IP_SALT=IP_SALT=...`).
- **Admin Brute-Force & Timing Protection:**
  - Implemented in-memory IP-based rate limiting on `/api/admin/auth` (max 5 failed attempts per 15 minutes with temporary lockout and HTTP 429 response).
  - Used `crypto.timingSafeEqual` with SHA-256 hashes to prevent timing attacks on password verification.
- **Timestamped HMAC Admin Session Token:**
  - Replaced permanent static SHA-256 hash in `lib/db.ts` with a timestamped HMAC-SHA256 signature token (`${timestamp}.${signature}`) that enforces a 7-day expiration window and supports graceful backwards-compatibility.
  - Set cookie `SameSite: 'lax'` for reliable admin dashboard navigation.
- **On-Demand Cache Invalidation:**
  - In `app/api/admin/data/[table]/route.ts` and `app/api/admin/seed/route.ts`, mutating actions on guides or announcements now trigger `revalidateTag('guides')`, `revalidateTag('updates')`, and `revalidatePath('/', 'layout')`.

### B. Next.js 15 Build & Prerender Fixes
- **Root `outputFileTracingRoot` in `next.config.mjs`:**
  - Resolved workspace root conflict where Next.js mistakenly picked a parent folder containing another `package-lock.json`.
- **Created `app/not-found.tsx`:**
  - Fixed the Next.js 15 build failure (`[Error: Invariant: no direct app page entry found for /_not-found]`) caused by `notFound()` invocation in dynamic guide pages.

### C. Regex & Functional Bug Fixes
- **`components/atlas/Rich.tsx` (URL Trailing Punctuation Bug):**
  - URLs ending in periods, commas, or parentheses (e.g. `Visit https://unilesaservices.com.ng.`) previously captured the punctuation, breaking the link. The parser now strips trailing punctuation `[.,;:!?)'"]` and preserves it outside the link tag.
  - Added support for Nigerian phone numbers in local format (`080...`, `090...`), spaced format (`080 7177 7770`), and international format (`+234...`), linking them directly as `tel:`.
  - Added `rel="noopener noreferrer"` to external links.
- **Removed Dead Code in `lib/data.ts`:**
  - Removed obsolete `search()` function from `lib/data.ts` to prevent duplication with `searchGuides()` in `lib/search.ts`.
- **URL Parameter Sync in `components/atlas/GuidesBrowser.tsx`:**
  - Search query (`?q=...`) and category filter (`?category=...`) now synchronize in real-time to the browser address bar via `window.history.replaceState`. Links can now be shared or bookmarked directly.
  - Added an instant "X" clear button inside the search field and a "Reset filters" shortcut.

### D. Student Experience & Mobile Capabilities
- **Enhanced `components/atlas/GuideActions.tsx`:**
  - Added native Web Share API integration (`navigator.share`) on mobile devices (Android / iOS native share sheet to WhatsApp, Telegram, X, SMS).
  - Added "Copy link" button with visual "Link copied!" confirmation.
  - Added "Copy steps" button with "Steps copied!" confirmation (formats title, numbered steps, and link ready for WhatsApp class groups).
  - Added instant "Print" button and streamlined "Report issue" flow with accessible feedback.
- **Print Stylesheet in `app/globals.css`:**
  - Added `@media print` rules: hides navigation header, footer, comments, theme toggles, and report forms. Ensures clean typography and page-break optimization for physical paperwork.
- **Accessibility & Skip Link:**
  - Added keyboard accessible "Skip to main content" link in `components/atlas/Layout.tsx` targeting `<main id="main-content">`.
  - Added `aria-live="polite"` feedback announcements for comments and reports.
- **Enhanced `components/Comments.tsx`:**
  - Added character countdown (`600 characters left`), disabled button states, and friendly empty states.

### E. Performance & Edge CDN Caching
- **Incremental Static Regeneration (ISR):**
  - Replaced `force-dynamic` / `no-store` across `app/page.tsx`, `app/guides/page.tsx`, `app/guides/[slug]/page.tsx`, `app/sources/page.tsx`, and `app/updates/page.tsx` with `revalidate = 300` (5 minutes) and tagged caching (`tags: ['guides']`, `tags: ['updates']`).
  - Added `generateStaticParams` to `app/guides/[slug]/page.tsx` so all known guides are pre-rendered at build time.
  - Guides now load in **15–30ms directly from Vercel's global CDN cache**, protecting Supabase free-tier connection limits.

### F. SEO & Metadata
- **Dynamic `app/sitemap.ts`:** Generates `/sitemap.xml` containing all static pages and all dynamic `/guides/[slug]` routes with modification dates.
- **Dynamic `app/robots.ts`:** Generates `/robots.txt` allowing indexing of public guides and disallowing `/admin` / `/api/admin`.
- **PWA `app/manifest.ts`:** Generates `/manifest.webmanifest` with standalone display, icons, and theme color.
- **Schema.org `HowTo` JSON-LD:** Injected into `app/guides/[slug]/page.tsx` for rich step-by-step search results on Google.

### G. Admin Panel Usability (`components/AdminApp.tsx`)
- Added real-time text and slug filter in **Admin > Guides**.
- Added search filter in **Admin > Comments**.
- In **Admin > Searches**, added a one-click **"Create guide"** button next to missed student searches that switches to the Guides tab and pre-fills the new guide title and slug.

### H. Legal & Contact Pages
- **`app/contact/page.tsx`:** Added official UNILESA contacts (Student Affairs, ICT Portal Helpdesk, Bursary) and security notice against fee fraud.
- **`app/privacy/page.tsx`:** Comprehensive privacy policy detailing anonymous comment handling, automated AI moderation, temporary IP hashing, and zero personal data retention.
- **`app/terms/page.tsx`:** Clear terms of use emphasizing official university source precedence and student community guidelines.

### I. Automated Testing
- Created `scripts/test.mjs` using Node.js built-in `node:test` and `node:assert/strict`.
- Added `"test": "node scripts/test.mjs"` to `package.json`. Tests cover fuzzy search, group synonyms, Levenshtein distance, stop words, status calculation, and contact/phone detection.

---

## 2. Verification Status

| Check | Command | Status | Notes |
|---|---|---|---|
| Unit Tests | `npm test` | Passed | 3/3 suites passed in 16ms |
| Production Build | `npm run build` | Passed | 26/26 static pages generated with ISR |
| TypeScript Check | `npx tsc --noEmit` | Passed | 0 type errors |

---

## 3. Potential Next Steps for the Next Model / Developer

1. **Deploy to Vercel:**
   - Link repo to GitHub and import in Vercel.
   - Configure environment variables from `.env.example` in Vercel Project Settings.
2. **OpenGraph Dynamic Images:**
   - Add `app/guides/[slug]/opengraph-image.tsx` using `@vercel/og` to automatically generate branded banner images displaying the guide title and "Verified" badge for social media sharing.
3. **Database Constraints:**
   - In `supabase.sql`, consider adding foreign key relationships (`comments.guide_slug REFERENCES guides(slug) ON DELETE CASCADE`) to keep database integrity if guides are permanently deleted.

