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
