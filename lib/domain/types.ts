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
