# Checkbook Pro

Checkbook Pro is a web-first digital checkbook and running register built as an MVP in Next.js 16. It focuses on fast transaction entry, multi-account balance tracking, local-first persistence, and a lightweight AI cash-flow coach that helps users understand what is coming next.

## Current MVP

- Multiple accounts with separate opening balances
- Transactions with running balances
- Cleared vs pending balance math
- Search and filter controls
- CSV export
- `localStorage` persistence
- `$0.99/month` subscription entry point via `POST /api/subscribe`
- PWA manifest and install-ready metadata
- Capacitor configuration for iPhone packaging
- AI product layer:
  - AI cash-flow coach
  - 30-day projected balance
  - Savings recommendations
  - Pending cash-flow warnings

## Production domain

The intended production site is [https://aicheckbook.com](https://aicheckbook.com).

Domain-specific settings currently live in:

- `src/app/layout.tsx` via `metadataBase`
- `.env.example` via `CAPACITOR_SERVER_URL`
- `capacitor.config.ts` as the Capacitor server fallback

## Local development

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Environment

Create a local `.env.local` with:

```bash
STRIPE_PAYMENT_LINK_URL=https://buy.stripe.com/your-real-payment-link
CAPACITOR_SERVER_URL=https://aicheckbook.com
```

## Validation

```bash
npm run typecheck
npm run lint
npm run build
```

## Deployment notes

- Set the production app URL to `https://aicheckbook.com`
- Add a real Stripe payment link before launch
- If you use Capacitor live reload during device testing, temporarily override `CAPACITOR_SERVER_URL` to your reachable dev URL
