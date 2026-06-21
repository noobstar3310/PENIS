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
