# AI Checkbook — Build Milestones

Resume here if context resets. Each milestone is self-contained.

## STATUS KEY
- [ ] Not started
- [~] In progress
- [x] Complete

---

## M0 — Repo & Dependencies ✅
- [x] Next.js 16 scaffold exists
- [x] All required npm deps installed (supabase, anthropic, stripe, fontsource, zod, vitest, capacitor)
- [x] CLAUDE.md written to repo root
- [x] .env.local.example created (gitignored template)
- [x] Supabase CLI initialized (`supabase init`)
- [ ] GitHub repo created and pushed  ← YOU DO THIS
- [ ] Vercel linked  ← YOU DO THIS after GitHub

**Resume:** Run `gh repo create aicheckbook --private --source=. --remote=origin --push` then `vercel link`.

---

## M1 — Database Schema & Auth ✅ (local; needs Supabase project to deploy)
- [x] Migration: all tables with full schema (`supabase/migrations/20260621000000_initial_schema.sql`)
- [x] RLS policies on all user-owned tables
- [ ] Supabase generated types → `src/lib/supabase/types.ts`  ← after `supabase link`
- [x] Auth: magic link login page + callback route
- [x] Supabase client utils (browser + server + middleware)

**Resume:** Fill `.env.local`, then: `npx supabase link --project-ref $SUPABASE_PROJECT_REF && npx supabase db push && npx supabase gen types typescript --linked > src/lib/supabase/types.ts`

---

## M2 — Ledger Math (Pure, Tested) ✅
- [x] `src/lib/ledger/index.ts` pure functions: cleared, pending, projected, safe-to-spend
- [x] Vitest configured (`vitest.config.ts`)
- [x] 12 tests green (`npm run test`)

---

## M3 — Design System & Shell ✅
- [x] CSS variables from spec in `globals.css`
- [x] Fonts: Geist Sans, Geist Mono, Fraunces loaded via @fontsource
- [x] App shell (`AppShell.tsx`): top bar, account switcher, mobile tab bar
- [x] Ledger rail component (`LedgerRail.tsx`): Cleared · Pending · Projected · Safe-to-spend
- [x] Confirmation chip (`ConfirmChip.tsx`)
- [x] Register table (`RegisterTable.tsx`)

---

## M4 — Core Chat Capture Loop (WS1) ✅
- [x] `/api/chat` route: Haiku tool use → capture_transaction → ConfirmChip
- [x] Prompt caching on system prompt + tool definitions
- [x] Conversational query tools (query_balance, query_transactions)
- [ ] Edit / delete / reconcile flows
- [ ] Chat thread UI component

**Resume:** `src/app/api/chat/route.ts` + `src/lib/ai/`

---

## M5 — Stripe & Usage Gating ✅
- [x] Stripe product + price seeded via `scripts/seed-stripe.ts` (run `npm run seed:stripe`)
- [x] `/api/stripe/checkout` — creates Checkout Session, redirects user
- [x] `/api/stripe/portal` — Stripe billing portal for Pro users to manage/cancel
- [x] `/api/stripe/webhook` — sets `users.plan` on subscription events
- [x] Usage cap-ladder in `src/lib/ai/usage.ts` (Haiku at $2, pause at $3)
- [x] Account page: plan display, upgrade CTA, AI usage this month, coaching status, portal link

**To activate:** Fill `.env.local`, run `npm run seed:stripe`, paste `STRIPE_PRO_PRICE_ID` back into `.env.local`. Configure webhook in Stripe dashboard → `POST /api/stripe/webhook`.

---

## M6 — Multi-Path Capture (WS2) ✅
- [x] `src/lib/import/detect.ts` — format detection (OFX/QFX/CSV by extension + content sniff)
- [x] `src/lib/import/ofx.ts` — OFX/QFX parser (SGML + XML variants)
- [x] `src/lib/import/csv.ts` — CSV parser (RFC 4180, quoted fields, debit/credit or signed amount)
- [x] `src/lib/import/ai-map.ts` — Haiku AI column-mapping with heuristic fallback
- [x] `src/lib/import/dedup.ts` — FITID exact match + fuzzy (amount ± $0.01, date ±3d, payee prefix)
- [x] `/api/import` POST (parse + preview) + PUT (commit batch)
- [x] `/api/receipt` — image upload to Supabase Storage + Haiku vision extraction → ConfirmChip
- [x] `ImportModal.tsx` — drag-drop / file-pick UI with preview table, row select, commit
- [x] ChatScreen composer: 📎 import + 📷 receipt buttons wired in
- [x] 19 new tests (31 total), all green

**Note:** Supabase Storage bucket "receipts" must exist (create in dashboard or via migration) before receipt upload works.

---

## M7 — Insights & Trust (WS3) ✅
- [x] `src/lib/analytics/index.ts` — pure analytics: spendingByMonth, incomeByMonth, detectRecurring, detectAnomalies (z-score), forecastMonths, auditSubscriptions, upcomingBills
- [x] `GET /api/insights` — loads all analytics + optional Sonnet narration (respects usage tier)
- [x] `POST /api/insights` — triggers weekly review Batch API job, returns batchId
- [x] `src/lib/ai/weekly-review.ts` — Batch API helpers: buildBatchRequest, submitWeeklyReviewBatch, pollWeeklyReviewBatch
- [x] `GET /api/export?format=csv|txt` — transaction export (CSV + printable register)
- [x] `POST /api/explain` — "explain this number" Sonnet narration for any balance or transaction
- [x] `InsightsScreen.tsx` — full insights UI: narration, hero stats, anomalies, upcoming bills, subscription audit, 3-month forecast, spending bars, export links
- [x] 12 new analytics tests (43 total), all green

**Resume:** All done. Next: M8 (proactive coaching) or M9 (mobile).

---

## M8 — Proactive Coaching (WS4) ✅
- [x] `src/lib/ai/coaching.ts` — getProactiveMoment (heuristic trigger → Sonnet/Haiku), findCheaperAlternative (Anthropic web_search tool use), resolvePartnerOffer, PARTNER_OFFERS table
- [x] `POST /api/coaching` — post-commit moment endpoint; persists to insights table
- [x] `POST /api/coaching/cheaper` — find-cheaper research endpoint (respects usage tier)
- [x] ChatScreen wired: fires coaching moment non-blocking after every commit; shows result in thread
- [x] InsightsScreen: "Find cheaper" button per subscription → `FindCheaperCard.tsx`
- [x] `FindCheaperCard.tsx` — loads suggestion + saving estimate + partner offer card with affiliate link
- [x] Partner offer table: Mint Mobile, Ting Mobile, Spotify Student, Netflix Standard with Ads
- [x] 4 new tests (47 total), all green

---

## M9 — Mobile & Launch (WS5) ✅
- [x] Capacitor iOS + Android configured (`npx cap add ios`, `npx cap add android` done)
- [x] `capacitor.config.ts` — appId `com.aicheckbook.app`, live server URL, SplashScreen/StatusBar/Keyboard plugins
- [x] `npm run cap:sync` / `cap:ios` / `cap:android` scripts in package.json
- [x] Onboarding flow (`OnboardingScreen.tsx`) — overlay with 3 entry chips for new users; auto-detected via transaction count
- [x] Empty states (`EmptyState.tsx`) — reusable component for register, insights, any zero-state
- [x] App icon SVG in `public/icon.svg`; `scripts/gen-assets.ts` generates all iOS/Android/PWA sizes (run `npm run gen:assets` after `npm install -D sharp`)
- [x] `SMOKE_TEST.md` — 11-section production smoke test covering auth, onboarding, chat, import, receipt, insights, Stripe, usage gating, mobile, and security
- [x] Build clean, 47/47 tests green

**Deploy checklist:**
1. Fill `.env.local` from `.env.local.example`
2. `gh repo create aicheckbook --private --source=. --remote=origin --push`
3. `vercel link` + `vercel env pull`
4. `npx supabase link --project-ref $SUPABASE_PROJECT_REF`
5. `npx supabase db push`
6. `npx supabase gen types typescript --linked > src/lib/supabase/types.ts`
7. Create "receipts" bucket in Supabase dashboard (private, authenticated RLS)
8. `npm run seed:stripe` → paste `STRIPE_PRO_PRICE_ID` into Vercel env
9. Configure Stripe webhook → `POST https://aicheckbook.com/api/stripe/webhook`
10. `npm install -D sharp && npm run gen:assets` → commit generated icons
11. `npx cap sync` and test on iOS/Android simulator
12. Run `SMOKE_TEST.md` end-to-end

---

## BUILD NOTES

### Dep list (M0)
```
@supabase/supabase-js @supabase/ssr @anthropic-ai/sdk stripe
@fontsource/geist-sans @fontsource/geist-mono @fontsource/fraunces
zod vitest @vitest/coverage-v8 @types/stripe
```

### Model routing
- Haiku 4.5 (`claude-haiku-4-5-20251001`): intent classify, extraction, CSV mapping
- Sonnet 4.6 (`claude-sonnet-4-6`): coaching, insight narration

### Key invariants (never break)
1. LLM never computes money — only `lib/ledger` does
2. Confirm chip before every ledger write
3. RLS on every user-owned table
4. Secrets server-only; never `NEXT_PUBLIC_` for Anthropic/Supabase service role
5. Balances computed, never stored
