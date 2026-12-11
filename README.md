# Atlas Library

Independent student guides for the University of Ilesa, with official sources, updates, comments and editorial tools.

## Getting started

See [setup instructions](docs/SETUP.md) and `.env.example`. Keep credentials in local environment files; never commit them.

```sh
npm ci
npm run dev
```

## Project structure

| Directory | Contents |
| --- | --- |
| `app/` | Next.js pages, layouts and API routes |
| `components/atlas/` | Public-facing components and shared editorial UI |
| `components/ui/` | Reusable UI primitives |
| `components/AdminApp.tsx` | Admin interface |
| `components/Comments.tsx` | Student comment threads |
| `lib/` | Data access, validation, authentication and shared logic |
| `public/` | Static assets, app icons and service worker |
| `scripts/` | Tests, icon generation and link checking |
| `migrations/` | Incremental database migrations |
| `docs/` | Setup and security documentation |
| `docs/archive/` | Historical handoffs; not current setup instructions |

`supabase.sql` is the main database setup script. `.next*`, `node_modules` and `.tmp-test` are local/generated directories, not application source. `.tmp-test` contains previous test scripts and screenshots retained as development references.

## Checks

```sh
npm test
npx tsc --noEmit
npm run build
```

## Services and behaviour

- Next.js, React, TypeScript, Tailwind CSS and Radix UI.
- Supabase stores guides, updates, comments, reports and push subscriptions.
- Groq assists with guide drafts and comment moderation; editors review suggestions before saving.
- Cloudflare Turnstile protects public submissions.
- Web Push uses VAPID configuration and the service worker. Settings includes a device-only test.
- Public pages use caching and periodic refresh checks; admin writes invalidate relevant content caches.
- Scheduled publishing requires a separately configured scheduler. It is not enabled simply by deploying the endpoint.

The optional Ask Atlas link points to a separate application. This repository does not implement that chatbot.

## Documentation

- [Setup](docs/SETUP.md)
- [Security audit and known limitations](docs/SECURITY_AUDIT.md) — a historical assessment, not a current security guarantee.
- [Historical handoffs](docs/archive/)

Live: https://atlas-library-henna.vercel.app
