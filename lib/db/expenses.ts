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
