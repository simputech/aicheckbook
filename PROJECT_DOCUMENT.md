# Checkbook Pro Project Document

## Product direction

Checkbook Pro starts as a calm, trustworthy digital check register for people who still think in terms of checkbooks, cleared balances, and what has not hit the bank yet. The MVP should stay sharply focused on confidence, speed, and clarity before broader personal-finance expansion.

## MVP goals

- Make it faster than paper to record day-to-day income and expenses
- Preserve the mental model of a traditional check register
- Show cleared, pending, ledger, and projected balances without confusion
- Give simple AI guidance that feels helpful instead of gimmicky
- Keep the architecture web-first while staying ready for App Store packaging

## Current scope

- Next.js 16 app with App Router
- Multi-account register
- Transaction entry with amount, payee, date, and cleared/pending toggle
- Income vs expense transaction classification
- Search and status filtering
- CSV export
- Local-first browser persistence
- Stripe payment-link entry point
- PWA metadata and icon
- Capacitor config for iOS shell work

## Near-term roadmap

1. Harden the data model with edit, delete, and reconcile flows.
2. Move persistence from `localStorage` to authenticated cloud sync.
3. Replace heuristic AI messaging with account-aware model-backed coaching.
4. Add recurring transactions, reminders, and category summaries.
5. Build subscription gating and entitlements beyond a simple payment-link redirect.
6. Add onboarding, import flows, and empty-state education for new users.
7. Package and validate the iOS experience with real device testing.

## Technical backlog

- Add automated tests for balance math and transaction filtering
- Add transaction editing and deletion
- Add optimistic cloud persistence strategy
- Add offline-first conflict handling
- Add secure auth and account sync
- Add analytics and subscription conversion tracking
- Add polished app icons, splash screens, and App Store assets

## Open launch gaps

- No backend persistence yet
- No authentication or multi-device sync
- Subscription uses a placeholder payment link until a real Stripe link is configured
- AI features are deterministic heuristics today, not model-powered personalization
- No automated test suite yet
