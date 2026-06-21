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

### Non-goals (explicitly out of scope)
- Multi-user / sharing / accounts for anyone but the owner.
- Bank/account syncing or transaction import.
- Receipt scanning / OCR.
- Multi-currency. Currency is fixed to **RM** (configurable in `settings`, but single value).
- Borrowing/transfer logic between envelopes (Food/Wants/Other share one pool, so no borrowing needed).

---

## 2. Money model (the core)

Take-home pay: **RM 3900 / month**. On each payday the user logs "salary in", which opens a
new **cycle** and allocates:

| Envelope | Amount | Behavior |
|---|---|---|
| Savings + Investment | 2000 | **Set aside** — recorded, but excluded from at-risk warnings. Don't spend. |
| Fixed expenses | 930 | Committed bills. Drawn down by `fixed` expenses. |
| Free spending | 970 | **Shared pool.** Food / Wants / Other all draw from it. The number that matters. |

Default allocations (2000 / 930 / 970) come from `settings`; the user can override the salary
amount and allocations per cycle when logging payday. If the user enters a different salary, the
free pool absorbs the difference (savings and fixed stay fixed unless overridden).

**The one number that drives all warnings:**
```
free_remaining = free_alloc − Σ(amount where category ∈ {food, wants, other} in active cycle)
```

Cycles are **manual**: the budget resets only when the user logs payday, which handles irregular
pay dates. There is at most one `active` cycle at a time; logging a new payday closes the previous
cycle (`status = closed`).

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

### `settings` (single row)
| column | type | notes |
|---|---|---|
| id | int PK | always 1 |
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

**Auth:** Supabase Auth **email magic-link**, single permitted user. Session persists, so login is
rare. All data access is gated behind the session.

---

## 6. Telegram bot (`/api/telegram/webhook`)

- **Webhook-based** (Telegram → Vercel). Every update is checked against
  `settings.telegram_chat_id`; anything else is ignored.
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
- Supabase schema + `settings` seed.
- Supabase Auth magic-link; gated web app.
- Web UI: Dashboard, Add expense, Cycle screens.
- Payday → open/close cycle logic.
- Expense logging via web **and** Telegram inline-keyboard buttons.
- Free-pool / fixed math + derived dashboard values.

### Phase 2 — Proactive AI
- `lib/ai.summarize` + Telegram delivery.
- Vercel Cron daily + weekly reports.
- Real-time threshold alerts on expense insert.

### Phase 3 — Conversational AI
- NL expense parsing (`parse`) in Telegram with confirm.
- Question answering (`answer`) over expense data.
- Insights / anomaly flags woven into reports.

Each phase ends with a working, deployed increment.

---

## 10. Key risks / decisions to revisit
- **Next.js 16 breaking changes** — read bundled docs before any framework code.
- **Anthropic model IDs/pricing** — verify against the API reference, don't assume.
- **Cron timezone** — Vercel Cron is UTC; `daily_report_hour` must be converted to the user's TZ.
- **Telegram webhook secret** — use a secret path/token so only Telegram can post to the webhook.
- **Idempotent alerts** — `alerts_fired` prevents duplicate threshold warnings within a cycle.
