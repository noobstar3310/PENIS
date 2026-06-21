# PENIS Phase 1 — Web Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a usable, mobile-first web expense tracker with envelope budgeting on Next.js 16 + Supabase: log in, log payday to open a cycle, log expenses by category, and see the free-spending pool draw down on a dashboard.

**Architecture:** One Next.js 16 App Router app on Vercel; Supabase Postgres as the database with Row-Level Security scoping every row to its owner (`user_id`). Pure budget math lives in `lib/domain` (unit-tested with Vitest); a thin data-access layer in `lib/db` wraps Supabase; Server Components read data, Server Actions mutate it. Multi-user-ready from day one (single user in use).

**Tech Stack:** Next.js 16.2.9 (App Router, Turbopack), React 19, TypeScript, Tailwind v4, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Vitest + Testing Library.

## Global Constraints

- **Next.js version: 16.2.9.** This is NOT older Next.js. Before writing any framework code, the relevant guide under `node_modules/next/dist/docs/01-app/` MUST be consulted (per `AGENTS.md`).
- **Async request APIs:** `cookies()`, `headers()`, route-handler `params`, and page `searchParams` are **Promises** — always `await` them.
- **Route handlers** use Web `Request`/`Response`: read JSON via `await request.json()`, raw via `await request.text()`, return via `Response.json(...)`.
- **Middleware is renamed to `proxy`:** the file is `proxy.ts` at repo root, the export is `export async function proxy(...)`, and its runtime is `nodejs` (edge not supported).
- **`revalidatePath`/`revalidateTag`** import from `next/cache`; `revalidateTag` needs a profile arg (not used in this plan — we use `revalidatePath`).
- **`next lint` is removed.** Lint via `eslint` directly (already the `package.json` script).
- **Vitest cannot unit-test async Server Components.** Unit-test pure functions in `lib/domain` and synchronous Client Components only; verify Server Components by running the app.
- **Currency is RM**, single value. Money stored as `numeric`; handled as JS `number` (acceptable for personal-scale amounts).
- **Every table has `user_id` + RLS** (`auth.uid() = user_id`). Never query without the user scope.
- **Env vars:** server-only secrets unprefixed; browser-exposed vars need `NEXT_PUBLIC_`.

---

## File Structure

**Setup / config**
- `package.json` — add runtime + test deps (modify)
- `vitest.config.mts` — Vitest config (create)
- `.env.example` — documented env template (create)
- `.gitignore` — ensure `.env.local` ignored (modify if needed)

**Supabase**
- `supabase/schema.sql` — tables, enums, RLS, signup trigger (create; run manually in Supabase SQL editor)
- `lib/supabase/server.ts` — server client (create)
- `lib/supabase/client.ts` — browser client (create)
- `lib/supabase/types.ts` — DB row types (create)
- `proxy.ts` — session-refresh + auth gate (create, repo root)

**Domain (pure, unit-tested)**
- `lib/domain/types.ts` — `Category`, `Cycle`, `Expense`, `Settings`, `CycleSummary` (create)
- `lib/domain/budget.ts` — `summarizeCycle`, `proposeAllocation`, helpers (create)
- `lib/domain/budget.test.ts` — unit tests (create)

**Data access**
- `lib/db/settings.ts` — `getSettings` (create)
- `lib/db/cycles.ts` — `getActiveCycle`, `openCycle`, `listCycles` (create)
- `lib/db/expenses.ts` — `addExpense`, `listRecentExpenses`, `getCycleExpenses` (create)

**Auth**
- `app/login/page.tsx` — magic-link form (create)
- `app/login/actions.ts` — `signInWithOtp` action (create)
- `app/auth/callback/route.ts` — code exchange (create)
- `app/auth/signout/route.ts` — sign out (create)

**UI**
- `app/layout.tsx` — metadata, viewport, nav (modify)
- `app/globals.css` — base mobile styles (modify)
- `app/manifest.ts` — PWA manifest (create)
- `app/page.tsx` — Dashboard (modify/replace)
- `app/add/page.tsx` — Add-expense screen (create)
- `app/add/actions.ts` — `addExpenseAction` (create)
- `app/cycle/page.tsx` — Cycle/payday screen (create)
- `app/cycle/actions.ts` — `openCycleAction` (create)
- `components/EnvelopeBar.tsx` — progress bar (create)
- `components/ExpenseList.tsx` — recent expenses (create)
- `components/AmountPad.tsx` — client amount input (create)
- `components/CategoryButtons.tsx` — client category picker (create)
- `components/AmountPad.test.tsx` — client component test (create)
- `components/BottomNav.tsx` — mobile tab bar (create)

---

## Task 1: Project setup — dependencies & Vitest

**Files:**
- Modify: `package.json`
- Create: `vitest.config.mts`
- Create: `lib/domain/sanity.test.ts` (temporary smoke test, deleted in this task)

**Interfaces:**
- Produces: `npm test` runs Vitest; `@/` path alias works in tests.

- [ ] **Step 1: Install runtime and dev dependencies**

```bash
npm install @supabase/ssr @supabase/supabase-js
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/dom @testing-library/jest-dom vite-tsconfig-paths
```

- [ ] **Step 2: Add the test script to `package.json`**

In the `"scripts"` block add:

```json
    "test": "vitest run",
    "test:watch": "vitest"
```

- [ ] **Step 3: Create `vitest.config.mts`**

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
  },
})
```

- [ ] **Step 4: Create `vitest.setup.ts`**

```ts
import '@testing-library/jest-dom/vitest'
```

- [ ] **Step 5: Write a temporary smoke test `lib/domain/sanity.test.ts`**

```ts
import { test, expect } from 'vitest'

test('vitest runs', () => {
  expect(1 + 1).toBe(2)
})
```

- [ ] **Step 6: Run it to confirm the harness works**

Run: `npm test`
Expected: PASS, 1 test passed.

- [ ] **Step 7: Delete the smoke test**

```bash
rm lib/domain/sanity.test.ts
```

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json vitest.config.mts vitest.setup.ts
git commit -m "chore: add Supabase deps and Vitest test harness"
```

---

## Task 2: Supabase schema, RLS, and signup trigger

This task produces a SQL file you run in the Supabase dashboard (SQL Editor). It is the source of truth for the database. No app code yet.

**Files:**
- Create: `supabase/schema.sql`

**Interfaces:**
- Produces: tables `settings`, `cycles`, `expenses` with enums `category`, `cycle_status`, `expense_source`; RLS scoping all rows to `auth.uid() = user_id`; a trigger that seeds a `settings` row per new auth user; a partial unique index guaranteeing one `active` cycle per user.

- [ ] **Step 1: Create `supabase/schema.sql`**

```sql
-- PENIS schema — run in Supabase SQL Editor.

-- Enums
create type category as enum ('savings', 'fixed', 'food', 'wants', 'other');
create type cycle_status as enum ('active', 'closed');
create type expense_source as enum ('web', 'telegram');

-- settings: one row per user
create table settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  currency text not null default 'RM',
  default_salary numeric not null default 3900,
  default_savings_alloc numeric not null default 2000,
  default_fixed_alloc numeric not null default 930,
  default_free_alloc numeric not null default 970,
  telegram_chat_id text,
  alert_thresholds int[] not null default '{75,90}',
  daily_report_hour int not null default 21
);

-- cycles: one budget period; at most one active per user
create table cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  salary_amount numeric not null,
  savings_alloc numeric not null,
  fixed_alloc numeric not null,
  free_alloc numeric not null,
  status cycle_status not null default 'active',
  alerts_fired int[] not null default '{}'
);
create unique index one_active_cycle_per_user
  on cycles (user_id) where status = 'active';

-- expenses
create table expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  cycle_id uuid not null references cycles (id) on delete cascade,
  amount numeric not null check (amount > 0),
  category category not null,
  note text,
  source expense_source not null default 'web',
  created_at timestamptz not null default now()
);
create index expenses_cycle_idx on expenses (cycle_id);

-- Row-Level Security
alter table settings enable row level security;
alter table cycles enable row level security;
alter table expenses enable row level security;

create policy "own settings" on settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own cycles" on cycles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own expenses" on expenses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Seed a settings row whenever a new auth user is created
create function handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.settings (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
```

- [ ] **Step 2: Apply the schema**

In the Supabase dashboard → SQL Editor, paste the contents of `supabase/schema.sql` and Run.
Expected: "Success. No rows returned."

- [ ] **Step 3: Verify**

In Supabase → Table Editor confirm `settings`, `cycles`, `expenses` exist. In Authentication → Policies confirm each table shows one policy and "RLS enabled".

- [ ] **Step 4: Commit**

```bash
git add supabase/schema.sql
git commit -m "feat: add Supabase schema with RLS and signup trigger"
```

---

## Task 3: Supabase clients, env, and DB types

**Files:**
- Create: `.env.example`
- Create: `lib/supabase/types.ts`
- Create: `lib/supabase/server.ts`
- Create: `lib/supabase/client.ts`
- Modify: `.gitignore` (only if `.env*.local` not already ignored — the default Next `.gitignore` already ignores it; verify)

**Interfaces:**
- Consumes: env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Produces:
  - `createClient(): Promise<SupabaseClient<Database>>` from `lib/supabase/server.ts` (async — awaits `cookies()`).
  - `createClient(): SupabaseClient<Database>` from `lib/supabase/client.ts` (browser, sync).
  - Row types `SettingsRow`, `CycleRow`, `ExpenseRow` and `Database` from `lib/supabase/types.ts`.

- [ ] **Step 1: Create `.env.example`**

```bash
# Supabase (Project Settings -> API)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY

# Used by server-only code in later phases (Telegram webhook, cron). Not needed for Phase 1.
SUPABASE_SERVICE_ROLE_KEY=YOUR-SERVICE-ROLE-KEY
```

Then create your real `.env.local` with the same keys filled from the Supabase dashboard. Confirm `.gitignore` contains `.env*.local` (Next's default does).

- [ ] **Step 2: Create `lib/supabase/types.ts`**

```ts
export type Category = 'savings' | 'fixed' | 'food' | 'wants' | 'other'
export type CycleStatus = 'active' | 'closed'
export type ExpenseSource = 'web' | 'telegram'

export interface SettingsRow {
  user_id: string
  currency: string
  default_salary: number
  default_savings_alloc: number
  default_fixed_alloc: number
  default_free_alloc: number
  telegram_chat_id: string | null
  alert_thresholds: number[]
  daily_report_hour: number
}

export interface CycleRow {
  id: string
  user_id: string
  started_at: string
  ended_at: string | null
  salary_amount: number
  savings_alloc: number
  fixed_alloc: number
  free_alloc: number
  status: CycleStatus
  alerts_fired: number[]
}

export interface ExpenseRow {
  id: string
  user_id: string
  cycle_id: string
  amount: number
  category: Category
  note: string | null
  source: ExpenseSource
  created_at: string
}

// Minimal typing for supabase-js generics.
export interface Database {
  public: {
    Tables: {
      settings: { Row: SettingsRow; Insert: Partial<SettingsRow>; Update: Partial<SettingsRow> }
      cycles: { Row: CycleRow; Insert: Partial<CycleRow>; Update: Partial<CycleRow> }
      expenses: { Row: ExpenseRow; Insert: Partial<ExpenseRow>; Update: Partial<ExpenseRow> }
    }
  }
}
```

- [ ] **Step 3: Create `lib/supabase/server.ts`**

(Pattern from Supabase docs for `@supabase/ssr`; `cookies()` is awaited per Next 16.)

```ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from './types'

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            )
          } catch {
            // Called from a Server Component; safe to ignore because the
            // proxy refreshes the session.
          }
        },
      },
    },
  )
}
```

- [ ] **Step 4: Create `lib/supabase/client.ts`**

```ts
import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './types'

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )
}
```

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add .env.example lib/supabase
git commit -m "feat: add Supabase server/browser clients and DB types"
```

---

## Task 4: Domain types & budget logic (TDD)

This is the heart of the app: pure functions, fully unit-tested. No Supabase, no React.

**Files:**
- Create: `lib/domain/types.ts`
- Create: `lib/domain/budget.ts`
- Create: `lib/domain/budget.test.ts`

**Interfaces:**
- Consumes: `Category`, `CycleRow`, `ExpenseRow`, `SettingsRow` (re-exported via domain types for convenience).
- Produces:
  - `FREE_CATEGORIES: Category[]` = `['food','wants','other']`
  - `proposeAllocation(settings): { salary: number; savings: number; fixed: number; free: number }`
  - `summarizeCycle(cycle: CycleRow, expenses: ExpenseRow[], now: Date): CycleSummary`
  - `CycleSummary` type with fields: `freeAlloc, freeSpent, freeRemaining, freePercentUsed, fixedAlloc, fixedSpent, fixedRemaining, savingsAlloc, savingsSpent, daysIntoCycle`.

- [ ] **Step 1: Create `lib/domain/types.ts`**

```ts
import type { Category, CycleRow, ExpenseRow, SettingsRow } from '@/lib/supabase/types'

export type { Category, CycleRow, ExpenseRow, SettingsRow }

export const FREE_CATEGORIES: Category[] = ['food', 'wants', 'other']

export interface CycleSummary {
  freeAlloc: number
  freeSpent: number
  freeRemaining: number
  /** Percent of the free pool used, rounded to a whole number. May exceed 100. */
  freePercentUsed: number
  fixedAlloc: number
  fixedSpent: number
  fixedRemaining: number
  savingsAlloc: number
  savingsSpent: number
  /** 1 on the day the cycle started. */
  daysIntoCycle: number
}
```

- [ ] **Step 2: Write the failing tests `lib/domain/budget.test.ts`**

```ts
import { describe, test, expect } from 'vitest'
import { proposeAllocation, summarizeCycle, FREE_CATEGORIES } from './budget'
import type { CycleRow, ExpenseRow, SettingsRow } from './types'

const settings: SettingsRow = {
  user_id: 'u1',
  currency: 'RM',
  default_salary: 3900,
  default_savings_alloc: 2000,
  default_fixed_alloc: 930,
  default_free_alloc: 970,
  telegram_chat_id: null,
  alert_thresholds: [75, 90],
  daily_report_hour: 21,
}

function cycle(overrides: Partial<CycleRow> = {}): CycleRow {
  return {
    id: 'c1',
    user_id: 'u1',
    started_at: '2026-06-01T00:00:00.000Z',
    ended_at: null,
    salary_amount: 3900,
    savings_alloc: 2000,
    fixed_alloc: 930,
    free_alloc: 970,
    status: 'active',
    alerts_fired: [],
    ...overrides,
  }
}

function expense(amount: number, category: ExpenseRow['category']): ExpenseRow {
  return {
    id: Math.random().toString(),
    user_id: 'u1',
    cycle_id: 'c1',
    amount,
    category,
    note: null,
    source: 'web',
    created_at: '2026-06-02T00:00:00.000Z',
  }
}

describe('FREE_CATEGORIES', () => {
  test('is food, wants, other', () => {
    expect(FREE_CATEGORIES).toEqual(['food', 'wants', 'other'])
  })
})

describe('proposeAllocation', () => {
  test('uses settings defaults', () => {
    expect(proposeAllocation(settings)).toEqual({
      salary: 3900,
      savings: 2000,
      fixed: 930,
      free: 970,
    })
  })
})

describe('summarizeCycle', () => {
  const now = new Date('2026-06-10T12:00:00.000Z')

  test('with no expenses everything is full', () => {
    const s = summarizeCycle(cycle(), [], now)
    expect(s.freeRemaining).toBe(970)
    expect(s.freeSpent).toBe(0)
    expect(s.freePercentUsed).toBe(0)
    expect(s.fixedRemaining).toBe(930)
    expect(s.savingsSpent).toBe(0)
    expect(s.savingsAlloc).toBe(2000)
  })

  test('food/wants/other all draw the shared free pool', () => {
    const s = summarizeCycle(
      cycle(),
      [expense(100, 'food'), expense(50, 'wants'), expense(20, 'other')],
      now,
    )
    expect(s.freeSpent).toBe(170)
    expect(s.freeRemaining).toBe(800)
    expect(s.freePercentUsed).toBe(18) // 170/970 = 17.5 -> 18
  })

  test('fixed expenses draw the fixed envelope, not the free pool', () => {
    const s = summarizeCycle(cycle(), [expense(300, 'fixed')], now)
    expect(s.fixedSpent).toBe(300)
    expect(s.fixedRemaining).toBe(630)
    expect(s.freeSpent).toBe(0)
  })

  test('savings deposits are tracked but excluded from free/fixed', () => {
    const s = summarizeCycle(cycle(), [expense(2000, 'savings')], now)
    expect(s.savingsSpent).toBe(2000)
    expect(s.freeSpent).toBe(0)
    expect(s.fixedSpent).toBe(0)
  })

  test('free pool can go negative (borrowing-ready)', () => {
    const s = summarizeCycle(cycle(), [expense(1000, 'food')], now)
    expect(s.freeRemaining).toBe(-30)
    expect(s.freePercentUsed).toBe(103)
  })

  test('daysIntoCycle is 1 on the start day', () => {
    const s = summarizeCycle(
      cycle({ started_at: '2026-06-10T08:00:00.000Z' }),
      [],
      new Date('2026-06-10T20:00:00.000Z'),
    )
    expect(s.daysIntoCycle).toBe(1)
  })

  test('daysIntoCycle counts elapsed calendar days + 1', () => {
    const s = summarizeCycle(
      cycle({ started_at: '2026-06-01T00:00:00.000Z' }),
      [],
      new Date('2026-06-10T00:00:00.000Z'),
    )
    expect(s.daysIntoCycle).toBe(10)
  })
})
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL — `budget.ts` has no such exports.

- [ ] **Step 4: Implement `lib/domain/budget.ts`**

```ts
import { FREE_CATEGORIES } from './types'
import type { CycleRow, ExpenseRow, SettingsRow, CycleSummary, Category } from './types'

export { FREE_CATEGORIES }
export type { CycleSummary }

export function proposeAllocation(settings: SettingsRow) {
  return {
    salary: settings.default_salary,
    savings: settings.default_savings_alloc,
    fixed: settings.default_fixed_alloc,
    free: settings.default_free_alloc,
  }
}

function sumWhere(expenses: ExpenseRow[], pred: (c: Category) => boolean): number {
  return expenses.reduce((acc, e) => (pred(e.category) ? acc + Number(e.amount) : acc), 0)
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

export function summarizeCycle(
  cycle: CycleRow,
  expenses: ExpenseRow[],
  now: Date,
): CycleSummary {
  const freeSpent = sumWhere(expenses, (c) => FREE_CATEGORIES.includes(c))
  const fixedSpent = sumWhere(expenses, (c) => c === 'fixed')
  const savingsSpent = sumWhere(expenses, (c) => c === 'savings')

  const freeAlloc = Number(cycle.free_alloc)
  const fixedAlloc = Number(cycle.fixed_alloc)
  const savingsAlloc = Number(cycle.savings_alloc)

  const freePercentUsed =
    freeAlloc > 0 ? Math.round((freeSpent / freeAlloc) * 100) : 0

  const startMidnight = startOfUTCDay(new Date(cycle.started_at))
  const nowMidnight = startOfUTCDay(now)
  const daysIntoCycle =
    Math.floor((nowMidnight.getTime() - startMidnight.getTime()) / MS_PER_DAY) + 1

  return {
    freeAlloc,
    freeSpent,
    freeRemaining: freeAlloc - freeSpent,
    freePercentUsed,
    fixedAlloc,
    fixedSpent,
    fixedRemaining: fixedAlloc - fixedSpent,
    savingsAlloc,
    savingsSpent,
    daysIntoCycle,
  }
}

function startOfUTCDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS — all `budget.test.ts` tests green.

- [ ] **Step 6: Commit**

```bash
git add lib/domain
git commit -m "feat: add envelope budget domain logic with tests"
```

---

## Task 5: Data-access layer

Thin Supabase wrappers. Each takes a `userId` and filters by it (defense-in-depth on top of RLS, and required for later server-role callers).

**Files:**
- Create: `lib/db/settings.ts`
- Create: `lib/db/cycles.ts`
- Create: `lib/db/expenses.ts`

**Interfaces:**
- Consumes: `createClient` from `lib/supabase/server.ts`; row types from `lib/supabase/types.ts`.
- Produces:
  - `getSettings(userId: string): Promise<SettingsRow>`
  - `getActiveCycle(userId: string): Promise<CycleRow | null>`
  - `openCycle(userId: string, alloc: { salary: number; savings: number; fixed: number; free: number }): Promise<CycleRow>` — closes any active cycle first.
  - `listCycles(userId: string): Promise<CycleRow[]>`
  - `addExpense(userId: string, input: { cycleId: string; amount: number; category: Category; note: string | null; source: ExpenseSource }): Promise<ExpenseRow>`
  - `listRecentExpenses(userId: string, cycleId: string, limit: number): Promise<ExpenseRow[]>`
  - `getCycleExpenses(userId: string, cycleId: string): Promise<ExpenseRow[]>`

- [ ] **Step 1: Create `lib/db/settings.ts`**

```ts
import { createClient } from '@/lib/supabase/server'
import type { SettingsRow } from '@/lib/supabase/types'

export async function getSettings(userId: string): Promise<SettingsRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .eq('user_id', userId)
    .single()
  if (error) throw error
  return data
}
```

- [ ] **Step 2: Create `lib/db/cycles.ts`**

```ts
import { createClient } from '@/lib/supabase/server'
import type { CycleRow } from '@/lib/supabase/types'

export async function getActiveCycle(userId: string): Promise<CycleRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cycles')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle()
  if (error) throw error
  return data
}

export async function listCycles(userId: string): Promise<CycleRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cycles')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function openCycle(
  userId: string,
  alloc: { salary: number; savings: number; fixed: number; free: number },
): Promise<CycleRow> {
  const supabase = await createClient()

  // Close any currently-active cycle so the partial unique index is satisfied.
  const { error: closeError } = await supabase
    .from('cycles')
    .update({ status: 'closed', ended_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('status', 'active')
  if (closeError) throw closeError

  const { data, error } = await supabase
    .from('cycles')
    .insert({
      user_id: userId,
      salary_amount: alloc.salary,
      savings_alloc: alloc.savings,
      fixed_alloc: alloc.fixed,
      free_alloc: alloc.free,
      status: 'active',
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}
```

- [ ] **Step 3: Create `lib/db/expenses.ts`**

```ts
import { createClient } from '@/lib/supabase/server'
import type { Category, ExpenseRow, ExpenseSource } from '@/lib/supabase/types'

export async function addExpense(
  userId: string,
  input: {
    cycleId: string
    amount: number
    category: Category
    note: string | null
    source: ExpenseSource
  },
): Promise<ExpenseRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expenses')
    .insert({
      user_id: userId,
      cycle_id: input.cycleId,
      amount: input.amount,
      category: input.category,
      note: input.note,
      source: input.source,
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function getCycleExpenses(
  userId: string,
  cycleId: string,
): Promise<ExpenseRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('user_id', userId)
    .eq('cycle_id', cycleId)
  if (error) throw error
  return data ?? []
}

export async function listRecentExpenses(
  userId: string,
  cycleId: string,
  limit: number,
): Promise<ExpenseRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('user_id', userId)
    .eq('cycle_id', cycleId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data ?? []
}
```

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add lib/db
git commit -m "feat: add Supabase data-access layer for settings/cycles/expenses"
```

---

## Task 6: Auth — session proxy, login, callback, signout

**Files:**
- Create: `proxy.ts` (repo root)
- Create: `app/login/page.tsx`
- Create: `app/login/actions.ts`
- Create: `app/auth/callback/route.ts`
- Create: `app/auth/signout/route.ts`
- Create: `lib/auth.ts` (helper to require a user)

**Interfaces:**
- Consumes: `createServerClient` (`@supabase/ssr`), `createClient` (`lib/supabase/server.ts`).
- Produces:
  - `proxy(request)` refreshes the session and redirects unauthenticated users to `/login`.
  - `requireUser(): Promise<{ id: string; email: string | null }>` from `lib/auth.ts` — throws-redirects to `/login` if no session; used by every protected page/action.
  - `signInWithOtp(formData: FormData): Promise<{ ok: boolean; message: string }>` server action.

- [ ] **Step 1: Create `proxy.ts`** (Next 16 renamed middleware → proxy; runtime nodejs)

```ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Do not insert code between createServerClient and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname
  const isPublic =
    path.startsWith('/login') || path.startsWith('/auth')

  if (!user && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
```

- [ ] **Step 2: Create `lib/auth.ts`**

```ts
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function requireUser(): Promise<{ id: string; email: string | null }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { id: user.id, email: user.email ?? null }
}
```

- [ ] **Step 3: Create `app/login/actions.ts`**

```ts
'use server'

import { createClient } from '@/lib/supabase/server'

export async function signInWithOtp(
  _prev: { ok: boolean; message: string } | undefined,
  formData: FormData,
): Promise<{ ok: boolean; message: string }> {
  const email = String(formData.get('email') ?? '').trim()
  if (!email) return { ok: false, message: 'Enter your email.' }

  const supabase = await createClient()
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  })
  if (error) return { ok: false, message: error.message }
  return { ok: true, message: 'Check your email for the magic link.' }
}
```

Add `NEXT_PUBLIC_SITE_URL=http://localhost:3000` to `.env.local` (and the deployed URL in Vercel). Also add it to `.env.example`.

- [ ] **Step 4: Create `app/login/page.tsx`** (Client Component using the action)

```tsx
'use client'

import { useActionState } from 'react'
import { signInWithOtp } from './actions'

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(signInWithOtp, undefined)

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">PENIS</h1>
      <p className="text-sm text-neutral-500">
        Personal Expense Navigation Intelligence System
      </p>
      <form action={formAction} className="flex flex-col gap-3">
        <input
          type="email"
          name="email"
          required
          placeholder="you@example.com"
          className="rounded-lg border border-neutral-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-black px-3 py-2 font-medium text-white disabled:opacity-50"
        >
          {pending ? 'Sending…' : 'Send magic link'}
        </button>
      </form>
      {state && (
        <p className={state.ok ? 'text-green-600' : 'text-red-600'}>
          {state.message}
        </p>
      )}
    </main>
  )
}
```

- [ ] **Step 5: Create `app/auth/callback/route.ts`**

```ts
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
  }
  return NextResponse.redirect(`${origin}/login`)
}
```

- [ ] **Step 6: Create `app/auth/signout/route.ts`**

```ts
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  await supabase.auth.signOut()
  return NextResponse.redirect(`${request.nextUrl.origin}/login`, { status: 303 })
}
```

- [ ] **Step 7: Configure Supabase redirect URLs**

In Supabase → Authentication → URL Configuration, add `http://localhost:3000/auth/callback` (and your Vercel URL later) to "Redirect URLs". Set Site URL to `http://localhost:3000` for now.

- [ ] **Step 8: Verify the auth flow manually**

Run: `npm run dev`, open `http://localhost:3000`. Expected: redirected to `/login`. Enter your email, receive the magic link, click it, land back on `/` (which will error until Task 8 — that's fine; confirm you are NOT redirected to `/login`, proving the session exists).

- [ ] **Step 9: Commit**

```bash
git add proxy.ts lib/auth.ts app/login app/auth .env.example
git commit -m "feat: add Supabase magic-link auth with session proxy"
```

---

## Task 7: App shell — layout, manifest, global styles, bottom nav

**Files:**
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`
- Create: `app/manifest.ts`
- Create: `components/BottomNav.tsx`

**Interfaces:**
- Produces: a mobile shell with viewport meta, PWA manifest, and a fixed bottom nav linking `/` (Home), `/add` (Add), `/cycle` (Cycle). `BottomNav` is a Client Component using `usePathname` to highlight the active tab.

- [ ] **Step 1: Replace `app/layout.tsx`**

```tsx
import type { Metadata, Viewport } from 'next'
import './globals.css'
import BottomNav from '@/components/BottomNav'

export const metadata: Metadata = {
  title: 'PENIS',
  description: 'Personal Expense Navigation Intelligence System',
  appleWebApp: { capable: true, title: 'PENIS', statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-neutral-50 pb-20 text-neutral-900">
        {children}
        <BottomNav />
      </body>
    </html>
  )
}
```

- [ ] **Step 2: Create `app/manifest.ts`**

```ts
import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PENIS — Personal Expense Navigation Intelligence System',
    short_name: 'PENIS',
    description: 'Personal envelope-budget expense tracker',
    start_url: '/',
    display: 'standalone',
    background_color: '#fafafa',
    theme_color: '#000000',
    icons: [{ src: '/favicon.ico', sizes: 'any', type: 'image/x-icon' }],
  }
}
```

- [ ] **Step 3: Ensure `app/globals.css` has Tailwind v4 import**

The file should begin with (Tailwind v4 single-import syntax):

```css
@import 'tailwindcss';
```

Keep any existing theme variables below it. Remove unused boilerplate that conflicts with the dark/light defaults if present.

- [ ] **Step 4: Create `components/BottomNav.tsx`**

```tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const tabs = [
  { href: '/', label: 'Home' },
  { href: '/add', label: 'Add' },
  { href: '/cycle', label: 'Cycle' },
]

export default function BottomNav() {
  const pathname = usePathname()
  if (pathname.startsWith('/login') || pathname.startsWith('/auth')) return null

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-neutral-200 bg-white">
      {tabs.map((t) => {
        const active = t.href === '/' ? pathname === '/' : pathname.startsWith(t.href)
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`flex-1 py-3 text-center text-sm ${
              active ? 'font-semibold text-black' : 'text-neutral-400'
            }`}
          >
            {t.label}
          </Link>
        )
      })}
    </nav>
  )
}
```

- [ ] **Step 5: Verify**

Run: `npm run dev`. After logging in, the bottom nav shows on `/` (even though `/` errors until Task 8). Visit `/manifest.webmanifest` → JSON renders.

- [ ] **Step 6: Commit**

```bash
git add app/layout.tsx app/globals.css app/manifest.ts components/BottomNav.tsx
git commit -m "feat: add mobile app shell, PWA manifest, and bottom nav"
```

---

## Task 8: Dashboard

**Files:**
- Modify (replace): `app/page.tsx`
- Create: `components/EnvelopeBar.tsx`
- Create: `components/ExpenseList.tsx`

**Interfaces:**
- Consumes: `requireUser`, `getActiveCycle`, `getCycleExpenses`, `listRecentExpenses`, `getSettings`, `summarizeCycle`.
- Produces: `EnvelopeBar` (label, spent, alloc, currency) and `ExpenseList` (expenses, currency) presentational components.

- [ ] **Step 1: Create `components/EnvelopeBar.tsx`**

```tsx
export default function EnvelopeBar({
  label,
  spent,
  alloc,
  currency,
}: {
  label: string
  spent: number
  alloc: number
  currency: string
}) {
  const remaining = alloc - spent
  const pct = alloc > 0 ? Math.min(100, Math.round((spent / alloc) * 100)) : 0
  const over = remaining < 0
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <div className="flex items-baseline justify-between">
        <span className="font-medium">{label}</span>
        <span className={over ? 'text-red-600' : 'text-neutral-700'}>
          {currency} {remaining.toFixed(2)} left
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
        <div
          className={`h-full ${over ? 'bg-red-500' : 'bg-black'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1 text-xs text-neutral-400">
        {currency} {spent.toFixed(2)} of {alloc.toFixed(2)}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create `components/ExpenseList.tsx`**

```tsx
import type { ExpenseRow } from '@/lib/supabase/types'

export default function ExpenseList({
  expenses,
  currency,
}: {
  expenses: ExpenseRow[]
  currency: string
}) {
  if (expenses.length === 0) {
    return <p className="text-sm text-neutral-400">No expenses yet this cycle.</p>
  }
  return (
    <ul className="divide-y divide-neutral-100 rounded-xl bg-white">
      {expenses.map((e) => (
        <li key={e.id} className="flex items-center justify-between p-3">
          <div>
            <span className="font-medium capitalize">{e.category}</span>
            {e.note && <span className="ml-2 text-sm text-neutral-400">{e.note}</span>}
          </div>
          <span>
            {currency} {Number(e.amount).toFixed(2)}
          </span>
        </li>
      ))}
    </ul>
  )
}
```

- [ ] **Step 3: Replace `app/page.tsx` (Dashboard — async Server Component)**

```tsx
import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getSettings } from '@/lib/db/settings'
import { getActiveCycle } from '@/lib/db/cycles'
import { getCycleExpenses, listRecentExpenses } from '@/lib/db/expenses'
import { summarizeCycle } from '@/lib/domain/budget'
import EnvelopeBar from '@/components/EnvelopeBar'
import ExpenseList from '@/components/ExpenseList'

export default async function Dashboard() {
  const user = await requireUser()
  const settings = await getSettings(user.id)
  const cycle = await getActiveCycle(user.id)

  if (!cycle) {
    return (
      <main className="mx-auto max-w-md p-4">
        <h1 className="mb-2 text-xl font-bold">No active cycle</h1>
        <p className="mb-4 text-sm text-neutral-500">
          Log your salary to start a budgeting cycle.
        </p>
        <Link href="/cycle" className="rounded-lg bg-black px-4 py-2 text-white">
          Log salary
        </Link>
      </main>
    )
  }

  const [allExpenses, recent] = await Promise.all([
    getCycleExpenses(user.id, cycle.id),
    listRecentExpenses(user.id, cycle.id, 10),
  ])
  const s = summarizeCycle(cycle, allExpenses, new Date())
  const c = settings.currency

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">PENIS</h1>
        <span className="text-sm text-neutral-400">Day {s.daysIntoCycle}</span>
      </header>

      <EnvelopeBar label="Free spending" spent={s.freeSpent} alloc={s.freeAlloc} currency={c} />
      <EnvelopeBar label="Fixed expenses" spent={s.fixedSpent} alloc={s.fixedAlloc} currency={c} />

      <div className="rounded-xl bg-white p-4 text-sm shadow-sm">
        <div className="flex justify-between">
          <span>Savings set aside</span>
          <span>{c} {s.savingsAlloc.toFixed(2)}</span>
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">Recent</h2>
        <ExpenseList expenses={recent} currency={c} />
      </section>
    </main>
  )
}
```

- [ ] **Step 4: Typecheck and verify**

Run: `npx tsc --noEmit` (expect no errors), then `npm run dev`. With no cycle yet, the dashboard shows the "No active cycle" prompt. (Expenses appear after Tasks 9–10.)

- [ ] **Step 5: Commit**

```bash
git add app/page.tsx components/EnvelopeBar.tsx components/ExpenseList.tsx
git commit -m "feat: add dashboard with envelope bars and recent expenses"
```

---

## Task 9: Add-expense screen

**Files:**
- Create: `components/CategoryButtons.tsx`
- Create: `components/AmountPad.tsx`
- Create: `components/AmountPad.test.tsx`
- Create: `app/add/actions.ts`
- Create: `app/add/page.tsx`

**Interfaces:**
- Consumes: `requireUser`, `getActiveCycle`, `addExpense`.
- Produces:
  - `addExpenseAction(formData)` server action — validates amount > 0 and a known category, inserts against the active cycle, revalidates `/`, redirects to `/`.
  - `CategoryButtons` (Client) — renders a hidden `category` input + selectable buttons for `food, wants, other, fixed, savings`.
  - `AmountPad` (Client) — numeric input bound to a `name="amount"` field; unit-tested.

- [ ] **Step 1: Write the failing test `components/AmountPad.test.tsx`**

```tsx
import { describe, test, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import AmountPad from './AmountPad'

describe('AmountPad', () => {
  test('renders a numeric amount field defaulting to empty', () => {
    render(<AmountPad />)
    const input = screen.getByLabelText('Amount') as HTMLInputElement
    expect(input.value).toBe('')
    expect(input).toHaveAttribute('inputmode', 'decimal')
  })

  test('accepts typed amounts', () => {
    render(<AmountPad />)
    const input = screen.getByLabelText('Amount') as HTMLInputElement
    fireEvent.change(input, { target: { value: '12.50' } })
    expect(input.value).toBe('12.50')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test`
Expected: FAIL — no `AmountPad`.

- [ ] **Step 3: Implement `components/AmountPad.tsx`**

```tsx
'use client'

import { useState } from 'react'

export default function AmountPad() {
  const [value, setValue] = useState('')
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm text-neutral-500">Amount</span>
      <input
        name="amount"
        aria-label="Amount"
        inputMode="decimal"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ''))}
        placeholder="0.00"
        className="rounded-lg border border-neutral-300 px-3 py-3 text-2xl"
      />
    </label>
  )
}
```

- [ ] **Step 4: Run to verify the test passes**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Implement `components/CategoryButtons.tsx`**

```tsx
'use client'

import { useState } from 'react'
import type { Category } from '@/lib/supabase/types'

const CATEGORIES: Category[] = ['food', 'wants', 'other', 'fixed', 'savings']

export default function CategoryButtons() {
  const [selected, setSelected] = useState<Category>('food')
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm text-neutral-500">Category</span>
      <input type="hidden" name="category" value={selected} />
      <div className="grid grid-cols-3 gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setSelected(c)}
            className={`rounded-lg border px-3 py-3 capitalize ${
              selected === c
                ? 'border-black bg-black text-white'
                : 'border-neutral-300 bg-white'
            }`}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Implement `app/add/actions.ts`**

```ts
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/auth'
import { getActiveCycle } from '@/lib/db/cycles'
import { addExpense } from '@/lib/db/expenses'
import type { Category } from '@/lib/supabase/types'

const VALID: Category[] = ['savings', 'fixed', 'food', 'wants', 'other']

export async function addExpenseAction(formData: FormData) {
  const user = await requireUser()
  const amount = Number(formData.get('amount'))
  const category = String(formData.get('category') ?? '') as Category
  const note = String(formData.get('note') ?? '').trim() || null

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Amount must be greater than zero.')
  }
  if (!VALID.includes(category)) {
    throw new Error('Invalid category.')
  }

  const cycle = await getActiveCycle(user.id)
  if (!cycle) redirect('/cycle')

  await addExpense(user.id, {
    cycleId: cycle.id,
    amount,
    category,
    note,
    source: 'web',
  })

  revalidatePath('/')
  redirect('/')
}
```

- [ ] **Step 7: Implement `app/add/page.tsx`**

```tsx
import { requireUser } from '@/lib/auth'
import { getActiveCycle } from '@/lib/db/cycles'
import { addExpenseAction } from './actions'
import AmountPad from '@/components/AmountPad'
import CategoryButtons from '@/components/CategoryButtons'
import Link from 'next/link'

export default async function AddExpensePage() {
  const user = await requireUser()
  const cycle = await getActiveCycle(user.id)

  if (!cycle) {
    return (
      <main className="mx-auto max-w-md p-4">
        <p className="mb-4">No active cycle. Log your salary first.</p>
        <Link href="/cycle" className="rounded-lg bg-black px-4 py-2 text-white">
          Log salary
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="mb-4 text-xl font-bold">Add expense</h1>
      <form action={addExpenseAction} className="flex flex-col gap-4">
        <AmountPad />
        <CategoryButtons />
        <input
          name="note"
          placeholder="Note (optional)"
          className="rounded-lg border border-neutral-300 px-3 py-2"
        />
        <button type="submit" className="rounded-lg bg-black px-3 py-3 font-medium text-white">
          Save
        </button>
      </form>
    </main>
  )
}
```

- [ ] **Step 8: Verify end-to-end (after Task 10 a cycle exists; for now typecheck)**

Run: `npx tsc --noEmit` (expect no errors) and `npm test` (expect PASS).

- [ ] **Step 9: Commit**

```bash
git add components/CategoryButtons.tsx components/AmountPad.tsx components/AmountPad.test.tsx app/add
git commit -m "feat: add expense entry screen with amount pad and category buttons"
```

---

## Task 10: Cycle / payday screen

**Files:**
- Create: `app/cycle/actions.ts`
- Create: `app/cycle/page.tsx`

**Interfaces:**
- Consumes: `requireUser`, `getSettings`, `getActiveCycle`, `listCycles`, `openCycle`, `proposeAllocation`, `summarizeCycle`, `getCycleExpenses`.
- Produces: `openCycleAction(formData)` — reads salary + 3 allocations (all editable, pre-filled from defaults), opens a new cycle (closing the prior active one), revalidates `/`, redirects to `/`.

- [ ] **Step 1: Implement `app/cycle/actions.ts`**

```ts
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/auth'
import { openCycle } from '@/lib/db/cycles'

function num(formData: FormData, key: string): number {
  const n = Number(formData.get(key))
  if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid ${key}.`)
  return n
}

export async function openCycleAction(formData: FormData) {
  const user = await requireUser()
  const salary = num(formData, 'salary')
  const savings = num(formData, 'savings')
  const fixed = num(formData, 'fixed')
  const free = num(formData, 'free')

  await openCycle(user.id, { salary, savings, fixed, free })

  revalidatePath('/')
  redirect('/')
}
```

- [ ] **Step 2: Implement `app/cycle/page.tsx`**

```tsx
import { requireUser } from '@/lib/auth'
import { getSettings } from '@/lib/db/settings'
import { getActiveCycle, listCycles } from '@/lib/db/cycles'
import { proposeAllocation } from '@/lib/domain/budget'
import { openCycleAction } from './actions'

export default async function CyclePage() {
  const user = await requireUser()
  const settings = await getSettings(user.id)
  const active = await getActiveCycle(user.id)
  const cycles = await listCycles(user.id)
  const proposed = proposeAllocation(settings)
  const c = settings.currency

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-4">
      <section>
        <h1 className="mb-1 text-xl font-bold">Log salary / new cycle</h1>
        <p className="mb-4 text-sm text-neutral-500">
          {active
            ? 'Starting a new cycle closes your current one.'
            : 'No active cycle yet.'}
        </p>
        <form action={openCycleAction} className="flex flex-col gap-3">
          {([
            ['salary', 'Salary', proposed.salary],
            ['savings', 'Savings + Investment', proposed.savings],
            ['fixed', 'Fixed expenses', proposed.fixed],
            ['free', 'Free spending', proposed.free],
          ] as const).map(([name, label, value]) => (
            <label key={name} className="flex items-center justify-between gap-3">
              <span className="text-sm text-neutral-600">{label}</span>
              <input
                name={name}
                type="number"
                step="0.01"
                min="0"
                defaultValue={value}
                className="w-32 rounded-lg border border-neutral-300 px-3 py-2 text-right"
              />
            </label>
          ))}
          <button type="submit" className="rounded-lg bg-black px-3 py-3 font-medium text-white">
            Start cycle
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">History</h2>
        <ul className="divide-y divide-neutral-100 rounded-xl bg-white">
          {cycles.map((cy) => (
            <li key={cy.id} className="flex justify-between p-3 text-sm">
              <span>{new Date(cy.started_at).toLocaleDateString()}</span>
              <span className="text-neutral-500">
                {cy.status === 'active' ? 'Active' : 'Closed'} · {c}{' '}
                {Number(cy.salary_amount).toFixed(0)}
              </span>
            </li>
          ))}
          {cycles.length === 0 && (
            <li className="p-3 text-sm text-neutral-400">No cycles yet.</li>
          )}
        </ul>
      </section>
    </main>
  )
}
```

- [ ] **Step 3: Full manual end-to-end verification**

Run: `npm run dev`. Log in → go to **Cycle** → confirm fields pre-fill 3900/2000/930/970 → "Start cycle" → land on dashboard showing Free spending RM 970 left, Day 1. Go to **Add** → enter 12.50, Food, Save → dashboard shows Free spending RM 957.50 left and the expense under Recent. Add a `fixed` expense → Fixed bar moves, Free unchanged. Add a large food expense to push free negative → bar turns red.

- [ ] **Step 4: Final checks**

Run: `npm test` (expect PASS), `npx tsc --noEmit` (expect no errors), `npm run lint` (expect no errors).

- [ ] **Step 5: Commit**

```bash
git add app/cycle
git commit -m "feat: add cycle/payday screen with editable allocations and history"
```

---

## Self-Review (completed during planning)

**Spec coverage (Phase 1 web-core items):**
- Schema + `settings` seed + `user_id`/RLS → Task 2. ✓
- Auth magic-link, user-scoped → Task 6. ✓
- Dashboard / Add / Cycle screens → Tasks 8, 9, 10. ✓
- Payday open/close cycle, all allocations editable (variable-salary-ready) → Tasks 5, 10. ✓
- Free-pool / fixed math, pools may go negative (borrowing-ready) → Task 4. ✓
- Mobile-first PWA shell → Task 7. ✓
- **Deferred to later plans (intentionally, per scope decision):** Telegram button logging (Phase 1b), all AI/cron/alerts (Phases 2–3). The data model and domain logic already accommodate them (`source`, `telegram_chat_id`, `alert_thresholds`, `alerts_fired`).

**Placeholder scan:** none — every step has full code or an exact command.

**Type consistency:** `Category` is the single source in `lib/supabase/types.ts`, re-exported by `lib/domain/types.ts`; `summarizeCycle`/`proposeAllocation`/data-layer signatures match their consumers in Tasks 8–10; `addExpenseAction`/`openCycleAction` read the exact form field names the components render (`amount`, `category`, `note`, `salary`, `savings`, `fixed`, `free`).

**Known follow-ups for Phase 1b / Phase 2 plans:**
- Telegram: `lib/telegram` wrapper + `app/api/telegram/webhook/route.ts` (chat→user via `settings.telegram_chat_id`, service-role client).
- A server-role Supabase client (`SUPABASE_SERVICE_ROLE_KEY`) for webhook/cron paths that bypass RLS and must filter by `user_id` explicitly.
