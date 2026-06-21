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
