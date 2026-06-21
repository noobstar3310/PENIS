import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getSettings } from '@/lib/db/settings'
import { getActiveCycle } from '@/lib/db/cycles'
import { getCycleExpenses, listRecentExpenses } from '@/lib/db/expenses'
import { summarizeCycle } from '@/lib/domain/budget'
import EnvelopeBar from '@/components/EnvelopeBar'
import ExpenseList from '@/components/ExpenseList'

export default async function Dashboard() {
  const user = await requireUser()
  const settings = await getSettings(user.id)
  const cycle = await getActiveCycle(user.id)

  if (!cycle) {
    return (
      <main className="mx-auto max-w-md p-4">
        <h1 className="mb-2 text-xl font-bold">No active cycle</h1>
        <p className="mb-4 text-sm text-neutral-500">
          Log your salary to start a budgeting cycle.
        </p>
        <Link href="/cycle" className="rounded-lg bg-black px-4 py-2 text-white">
          Log salary
        </Link>
      </main>
    )
  }

  const [allExpenses, recent] = await Promise.all([
    getCycleExpenses(user.id, cycle.id),
    listRecentExpenses(user.id, cycle.id, 10),
  ])
  const s = summarizeCycle(cycle, allExpenses, new Date())
  const c = settings.currency

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">PENIS</h1>
        <span className="text-sm text-neutral-400">Day {s.daysIntoCycle}</span>
      </header>

      <EnvelopeBar label="Free spending" spent={s.freeSpent} alloc={s.freeAlloc} currency={c} />
      <EnvelopeBar label="Fixed expenses" spent={s.fixedSpent} alloc={s.fixedAlloc} currency={c} />

      <div className="rounded-xl bg-white p-4 text-sm shadow-sm">
        <div className="flex justify-between">
          <span>Savings set aside</span>
          <span>
            {c} {s.savingsAlloc.toFixed(2)}
          </span>
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">Recent</h2>
        <ExpenseList expenses={recent} currency={c} />
      </section>
    </main>
  )
}
