# Lychee

[![CI](https://github.com/kachicelestine/lychee/actions/workflows/ci.yml/badge.svg)](https://github.com/kachicelestine/lychee/actions/workflows/ci.yml)

A social-commerce marketplace: shoppable videos, live rooms and factory-direct prices on goods made in China, delivered to any country and paid in dollar stablecoins. Buyers' money is held in escrow and released to each shop when its parcel arrives.

One Next.js 16 app split into 16 bounded contexts, on PostgreSQL 18 through Drizzle ORM, with Zod at the edges and Vitest. ~62k lines of TypeScript, 50 migrations, 78 test files.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/architecture-dark.svg">
  <img alt="People reach one Next.js app over HTTPS. Inside it, routes and UI call a composition root that wires 16 bounded contexts. The app and a worker share PostgreSQL 18, which holds the escrow ledger, the outbox and job schedules. Blockchains, storage, live video and email sit behind ports." src="docs/architecture-light.svg" width="100%">
</picture>

- **[ARCHITECTURE.md](ARCHITECTURE.md)**: the layout, the dependency rule ESLint enforces, and 22 recorded decisions with their reasons.
- **[ROADMAP.md](ROADMAP.md)**: what's built, what's next.

## Where to look

The parts that are hard to get right, the mechanism behind each, and the test that holds it.

**Money moves once.** Escrow is a double-entry ledger. Every journal carries a reference naming its cause (`release:<order>:<shop>`, `refund:<order>:<shop>`, `payout:<id>`), unique in the database, and `postOnce` is `INSERT … ON CONFLICT DO NOTHING` with the entries in the same transaction. Every event handler can therefore run twice, in any order, and the books come out the same.\
[`DrizzleLedger`](src/modules/payments/infrastructure/drizzle-payments-repositories.ts) · [`escrow.ts`](src/modules/payments/application/escrow.ts) · tests: [Protect end to end](src/server/protect.integration.test.ts)

**Concurrency is tested where it can actually race.** The integration suite runs on in-memory Postgres, which executes one query at a time, so it can't catch a race. [`race.integration.test.ts`](src/server/race.integration.test.ts) fires the same request twelve times at once against a real Postgres, for each guarantee that depends on locking: one release per delivery, one payout per balance, one order per coupon, one charge per covered ad tap, one delivery per outbox event. It found a real bug: twelve overlapping payout requests for a shop's whole balance paid out eleven times, because the balance was read outside the transaction that debited it. The fix holds a per-account advisory lock for the read and the write ([decision 22](ARCHITECTURE.md#decisions)). CI runs it against a Postgres 18 service.

**Events are never lost and never sent for work that rolled back.** Use cases write domain events to `platform.outbox` in the same transaction as the change. Dispatchers claim rows with `FOR UPDATE SKIP LOCKED` under a lease, retry with exponential backoff, keep failures for inspection, and claim only the topics they handle, so an older instance mid-deploy can't swallow a newer event.\
[`outbox.ts`](src/shared/infrastructure/outbox.ts) · tests: [outbox and scheduler](src/shared/infrastructure/platform.integration.test.ts)

**Stablecoin payments without a payment processor.** Each invoice asks for its total plus a tag below one cent (1 to 9,999 base units), so a transfer of that exact amount to the treasury identifies the invoice, even when the buyer types the amount by hand. One `PaymentNetwork` port, three adapters: Base through JSON-RPC logs, Solana through finalized token balances, Tron through TronGrid. Development uses a simulated network with the same interface.\
[`invoice.ts`](src/modules/payments/domain/invoice.ts) · [`base-usdc-network.ts`](src/modules/payments/infrastructure/base-usdc-network.ts) · tests: [Base](src/modules/payments/infrastructure/base-usdc-network.test.ts), [Solana and Tron](src/modules/payments/infrastructure/solana-tron-networks.test.ts)

**One ranked feed, cut into cacheable pages.** Each video's engagement per view is smoothed toward the catalog's typical rate by a prior worth 200 views, so a video with 3 views and 2 likes can't outrank a proven one; that is multiplied by a freshness curve, and every fourth slot goes to the newest video still under 500 views, or nothing new could earn its way up. The ranking is deterministic, computed once a minute and shared, and pages are cut from it, so a cached page and the next one agree.\
[`ranking.ts`](src/modules/content/domain/ranking.ts) · tests: [ranking](src/modules/content/domain/ranking.test.ts)

**A one-second budget on a mid-range phone, and where it stands.** The target is first paint and largest paint within 1 s at Fast 4G with a 4x slower CPU, cold cache. Inlined CSS, photos served from the app's own origin (a second connection costs about 0.6 s on a slow network), images capped at 2x density, and less JavaScript, each choice measured before it stayed ([decision 13](ARCHITECTURE.md#decisions)). The home page paints in 0.74 s; largest paint is still over budget on every page measured ([numbers below](#performance)).

**Boundaries that hold.** Each context is domain → application → infrastructure, and modules reach each other only through their `index.ts`. ESLint fails CI when an import breaks the rule ([`eslint.config.mjs`](eslint.config.mjs)).

## Run it

Requirements: Node 24 and pnpm 12. No database setup is needed for development.

```bash
pnpm install
cp .env.example .env     # brand, database and payment settings
pnpm dev                 # http://localhost:3000
```

Sign in with any email. Without an email provider configured, the code is printed in the server log; set `AUTH_DEV_CODES=true` in `.env` to see it on screen instead. Wallet sign-in works with any browser wallet (MetaMask, Coinbase Wallet, Rabby) or a wallet app's built-in browser.

Without `DATABASE_URL`, `pnpm dev` runs an embedded Postgres in `.data/pglite`. It is migrated and seeded the first time it's used and kept between restarts; delete the folder to start over. Payments run in **simulated** mode: checkout opens a real invoice and the pay page has a "Simulate payment" button.

To use a Postgres server instead, set `DATABASE_URL` and run:

```bash
pnpm db:migrate          # apply migrations in drizzle/
pnpm db:seed             # load countries, exchange rates and the sample catalog
```

Run `pnpm db:migrate` again whenever a new migration lands in `drizzle/`. If the server is behind or empty, the app stops with an error naming the command to run.

## Scripts

| Command | What it does |
|---|---|
| `pnpm check` | Type-check, lint (including architecture boundaries) and run every test |
| `pnpm test` | Unit tests, plus integration tests against in-memory Postgres. With `RACE_DATABASE_URL` set to a Postgres server it may create databases on, the race tests run too |
| `pnpm build` | Production build |
| `pnpm preview` | Production build, then serve it on port 3000: how the app really performs |
| `pnpm perf [url] [paths…]` | Cold loads at Fast 4G with a 4x slower CPU on a phone screen, the way the budget is defined; median of five |
| `pnpm db:generate` | Generate a migration after changing a `schema.ts` |
| `pnpm db:migrate` / `pnpm db:seed` | Prepare a Postgres server |
| `pnpm db:studio` | Browse the database |
| `pnpm worker` | Background jobs in their own process (when the app runs with `JOBS=off`) |
| `pnpm build:ops` | Bundle migrate, seed and worker for the production image |
| `pnpm data:countries` | Rebuild the countries and exchange-rate seed from open datasets |

## Deploying

One free Oracle Cloud server behind Cloudflare, step by step: [deploy/README.md](deploy/README.md). On Vercel with Neon: [deploy/VERCEL.md](deploy/VERCEL.md).

## Performance

`pnpm dev` compiles each page the first time it's opened and ships unminified React, so it is several times slower than the real app; judge speed with `pnpm preview`. The budget is a first paint and largest paint within 1 s on a mid-range phone on 4G, and the choices behind it are in ARCHITECTURE.md (decision 13).

Measured on 21 December 2026 with `pnpm perf` against `pnpm preview` and the seeded catalog: headless Chrome, DevTools' Fast 4G preset, the CPU slowed 4x, a 412 × 823 phone screen, an empty cache every load; median of five loads.

| Page | First paint | Largest paint | JavaScript | Total transfer |
|---|---|---|---|---|
| Home feed `/` | 0.74 s | 1.15 s | 239 KB | 654 KB |
| Product `/p/hoodie-heavyweight` | 1.41 s | 1.42 s | 230 KB | 465 KB |
| Discover `/discover` | 1.14 s | 1.16 s | 190 KB | 818 KB |

Layout shift was 0 on all three. The budget is met for the home page's first paint and missed everywhere else. The inlined CSS has grown to 127 KB, and Next 16 copies it into the page's RSC data twice, so every HTML response is about 537 KB before compression. Serving it as a stylesheet instead was tested again and was slower on every page (first paint 0.87 s, 1.53 s and 1.50 s), so inlining stays. On the product and discover pages, first paint and largest paint land together: something holds back the first render, and finding it is the next performance task.

On Windows, excluding the project folder from Microsoft Defender (or using a Dev Drive) makes `pnpm dev` noticeably faster.

## Research

[docs/research](docs/research/README.md) covers how today's social-commerce and marketplace leaders work, how they scaled, what's free to run on (and the catches), and a stage-by-stage plan from a $0 server to multi-region infrastructure.

## Configuration

Everything is in `.env` (see `.env.example`). The brand (`NEXT_PUBLIC_BRAND_NAME`, `_SEAL`, `_TAGLINE`) is read from there, so renaming the product is a one-line change. Invalid settings stop the app at startup with a message naming the variable.

## Taking real payments

Set `AUTH_SECRET`, `RESEND_API_KEY` and `EMAIL_FROM` (sign-in codes are emailed, never shown), then `PAYMENTS_MODE=onchain`, a Base treasury address (`PAYMENTS_BASE_ADDRESS`), `PAYMENTS_BASE_CHAIN` and an RPC URL. Start on `base-sepolia` with test USDC. Read the "Risks to settle before launch" section of ARCHITECTURE.md first: accepting crypto for goods has licensing and compliance requirements that vary by country.
