# Production Smoke Test

Run this after every deploy to main / after `vercel --prod`.

## 0 — Prerequisites
- [ ] `.env.local` fully populated (see `.env.local.example`)
- [ ] `npx supabase db push` run against the linked project
- [ ] Stripe webhook endpoint configured in Stripe dashboard → `POST https://aicheckbook.com/api/stripe/webhook`
- [ ] Supabase Storage bucket "receipts" exists (public: false, RLS: authenticated read/write own objects)

---

## 1 — Auth
- [ ] `/login` renders (magic link form visible)
- [ ] Submit email → "Check your email" confirmation appears
- [ ] Click magic link in email → redirected to `/` (chat home)
- [ ] Refreshing page stays logged in
- [ ] Sign out → redirected to `/login`, protected routes redirect back to `/login`

## 2 — Onboarding (new account)
- [ ] First login shows onboarding overlay with three entry chips
- [ ] "Tell me what you spent" chip closes overlay and focuses composer
- [ ] "Upload a statement" chip opens ImportModal
- [ ] "Snap a receipt" chip triggers file picker

## 3 — Chat Capture
- [ ] Type "coffee $4.50 this morning" → AI returns a ConfirmChip
- [ ] Chip shows correct amount ($4.50), direction (out), payee
- [ ] Press **Save** → chip disappears, LedgerRail updates, no page reload lag
- [ ] Press **Cancel** → chip dismissed, nothing written to DB
- [ ] Type "what's my safe-to-spend?" → narrated balance response (no raw number recompute)
- [ ] Coaching moment appears below saved transaction (within ~3s)

## 4 — Register
- [ ] `/register` shows transaction just added
- [ ] Search by payee name filters results
- [ ] Toggle cleared ✓ / ○ — change persists on reload
- [ ] Delete button removes row immediately

## 5 — Import
- [ ] Click 📎 → ImportModal opens
- [ ] Drag a CSV file → format badge shows "CSV", preview table renders
- [ ] Drag an OFX/QFX file → format badge shows "OFX/QFX", preview renders
- [ ] Duplicate rows (re-upload same file) → dupe count badge appears, dupes unchecked
- [ ] Press "Import X transactions" → rows appear in register

## 6 — Receipt
- [ ] Click 📷 → camera/file picker opens
- [ ] Pick a receipt photo → "Extracting…" indicator → ConfirmChip with extracted data
- [ ] Save → appears in register with `receipt_url` (visible in Supabase dashboard)

## 7 — Insights
- [ ] `/insights` loads without error (may show empty-state cards if <2 months data)
- [ ] Narration card renders Fraunces serif text
- [ ] Export CSV → file downloads, opens in Excel/Numbers
- [ ] Export TXT → printable register text file downloads
- [ ] "Find cheaper" button on a subscription → FindCheaperCard renders suggestion

## 8 — Stripe / Account
- [ ] `/account` shows current plan (Free)
- [ ] "Upgrade to Pro" → Stripe Checkout page loads in test mode
- [ ] Complete test payment (card 4242 4242 4242 4242) → webhook fires → plan shows "Pro" in `/account`
- [ ] "Manage subscription" → Stripe Customer Portal loads
- [ ] Cancel from portal → webhook fires → plan reverts to "Free"

## 9 — Usage Gating
- [ ] Inspect `usage` table in Supabase: cost_usd increments per chat message
- [ ] (Staging only) Set `cost_usd = 2.50` → chat returns Haiku-only response (no Sonnet narration)
- [ ] Set `cost_usd = 3.10` → chat returns "coaching paused" message, logging still works

## 10 — Mobile (after `npx cap sync`)
- [ ] iOS Simulator: app loads live web URL in WKWebView
- [ ] Splash screen appears for ~1.2s then hides
- [ ] Status bar style matches (dark text on light background)
- [ ] Keyboard push-up doesn't cover composer input
- [ ] File picker works for CSV import
- [ ] Camera permission prompt appears for receipt snap (iOS Settings → AI Checkbook → Camera)

## 11 — Security Checks
- [ ] `ANTHROPIC_API_KEY` not present in any client JS bundle (`grep -r "sk-ant" .next/static/`)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` not in client bundle
- [ ] Direct fetch to `/api/transactions` without session cookie → 401
- [ ] Attempt to read another user's transactions by guessing UUID → 0 rows (RLS)

---

## Sign-off
Date: ___________  
Deployed URL: ___________  
Tested by: ___________  
All checks: [ ] PASS  [ ] FAIL (see notes below)

Notes:
