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
