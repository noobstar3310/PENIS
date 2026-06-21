export type Category = 'savings' | 'fixed' | 'food' | 'wants' | 'other'
export type CycleStatus = 'active' | 'closed'
export type ExpenseSource = 'web' | 'telegram'

// NOTE: these are `type` aliases, not interfaces, on purpose. supabase-js's
// schema generics require each Row to satisfy `Record<string, unknown>`, and
// TS interfaces lack the implicit index signature that object-literal type
// aliases have. Using `interface` here makes the typed client collapse to `never`.
export type SettingsRow = {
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

export type CycleRow = {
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

export type ExpenseRow = {
  id: string
  user_id: string
  cycle_id: string
  amount: number
  category: Category
  note: string | null
  source: ExpenseSource
  created_at: string
}

// Minimal typing for supabase-js generics. The shape (Views/Functions/Enums/
// CompositeTypes + per-table Relationships) matches what supabase-js's
// GenericSchema expects; omitting them collapses insert/update args to `never`.
type TableShape<Row> = {
  Row: Row
  Insert: Partial<Row>
  Update: Partial<Row>
  Relationships: []
}

export interface Database {
  public: {
    Tables: {
      settings: TableShape<SettingsRow>
      cycles: TableShape<CycleRow>
      expenses: TableShape<ExpenseRow>
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: {
      category: Category
      cycle_status: CycleStatus
      expense_source: ExpenseSource
    }
    CompositeTypes: Record<string, never>
  }
}
