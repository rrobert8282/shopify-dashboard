# Shopify Dashboard

A full-stack, customizable ecommerce dashboard built on Next.js and
the Shopify Admin GraphQL API. Users build their own dashboard from a
catalog of widgets — live store metrics, product/order/customer
lists, and action widgets that create, edit, and delete real Shopify
resources — all persisted per-user, drag-to-reorder, themeable, and
configurable.

**Live demo:** https://shopify-dashboard-demo.vercel.app

## Demo access

This deployment runs against a dedicated, disposable Shopify
development store containing only synthetic data. Signup is
disabled; there's a single shared demo account — feel free to use it:

- **Dashboard login** — Email: `demo@example.com` / Password: `luxDIhNElTj3WJvnhdiVqc2dIFcPytDf`
- **Shopify storefront preview** — visit
  `https://testing-dashboard-gqnemeft.myshopify.com` and enter
  password `rrobert8282` to watch products and collections appear
  live as they're created through the dashboard, with no admin
  access.

Create, edit, and delete products/collections/orders/customers freely
— a "Reset demo data" button in the header clears anything created
through the dashboard, and mutations are rate-limited (5 per minute
per user) to keep things sane on a public demo.

## Tech stack

- **Framework:** Next.js 16 (App Router), TypeScript
- **Styling:** Tailwind CSS, persistent light/dark theme
- **Database:** PostgreSQL (Neon) via Prisma
- **Auth:** Auth.js (Credentials provider), bcrypt password hashing
- **Data fetching:** TanStack Query
- **Drag & drop:** dnd-kit
- **Testing:** Vitest unit tests, plus Playwright API contract and UI
  specs against a local Postgres and a fake Shopify store
- **CI:** GitHub Actions (lint, typecheck, unit tests, build, and
  Playwright on every push)
- **Integration:** Shopify Admin GraphQL API, with short-lived
  client-credentials access tokens — auto-acquired, cached, and
  refreshed server-side, never a long-lived static token
- **Hosting:** Vercel (app) + Neon (database)

## Features

**Read widgets** (live Shopify data, server-side cached, per-widget
configurable date ranges/row limits):
- Revenue (configurable 7/30/90-day window, fully paginated)
- Order count, customer count
- Recent orders
- Top products (fully paginated, all-time ranking)

**Action widgets** (write to Shopify, logged for demo cleanup):
- Create product (title, price, stock — orchestrates product
  creation, variant pricing, and inventory activation)
- Edit product (dropdown of existing products; update or delete)
- Create / edit collection, including manual product membership
- Create order (as a Shopify draft order, with optional customer
  linking)
- Create customer

Created products and collections are automatically published to the
Shopify Online Store sales channel, so they're visible on the real
storefront, not just inside the Admin API.

**Dashboard customization:**
- Drag-to-reorder within grouped sections (metrics / lists / actions)
- Per-widget configuration (persisted per user)
- Light/dark theme (persisted, no flash on load)
- Add/remove widgets from a picker; layout persists across sessions

## Project structure

```
src/
  app/       Routes only: pages and API route handlers
  client/    Browser code: api calls, hooks, components
  server/    Backend code: auth, HTTP helpers, services, Shopify, widgets
  shared/    Widget catalog, settings, and types used by both sides
prisma/      Schema, migrations, and seed
e2e/         Playwright specs and their local test environment
```

`client` and `server` never import each other; both may import
`shared`. ESLint and `server-only` enforce this.

## Architecture notes

- A request flows from a route in `src/app/api` through a wrapper in
  `src/server/http/routes.ts` (session, rate limit, error mapping) to a
  service in `src/server/services`.
- Widgets are listed in `src/shared/widgets/catalog.ts`. Read widgets
  have a loader in `src/server/widgets/loaders`; create widgets have
  form fields in `src/shared/widgets/action-fields.ts` and an action in
  `src/server/widgets/actions.ts`. Neither needs a new route.
- Shopify errors are typed (`src/server/shopify/errors.ts`) and mapped
  to stable HTTP responses, distinguishing rate limits, auth failures,
  and network issues instead of one generic error.
- A short-lived in-memory server cache sits in front of Shopify reads
  (60s TTL, keyed by widget + config), since every user shares one
  underlying store's data.
- Mutations are rate-limited via a Postgres-backed counter
  (`src/server/rate-limit.ts`), not in-memory state — necessary since
  Vercel serverless functions don't share memory across invocations.

## Local development setup

```bash
git clone <this-repo>
cd shopify-dashboard
npm install
```

Copy `.env.example` to `.env` and fill in:

| Variable | Description |
|---|---|
| `DATABASE_URL` | Postgres connection string (Neon recommended) |
| `NEXTAUTH_SECRET` | Random secret for session signing (`npx auth secret`) |
| `NEXTAUTH_URL` | `http://localhost:3000` for local dev |
| `SHOPIFY_STORE_DOMAIN` | Your `*.myshopify.com` store domain |
| `SHOPIFY_CLIENT_ID` / `SHOPIFY_CLIENT_SECRET` | Custom app credentials (client-credentials token flow) |
| `SHOPIFY_API_VERSION` | e.g. `2026-07` |
| `NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN` | Public-facing store label shown in the header |
| `DISABLE_SIGNUP` / `NEXT_PUBLIC_DISABLE_SIGNUP` | Set `true` to lock signup for a public deployment |
| `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` | Only used by the seed script, if seeding a demo account |

Then:

```bash
npx prisma generate
npx prisma migrate dev
npx prisma db seed
npm run dev
```

## Testing

```bash
npm run test        # unit tests, once
npm run test:watch  # unit tests, watch mode
npm run test:e2e    # Playwright specs
```

The Playwright specs need no configuration. They build the app, start a
throwaway Postgres and a fake Shopify store, and block every other
external request. Install their browser once with
`npx playwright install chromium`.

## Deploying your own instance

This app is designed around a **single fixed Shopify store** as its
data source (not per-user OAuth connections). To deploy your own copy: fork this repo, provision your own Shopify Custom App
(Dev Dashboard → your store → Settings → Custom apps) and a Neon
Postgres database, then deploy to Vercel with the environment
variables listed above set as project secrets.
