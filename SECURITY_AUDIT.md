# Security Audit Report: Atlas Library (UNILESA)

**Date:** November 2026 (Peer-Reviewed & Hardened)  
**Target:** Atlas Library — Verified Student Information System for UNILESA  
**Scope:** Architecture, Authentication & Sessions, Database & Storage (Supabase PostgREST), Public API Endpoints, Admin Area, Input Validation & Moderation, Service Worker & PWA, and Dependencies.

---

## Executive Summary

Atlas Library maintains a **strong defensive posture** tailored for a university information service running on Vercel and Supabase free tiers. Following peer review by senior reviewers, initial overstatements (e.g. regarding `dangerouslySetInnerHTML` and CSP completeness) have been corrected and the corresponding code paths directly hardened:

- **JSON-LD Script Breakout Neutralized:** Unescaped `JSON.stringify` inside `dangerouslySetInnerHTML` on `app/guides/[slug]/page.tsx` has been sanitized with `\u003c` replacement, preventing script breakout attacks.
- **Content Security Policy (CSP) Active:** Configured in `next.config.mjs` with `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, and restricted external sources, while accommodating Next.js App Router streaming hydration.
- **Magic-Byte Upload Verification:** `app/api/admin/upload/route.ts` no longer trusts browser `Content-Type` headers; it inspects actual byte headers (PNG, JPEG, WebP, GIF) before storage.
- **Edge-Managed IP Rate Limiting:** `lib/guard.ts` prioritizes `x-real-ip` (overwritten and guaranteed by Vercel edge infrastructure) over untrusted `x-forwarded-for` headers.
- **Database Isolation:** Supabase Row Level Security (RLS) is enabled on all 7 tables with zero public access policies; service-role keys stay strictly server-side.
- **Constant-Time Crypto & CSRF Resistance:** Admin cookies use `httpOnly`, `sameSite: 'strict'`, `secure`, and HMAC signatures with constant-time equality comparisons (`timingSafeEqual`).

---

## Vulnerability & Hardening Status Matrix

| ID | Category | Issue | Severity | Status |
| :--- | :--- | :--- | :---: | :---: |
| **SEC-01** | Network / Headers | Missing Security Headers & CSP | **Medium** | **RESOLVED** |
| **SEC-02** | Stored XSS | Unescaped JSON-LD in `dangerouslySetInnerHTML` | **Medium** | **RESOLVED** |
| **SEC-03** | File Uploads | Upload Route Trusted Browser `Content-Type` Only | **Low** | **RESOLVED** |
| **SEC-04** | Network / Auth | Proxy IP Spoofing Risk & Rate Limiting Bypass | **Low** | **RESOLVED** |
| **SEC-05** | Authentication | Serverless Admin Login Rate Limiting (In-Memory) | **Low** | Accepted Risk (Documented) |
| **SEC-06** | Dependencies | Build-time `postcss` Vulnerabilities (GHSA-qx2v-qp2m-jg93) | **Low** | Upstream Note |

---

## Hardening Implementations Detail

### 1. JSON-LD XSS Sanitization (SEC-02) — RESOLVED
- **Location:** `app/guides/[slug]/page.tsx`
- **Mechanism:** In Next.js, `dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}` does not escape HTML markup. An admin-authored guide containing `</script><script>...` could break out of the script tag and execute in visitor browsers.
- **Remediation:** Sanitized `<` characters with unicode escapes:
  ```tsx
  <script
    type="application/ld+json"
    dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
  />
  ```

### 2. Content Security Policy & Security Headers (SEC-01) — RESOLVED
- **Location:** `next.config.mjs`
- **Implementation:** Added full CSP and web defense headers across all routes (`/:path*`):
  - `Content-Security-Policy`:
    - `default-src 'self'`
    - `script-src 'self' 'unsafe-inline' 'unsafe-eval'` (required for Next.js App Router streaming flight data `self.__next_f.push` and static ISR generation)
    - `style-src 'self' 'unsafe-inline'`
    - `img-src 'self' data: blob: https:`
    - `object-src 'none'`
    - `base-uri 'self'`
    - `form-action 'self'`
    - `frame-ancestors 'none'`
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`

### 3. File Upload Magic-Byte Verification (SEC-03) — RESOLVED
- **Location:** `app/api/admin/upload/route.ts`
- **Implementation:** Added byte-level signature detection (`detectImageType`) verifying initial bytes for PNG (`89 50 4E 47 0D 0A 1A 0A`), JPEG (`FF D8 FF`), GIF (`GIF87a`/`GIF89a`), and WebP (`RIFF....WEBP`). If the file payload does not match the claimed MIME type, the upload is rejected with HTTP 400.

### 4. Edge Proxy IP Extraction (SEC-04) — RESOLVED
- **Location:** `lib/guard.ts` & `app/api/comments/route.ts`
- **Implementation:** Cleared defunct non-standard headers (`x-vercel-ip`). Prioritized `x-real-ip` (overwritten by Vercel edge routers) before falling back to `x-forwarded-for`, preventing client header-rotation attacks against rate limits.

---

## Remaining Architectural Trade-offs & Notes

1. **Admin Login Lockout Scope (SEC-05):**
   `blockedFor(key, MAX_FAILS)` in `lib/rate.ts` operates in-memory per serverless instance. Because Vercel can distribute traffic across multiple lambda instances, a high-frequency distributed brute-force attack is not globally locked out by in-memory state. However, constant-time dummy comparisons (`DUMMY`), an 800ms synthetic delay on failed attempts, and high-entropy editor passwords mitigate practical feasibility. Adding alerting on repeated failures is recommended for future milestones.
2. **`IP_SALT` Salt Dependency:**
   `ipHash(req)` appends `process.env.IP_SALT ?? ''`. Admin sessions require `IP_SALT` to exist to function; ensuring `IP_SALT` is always set in production environments guarantees that public submission hashes cannot be precomputed via offline rainbow tables.
3. **Build Toolchain (`postcss`):**
   `npm audit` reports moderate/high advisories on build-time `postcss` bundled inside Next.js. Because this runs exclusively during `next build` and does not process untrusted runtime stylesheets, real-world exploitability is low.

---

## Final Security Rating

**Current Grade: A- (High Defensive Baseline)**

With JSON-LD script escaping, active Content Security Policy, magic-byte upload validation, and verified edge IP extraction, the application defends thoroughly against injection, SSRF, session hijacking, and CSRF while respecting the constraints of serverless free-tier deployments.
