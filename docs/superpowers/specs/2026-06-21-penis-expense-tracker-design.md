# PENIS — Personal Expense Navigation Intelligence System

**Design spec** · 2026-06-21

A single-user, mobile-first expense tracker with envelope budgeting, a Telegram bot
for logging and queries, and Claude-powered summaries, alerts, and insights.

---

## 1. Goals & non-goals

### Goals (MVP through Phase 3)
- Track all spending against an **envelope budget** derived from monthly take-home pay.
- Log expenses from **two surfaces**: the mobile web app and a **Telegram bot**.
- Tell the user, proactively, **when to stop using their free-spending money** before payday.
- Use **Claude** for natural-language entry, report summaries, conversational queries, and anomaly insights.

### Future goals (architected for now, built later)
- **Multi-user.** The app will eventually let any individual track their own expenses, fully
  isolated from other users. We build the data model for this from day one — every row carries a
  `user_id` and Supabase **Row-Level Security (RLS)** isolates each user's data — even though only
  the owner uses it during Phase 1. This avoids a painful later refactor. See §11.
- **Borrowing between envelopes.** When an envelope is overspent, the deficit can be covered from a
  fallback envelope (e.g. Free pool overspends → eats into Savings), tracked explicitly. In scope
  as a later phase; the data model must not preclude it (pools may go negative). See §2 and §9.
- **Variable salary.** Take-home pay will change over time. Allocations are **per-cycle and fully
  editable** at payday (pre-filled from `settings` defaults), so any future salary is accommodated.
- **Receipt scanning / OCR.** A planned add-on for capturing expenses from a photo. Not in the
  first three phases.

### Non-goals (explicitly out of scope)
- Bank/account syncing or transaction import — deliberately avoided; it would mean handling other
  companies' / banks' data and the privacy/compliance burden that comes with it.
- Multi-currency. Currency is fixed to **RM** for now (stored in `settings` as a single value).

---

## 2. Money model (the core)

Take-home pay: **RM 3900 / month**. On each payday the user logs "salary in", which opens a
new **cycle** and allocates:

| Envelope | Amount | Behavior |
|---|---|---|
| Savings + Investment | 2000 | **Set aside** — recorded, but excluded from at-risk warnings. Don't spend. |
| Fixed expenses | 930 | Committed bills. Drawn down by `fixed` expenses. |
| Free spending | 970 | **Shared pool.** Food / Wants / Other all draw from it. The number that matters. |

Default allocations (2000 / 930 / 970) come from `settings`. At payday the user can **edit every
field** — salary amount and all three allocations — pre-filled from those defaults. This is how
**variable salary** is handled: when pay changes, the user simply edits the allocations for that
cycle (and may update the defaults in `settings`). There is no rigid rule about which envelope
absorbs a salary change; the allocations are whatever the user confirms for the cycle.

**The one number that drives all warnings:**
```
free_remaining = free_alloc − Σ(amount where category ∈ {food, wants, other} in active cycle)
```

Cycles are **manual**: the budget resets only when the user logs payday, which handles irregular
pay dates. There is at most one `active` cycle per user at a time; logging a new payday closes the
previous cycle (`status = closed`).

**Borrowing (later phase).** Envelopes are allowed to go negative — the math never blocks an
overspend. When the free pool goes negative, that deficit is conceptually **borrowed** from a
configurable fallback envelope (default: Savings). In the borrowing phase this is surfaced
explicitly (dashboard shows "RM X borrowed from Savings" and reports/alerts mention it) and may be
recorded in a `transfers` table for auditability. Until that phase, a negative free pool is simply
displayed as overspent; nothing in the schema needs to change to add borrowing later.

---

## 3. Architecture

**Approach A — one Next.js app on Vercel; Supabase as database.**

```
Telegram  ──webhook──▶  Next.js route handler ─┐
Mobile web (PWA)  ──▶  Next.js UI + actions  ──┼──▶  lib/ (domain + data access)  ──▶  Supabase
Vercel Cron  ──────▶  Next.js cron handlers  ─┘                │
                                                               └──▶  lib/ai (Claude) ──▶ Anthropic API
```

- One TypeScript codebase, one Vercel deploy.
- Supabase = Postgres database (+ Auth). No Supabase Edge Functions.
- Vercel Cron = scheduled daily/weekly reports.
- All free-tier: Vercel, Supabase, Anthropic (pay-as-you-go, low volume).

> **Implementation note:** This repo uses **Next.js 16.2.9**, which has breaking changes vs. older
> versions. Per `AGENTS.md`, the relevant guide under `node_modules/next/dist/docs/` MUST be read
> before writing routing, route-handler, server-action, or config code.

---

## 4. Data model (Supabase / Postgres)

**Multi-user from day one.** Every table carries a `user_id uuid` referencing `auth.users`.
Supabase **RLS policies** restrict every row to `auth.uid() = user_id`, so the database itself
guarantees isolation. During Phase 1 there is exactly one user (the owner), but no schema or query
changes are needed to onboard more users later — only a sign-up flow (§11).

### `settings` (one row **per user**)
| column | type | notes |
|---|---|---|
| user_id | uuid PK, FK → auth.users | one settings row per user |
| currency | text | `'RM'` |
| default_salary | numeric | 3900 |
| default_savings_alloc | numeric | 2000 |
| default_fixed_alloc | numeric | 930 |
| default_free_alloc | numeric | 970 |
| telegram_chat_id | text | whitelist; only this chat may use the bot |
| alert_thresholds | int[] | e.g. `{75, 90}` (percent of free pool used) |
| daily_report_hour | int | local hour, e.g. 21 |

### `cycles`
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → auth.users | RLS-scoped; one `active` cycle per user |
| started_at | timestamptz | when payday was logged |
| ended_at | timestamptz null | set when closed |
| salary_amount | numeric | |
| savings_alloc | numeric | |
| fixed_alloc | numeric | |
| free_alloc | numeric | |
| status | text | `active` \| `closed` |
| alerts_fired | int[] | thresholds already alerted this cycle (avoid duplicate warnings) |

### `expenses`
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → auth.users | RLS-scoped |
| cycle_id | uuid FK → cycles | |
| amount | numeric | > 0 |
| category | text | `savings` \| `fixed` \| `food` \| `wants` \| `other` |
| note | text null | |
| source | text | `web` \| `telegram` |
| created_at | timestamptz | |

Derived values (free_remaining, fixed_remaining, % used, days into cycle) are **computed**, not
stored — except `cycles.alerts_fired`, which records which thresholds already triggered so a
warning fires once per crossing.

---

## 5. Web app (mobile-first PWA)

Three screens, installable to the home screen:

1. **Dashboard** — envelope bars (free pool remaining + % used, fixed used, savings set aside),
   days into current cycle, recent expenses list.
2. **Add expense** — amount keypad + category buttons (mirrors the Telegram flow), optional note.
3. **Cycle** — "Log salary in" to open a new cycle (pre-filled with defaults, editable), plus
   history of past cycles.

**Auth:** Supabase Auth **email magic-link**. Session persists, so login is rare. All data access
is gated behind the session and scoped to the signed-in user by RLS. Phase 1 has a single user;
the same auth flow serves additional users later with no changes (§11).

---

## 6. Telegram bot (`/api/telegram/webhook`)

- **Webhook-based** (Telegram → Vercel). The incoming chat ID is looked up against
  `settings.telegram_chat_id` to resolve **which user** it belongs to; unknown chats are ignored.
  (With one user this is a whitelist of one; with many users it routes each chat to its owner.)
- **Button logging:** user sends an amount → bot replies with an inline keyboard of categories →
  tap → expense saved, confirmation + free-pool remaining shown.
- **Natural-language logging (Phase 3):** "rm12 lunch mamak" → Claude parses `{amount, category,
  note}` → bot asks for one-tap confirm → saved.
- **Questions (Phase 3):** free-text like "how much on food this month?" → Claude answers from data.
- **Commands:** `/salary` opens a new cycle (prompts for amount, defaults to 3900); `/report`
  pulls the current summary on demand.

A small `lib/telegram` wraps the Bot API (send message, send inline keyboard, answer callback
query, set webhook).

---

## 7. Claude brain (`lib/ai`)

One module, shared data-access layer, four jobs:

- **parse(text)** → `{amount, category, note}` via structured output. (Phase 3)
- **summarize(cycleData, period)** → natural-language daily/weekly report text. (Phase 2)
- **answer(question, data)** → conversational reply using tool-use over expense data. (Phase 3)
- **insights(cycleData, history)** → anomaly/pattern flags. (Phase 3)

**Model selection:** confirmed against the Claude API reference at build time. Initial intent —
a cheaper/faster model (Haiku tier) for parsing, a stronger model (Sonnet tier) for
summaries/queries/insights. Exact model IDs and pricing verified before implementation, not
assumed from memory.

---

## 8. Scheduling & alerts

- **Vercel Cron** triggers `/api/cron/daily` (≈21:00) and `/api/cron/weekly`. Each builds the
  active cycle's data, asks Claude to summarize, and sends it to Telegram. Cron endpoints are
  protected by a shared secret header.
- **Threshold alerts:** on every expense insert (web or Telegram), recompute free-pool % used. If
  it crosses a threshold in `settings.alert_thresholds` not already in `cycles.alerts_fired`, send
  an instant Telegram warning ("You've used 90% of free spending with N days likely until payday —
  ease off Wants") and record the threshold. A projected-overspend check (spend pace vs. days
  elapsed) can also trigger a warning.

---

## 9. Build phases

### Phase 1 — Core loop (usable tracker)
- Supabase schema **with `user_id` on every table + RLS policies** (multi-user-ready) + `settings` seed.
- Supabase Auth magic-link; gated, user-scoped web app.
- Web UI: Dashboard, Add expense, Cycle screens.
- Payday → open/close cycle logic, **all allocations editable** (variable-salary-ready).
- Expense logging via web **and** Telegram inline-keyboard buttons (chat→user lookup).
- Free-pool / fixed math + derived dashboard values; pools may go negative (borrowing-ready).

### Phase 2 — Proactive AI
- `lib/ai.summarize` + Telegram delivery.
- Vercel Cron daily + weekly reports.
- Real-time threshold alerts on expense insert.

### Phase 3 — Conversational AI
- NL expense parsing (`parse`) in Telegram with confirm.
- Question answering (`answer`) over expense data.
- Insights / anomaly flags woven into reports.

### Phase 4+ — Future enhancements (designed for, not yet built)
- **Borrowing between envelopes** — configurable fallback source, explicit `transfers` record,
  surfaced in dashboard + reports/alerts (§2).
- **Multi-user onboarding** — public sign-up, per-user Telegram linking flow (§11).
- **Receipt scanning / OCR** — capture an expense from a photo.

Each phase ends with a working, deployed increment.

---

## 10. Key risks / decisions to revisit
- **Next.js 16 breaking changes** — read bundled docs before any framework code.
- **Anthropic model IDs/pricing** — verify against the API reference, don't assume.
- **Cron timezone** — Vercel Cron is UTC; `daily_report_hour` must be converted to the user's TZ.
- **Telegram webhook secret** — use a secret path/token so only Telegram can post to the webhook.
- **Idempotent alerts** — `alerts_fired` prevents duplicate threshold warnings within a cycle.
- **RLS correctness** — every table's policy must enforce `auth.uid() = user_id`; the Telegram
  webhook and cron run server-side (service role), so they must filter by `user_id` in code since
  RLS is bypassed for the service role.

---

## 11. Multi-user design (built in Phase 1, fully enabled later)

The app is single-user *in use* during Phase 1 but **multi-user by construction**:

- **Isolation:** `user_id` on `settings`, `cycles`, `expenses`; RLS restricts every row to its
  owner. The owner's web session only ever sees its own data.
- **Server-side paths:** the Telegram webhook and Vercel Cron use the Supabase **service role**
  (RLS-exempt), so they resolve the target user explicitly — Telegram via
  `settings.telegram_chat_id → user_id`, cron by iterating users with an active cycle — and filter
  all queries by that `user_id`.
- **What's deferred to Phase 4+:** a public sign-up flow and a self-service Telegram-linking flow
  (user connects their chat to their account). No schema change is required to add these — only UI
  and a linking handler.

This means onboarding a second user later is additive, not a refactor.
