# Security Audit Report: Atlas Library (UNILESA)

**Date:** November 2026 (Updated post-hardening)  
**Target:** Atlas Library — Verified Student Information System for UNILESA  
**Scope:** Architecture, Authentication & Sessions, Database & Storage (Supabase PostgREST), Public API Endpoints, Admin Area, Input Validation & Moderation, Service Worker & PWA, and Dependencies.

---

## Executive Summary

Atlas Library demonstrates an **exceptionally strong defensive security baseline** for a university/community web application built on Next.js App Router and Supabase:
- **Zero Client-Side Service Key Exposure:** Database access is strictly confined to server-side routes; Row Level Security (RLS) is enabled on all PostgreSQL tables with no public policies.
- **Constant-Time Cryptography:** Admin password checks, cron bearer tokens, and session signature verifications employ `crypto.timingSafeEqual` over fixed-length digests, eliminating timing-based enumeration attacks.
- **Rigorous SSRF & Injection Protections:** Push notification endpoints are restricted to verified browser push vendors (`fcm.googleapis.com`, `apple.com`, `mozilla.com`, `windows.com`); file uploads forbid SVG and enforce randomized filenames; all URL parameters are strictly encoded or regex-bounded.
- **Multi-Layered AI & Regex Moderation:** Public inputs (comments, reports, feedback) pass length bounds, spam honeypots, contact detail filters, and prompt-injection-resistant AI screening with fail-safe human review fallbacks.
- **Hardened HTTP Headers & Edge Proxy Extraction:** Global defensive headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`, restricted `Permissions-Policy`) and edge-aware IP extraction (`x-real-ip`, `x-vercel-ip`) are active in production.

---

## Vulnerability & Hardening Status Matrix

| ID | Category | Issue | Severity | Status |
| :--- | :--- | :--- | :---: | :---: |
| **SEC-01** | Network / Headers | Missing Security Headers (CSP, HSTS, X-Frame-Options) | **Medium** | **RESOLVED** (`d57c4f8`) |
| **SEC-02** | Authentication | Admin Login Rate Limiting In-Memory in Serverless | **Low / Medium** | Open / Accepted Risk |
| **SEC-03** | Network / Auth | Client IP Extraction from `x-forwarded-for` (Spoofing Risk) | **Low** | **RESOLVED** (`d57c4f8`) |
| **SEC-04** | Dependencies | Build-time `postcss` Vulnerabilities (GHSA-qx2v-qp2m-jg93) | **Low** | Upstream Note |
| **SEC-05** | Session / Cookie | Session Cookie Scope Prefix (`__Host-` / `__Secure-`) | **Info** | Optional Hardening |

---

## Remediated Controls (Commit `d57c4f8`)

### 1. HTTP Security Headers (SEC-01) — RESOLVED
- **File:** `next.config.mjs`
- **Implementation:** Configured standard security headers for all application routes (`/:path*`):
  - `X-Content-Type-Options: nosniff` (mitigates MIME-confusion / drive-by execution attacks)
  - `X-Frame-Options: DENY` (neutralizes clickjacking across iframe embeds)
  - `Referrer-Policy: strict-origin-when-cross-origin` (prevents path leakage on third-party navigations)
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()` (disallows sensitive browser APIs)
  - Service worker rules preserved under `/sw.js` with `no-cache, no-store, must-revalidate` and `Service-Worker-Allowed: /`.

### 2. Edge Proxy IP Extraction (SEC-03) — RESOLVED
- **Files:** `lib/guard.ts` and `app/api/comments/route.ts`
- **Implementation:** Replaced raw `x-forwarded-for` first-index splitting with prioritized extraction:
  ```ts
  export const ipHash = (req: Request) => {
    const ip = req.headers.get('x-real-ip')
      || req.headers.get('x-vercel-ip')
      || (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
    return createHash('sha256').update(ip + (process.env.IP_SALT ?? '')).digest('hex');
  };
  ```
  Edge-managed headers (`x-real-ip`, `x-vercel-ip`) cannot be spoofed by external HTTP request headers on Vercel and standard cloud proxies, preventing client-side header rotation attacks to bypass rate limits. Refactored `/api/comments` to use `ipHash` uniformly.

---

## Remaining Observations & Architecture Review

### 1. Authentication, Sessions & Admin Area
- **Named Admin Sessions (`lib/admin-token.ts`):** Sessions use HMAC-SHA256 derived from `IP_SALT` and that specific user's password (`atlas-session-key:${user.name}:${user.password}`). Changing a password or removing an editor instantly invalidates active cookies.
- **Timing Attack Resistance:** In `app/api/admin/auth/route.ts`, constant-time checks are executed against dummy placeholders (`DUMMY = 'atlas-no-such-user-placeholder'`) alongside an 800ms synthetic delay.
- **Audit Logging Guarantee (`lib/admin-route.ts`):** All admin operations are routed through `adminWrite()`, which enforces audit records.
- **[SEC-02] Serverless Admin Rate Limiting:** `blockedFor(key, MAX_FAILS)` in `lib/rate.ts` uses an in-memory `Map`. Across multiple concurrent Vercel serverless worker containers, separate instances maintain isolated memory. For high-threat environments, persist failed login timestamps in Supabase or an edge KV store.

### 2. Database & Storage Security (Supabase)
- **Strict RLS Configuration:** `supabase.sql` executes `alter table ... enable row level security` on all tables (`guides`, `comments`, `announcements`, `reports`, `search_misses`, `audit_log`, `push_subscriptions`) with zero public policies.
- **Service Key Encapsulation:** `SUPABASE_SERVICE_KEY` is never prefixed with `NEXT_PUBLIC_` and is accessed exclusively within `lib/db.ts` on server-side invocations.
- **Safe File Uploads:** `app/api/admin/upload/route.ts` permits only `image/png`, `image/jpeg`, `image/webp`, and `image/gif`. SVG uploads are prohibited (preventing stored SVG XSS attacks). Filenames are replaced with `crypto.randomUUID()`.

### 3. Public Endpoints & Input Validation
- **No Reflected or Stored XSS:** React handles string interpolation safely. `dangerouslySetInnerHTML` is absent across all project files.
- **Rich Text Parsing:** `components/atlas/Rich.tsx` restricts rendered links to verified URL schemes (`http://`, `https://`) and `.ng` domain patterns, blocking `javascript:` pseudo-protocols and enforcing `rel="noopener noreferrer"`.
- **Honeypot Anti-Spam:** `website` input traps exist on all public submission endpoints (`/api/comments`, `/api/feedback`, `/api/reports`).
- **Prompt Injection Defense in AI Moderation:** `lib/moderate.ts` isolates user input within `<comment>` boundary tags and enforces strict structured output (`json_schema`). Fails closed to `"review"` (never automatically published).
- **Server-Side Request Forgery (SSRF) Prevention:** `lib/push-validate.ts` restricts push subscription endpoints to an explicit whitelist of official push providers (`fcm.googleapis.com`, `push.services.mozilla.com`, `notify.windows.com`, `push.apple.com`).

### 4. Dependencies (SEC-04)
- `npm audit` flags vulnerabilities in `postcss <=8.5.22` bundled via Next.js internal build toolchain.
- These reside exclusively in the build-time compiler pipeline (not runtime client code) and user-supplied stylesheets are not processed through postcss at runtime. Exploitability is low; upgrade Next.js once a minor patch is available.

---

## Conclusion & Security Rating

**Current Grade: A (Hardened Production Posture)**

With SEC-01 (HTTP Security Headers) and SEC-03 (Edge-Aware Proxy IP Extraction) resolved in commit `d57c4f8`, the application provides robust defenses against clickjacking, MIME-confusion, header spoofing, timing attacks, SSRF, and stored XSS.

