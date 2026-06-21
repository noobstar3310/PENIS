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
