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
