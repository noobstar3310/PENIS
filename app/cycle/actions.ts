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
