# CLAUDE.md — operating rules for this repo

## Product-critical invariants (never violate)
1. The LLM NEVER computes money. All balances/totals come from `src/lib/ledger` (pure, tested).
   The model only extracts intent and narrates numbers passed to it as facts.
2. Confirm before commit: every captured transaction (chat/import/receipt/voice) returns a
   confirmation chip; nothing writes to the ledger without explicit user accept.
3. RLS on every user-owned table. A user can only ever access `auth.uid() = user_id` rows.
4. Secrets only in `.env.local` (gitignored) and Vercel env. `ANTHROPIC_API_KEY` and
   `SUPABASE_SERVICE_ROLE_KEY` are server-only — never in `NEXT_PUBLIC_*` or any client bundle.
5. Balances are computed, never stored as a column.

## Cost rules
- Haiku 4.5 (`claude-haiku-4-5-20251001`): intent classification, extraction, CSV column-mapping.
- Sonnet 4.6 (`claude-sonnet-4-6`): coaching/insight narration only.
- Always set `cache_control` on the system prompt + tool definitions.
- Weekly summaries go through the Batch API.
- Respect the usage cap ladder: ~$2 downshift coaching to Haiku; ~$3 pause coaching,
  keep logging always-on. Never show a raw token meter to users.

## Design
- Follow the design spec in the playbook and `aicheckbook-mockup.html` exactly.
- Money = Geist Mono (tabular). Assistant prose = Fraunces. Controls = Geist Sans.
- Colors only via CSS vars (`--ink`, `--paper`, `--panel`, `--rule`, `--green`, `--red`, `--tint`).
- Honor `prefers-reduced-motion`. WCAG AA contrast required.

## Workflow
- Work one milestone at a time (see MILESTONES.md); run `npm test` before commit.
- Conventional commits; open a PR per milestone; CI must pass.
- Never commit a failing build. Verify the deployed Vercel URL after merging to main.
- The build is tracked in MILESTONES.md — update checkboxes as work completes.
