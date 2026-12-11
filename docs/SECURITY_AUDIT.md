# Security Audit Report: Atlas Library (UNILESA)

> Update, 11 December 2026: the shared rate-limit patch replaces the instance-local
> login limit described below. It also reserves comment attempts before AI moderation,
> including rejections, with a site-wide hourly attempt cap. Apply
> `migrations/shared-rate-limits.sql` before deploying this patch. These controls fail
> closed when the database limiter is unavailable. The remainder is a historical
> report, not a current deployment assessment.

**Date:** November 2026 (peer-reviewed, hardened, build-verified)
**Target:** Atlas Library — Verified Student Information System for UNILESA
**Scope:** Architecture, Authentication & Sessions, Database & Storage (Supabase PostgREST), Public API Endpoints, Admin Area, Input Validation & Moderation, Service Worker & PWA, and Dependencies.

---

## Executive Summary

Atlas Library maintains a **strong defensive posture for a university information service running on Vercel and Supabase free tiers**. Two earlier claims in this report were overstated and have been corrected: `dangerouslySetInnerHTML` was *not* absent, and the CSP was *not* complete. Both are now genuinely fixed in code, and the fix has been confirmed against a production build rather than inferred from the source.

- **JSON-LD script breakout neutralized:** unescaped `JSON.stringify` inside `dangerouslySetInnerHTML` on `app/guides/[slug]/page.tsx` now escapes `<` as `\u003c`.
- **Content Security Policy active:** served on every route, with `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, and `script-src-attr 'none'`. `'unsafe-eval'` is limited to development builds.
- **Magic-byte upload verification:** `app/api/admin/upload/route.ts` inspects the real bytes (PNG, JPEG, GIF, WebP) instead of trusting the browser's `Content-Type`.
- **Edge-managed IP extraction:** `lib/guard.ts` uses `x-real-ip` (set by Vercel's edge) before falling back to `x-forwarded-for`, and the non-standard `x-vercel-ip` was removed.
- **Database isolation:** RLS is enabled on all 7 tables with zero public policies; the service-role key never leaves the server.
- **Constant-time crypto and CSRF resistance:** admin cookies are `httpOnly`, `sameSite: 'strict'`, `secure` in production, and HMAC-signed with constant-time comparison.
- **No framework banner:** `poweredByHeader: false` removes `X-Powered-By: Next.js`.

This is **not** a claim of complete injection protection. See [Residual risks](#residual-risks-and-trade-offs): the script policy deliberately allows inline scripts in order to preserve static/ISR rendering.

---

## Vulnerability & Hardening Status Matrix

| ID | Category | Issue | Severity | Status |
| :--- | :--- | :--- | :---: | :---: |
| **SEC-01** | Network / Headers | Missing security headers and CSP | **Medium** | **RESOLVED** |
| **SEC-02** | Stored XSS | Unescaped JSON-LD in `dangerouslySetInnerHTML` | **Medium** | **RESOLVED** |
| **SEC-03** | File Uploads | Upload route trusted browser `Content-Type` only | **Low** | **RESOLVED** |
| **SEC-04** | Network / Auth | Proxy IP spoofing and rate-limit bypass | **Low** | **RESOLVED** |
| **SEC-05** | Authentication | Serverless admin login rate limiting (in-memory) | **Low** | Accepted risk (documented) |
| **SEC-06** | Dependencies | Build-time `postcss` advisories (GHSA-qx2v-qp2m-jg93) | **Low** | Upstream note |
| **SEC-07** | Info disclosure | `X-Powered-By: Next.js` in production | **Info** | **RESOLVED** |

---

## Hardening Implementations

### 1. JSON-LD XSS sanitization (SEC-02) — RESOLVED

- **Location:** `app/guides/[slug]/page.tsx`
- **Mechanism:** `dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}` does not escape HTML. A guide containing `</script><script>…` could break out of the JSON-LD block and execute.
- **Remediation:** `JSON.stringify(jsonLd).replace(/</g, '\\u003c')`. Escaping `<` is sufficient here: `&` and `>` are not special inside a script element, and the payload is parsed as JSON, not JavaScript.

### 2. Content Security Policy and headers (SEC-01, SEC-07) — RESOLVED

- **Location:** `next.config.mjs`
- **Policy served in production:**
  ```
  default-src 'self';
  script-src 'self' 'unsafe-inline';
  script-src-attr 'none';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: https:;
  font-src 'self';
  connect-src 'self' https:;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none'
  ```
- `'unsafe-eval'` is appended only when `NODE_ENV !== 'production'` (webpack dev source maps). Production builds exclude it.
- `script-src-attr 'none'` blocks inline event handlers (`onclick=`, `onerror=`, …) while still permitting the inline bootstrap scripts the App Router needs. The production build contains **zero** inline handler attributes, so this breaks nothing.
- Additional headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- `poweredByHeader: false` removes `X-Powered-By`.
- What this buys: clickjacking is closed (`frame-ancestors` + `X-Frame-Options`), injected `<base>` tags cannot rewrite relative URLs, injected forms cannot post to third parties, and plugin/object embedding is disabled.
- What it does **not** buy: protection against injected inline scripts, because `script-src` includes `'unsafe-inline'`.

### 3. File upload magic-byte verification (SEC-03) — RESOLVED

- **Location:** `app/api/admin/upload/route.ts`
- **Implementation:** `detectImageType` checks the leading bytes for PNG (`89 50 4E 47 0D 0A 1A 0A`), JPEG (`FF D8 FF`), GIF (`GIF87a`/`GIF89a`) and WebP (`RIFF` … `WEBP`). Uploads are rejected with HTTP 400 when the payload does not match the declared MIME type. Storage paths use `crypto.randomUUID()`.
- **Limitation:** this validates the container header, not that the image decodes. A truncated or polyglot file with a valid header can still be stored; it is served with a fixed image content type from a separate storage origin, so it is not executed.

### 4. Edge proxy IP extraction (SEC-04) — RESOLVED

- **Location:** `lib/guard.ts`, used uniformly by comments, reports, feedback, search-miss and push routes.
- **Implementation:** `x-real-ip` first (overwritten by Vercel's edge router), then the first entry of `x-forwarded-for`, then `'unknown'`. The non-standard `x-vercel-ip` was removed.
- **Verification still recommended:** confirm on the deployed URL that a client-supplied `x-real-ip` is overwritten. This cannot be tested from a local build.

---

## Verification evidence

Run after the hardening commit, on the production build:

| Check | Result |
| :--- | :--- |
| `npx tsc --noEmit` | Pass, no output |
| `npm test` | 22 / 22 pass |
| `npm run build` | Pass, 18 prerendered pages |
| CSP present on `/`, guide pages and `/sw.js` | Pass (identical header) |
| `'unsafe-eval'` in production header | Absent |
| `script-src-attr 'none'` in production header | Present |
| `X-Powered-By` in production header | Absent |
| Inline event handlers in built HTML | 0 across all 18 pages |
| External `<script src>` / stylesheet origins | 0 (all self-hosted) |
| Mixed content (`http://` resources) | 0 |
| ISR still working under CSP | Pass (`x-nextjs-cache: HIT`, `x-nextjs-prerender: 1`, `s-maxage=300`) |

---

## Residual risks and trade-offs

1. **`script-src 'unsafe-inline'` gives no XSS mitigation from the script policy.** This is deliberate: the App Router emits 10–24 inline scripts per page, and a nonce would require dynamic rendering, which would disable ISR and break the free-tier caching strategy. Compensating controls are React's escaping, the JSON-LD fix, and the absence of any other `dangerouslySetInnerHTML`. If the architecture ever moves to dynamic rendering, switch to a nonce-based policy. Note that `app/layout.tsx` has an inline theme script; if `'unsafe-inline'` is removed, that script needs a hash.
2. **`img-src` and `connect-src` still allow any `https:` origin.** This permits an injected script to send data out. Before the first guide uses uploaded images, narrow both to the Supabase project host.
3. **Admin login lockout is per serverless instance (SEC-05).** `blockedFor()` in `lib/rate.ts` uses an in-memory `Map`, so a distributed brute-force is not globally locked out. Constant-time dummy comparisons, an 800 ms delay on failure, and high-entropy editor passwords make it costly, but there is no alerting. Recommended next step: persist failed attempts in Supabase and notify on repeated failures.
4. **`IP_SALT` dependency.** `ipHash()` appends `process.env.IP_SALT ?? ''`. Admin sessions already require the salt to exist; production must set it, otherwise public submission hashes can be precomputed for IPv4 ranges.
5. **HSTS is not set in the application.** Vercel sends it on production deployments by default. Verify with `curl -I` on the deployed URL, and add it explicitly if the host ever changes.
6. **Build toolchain (`postcss`).** `npm audit` reports advisories in the `postcss` bundled inside Next.js. It runs only during `next build` and never processes untrusted runtime stylesheets, so practical exploitability is low. Upgrade Next.js when a patched minor is available.
7. **`/api/admin/*` is protected by a signed cookie and a table allowlist.** No rate limit exists on authenticated admin reads; that is acceptable for one or two editors but should be revisited if the number of editors grows.

---

## Audit limitations

This review covers source code, configuration and a production build. It does **not** include browser-based CSP violation monitoring, end-to-end tests of the student flows, dependency scanning beyond `npm audit`, load testing, or any attempt to exploit the deployment. The Supabase dashboard configuration (auth settings, storage bucket policies) was not inspected beyond `supabase.sql`.

---

## Final security rating

**Current grade: A− (strong defensive baseline, verified in build)**

JSON-LD escaping, an active CSP with attribute blocking, magic-byte upload validation, edge IP extraction, RLS with no public policies, constant-time session checks, and removal of the framework banner put this well above typical student-project security. The remaining deduction is the permissive script policy, which is a documented consequence of static rendering rather than an oversight.
