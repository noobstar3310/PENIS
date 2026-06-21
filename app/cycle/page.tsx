import { requireUser } from '@/lib/auth'
import { getSettings } from '@/lib/db/settings'
import { getActiveCycle, listCycles } from '@/lib/db/cycles'
import { proposeAllocation } from '@/lib/domain/budget'
import { openCycleAction } from './actions'

export default async function CyclePage() {
  const user = await requireUser()
  const settings = await getSettings(user.id)
  const active = await getActiveCycle(user.id)
  const cycles = await listCycles(user.id)
  const proposed = proposeAllocation(settings)
  const c = settings.currency

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-4">
      <section>
        <h1 className="mb-1 text-xl font-bold">Log salary / new cycle</h1>
        <p className="mb-4 text-sm text-neutral-500">
          {active
            ? 'Starting a new cycle closes your current one.'
            : 'No active cycle yet.'}
        </p>
        <form action={openCycleAction} className="flex flex-col gap-3">
          {(
            [
              ['salary', 'Salary', proposed.salary],
              ['savings', 'Savings + Investment', proposed.savings],
              ['fixed', 'Fixed expenses', proposed.fixed],
              ['free', 'Free spending', proposed.free],
            ] as const
          ).map(([name, label, value]) => (
            <label key={name} className="flex items-center justify-between gap-3">
              <span className="text-sm text-neutral-600">{label}</span>
              <input
                name={name}
                type="number"
                step="0.01"
                min="0"
                defaultValue={value}
                className="w-32 rounded-lg border border-neutral-300 px-3 py-2 text-right"
              />
            </label>
          ))}
          <button type="submit" className="rounded-lg bg-black px-3 py-3 font-medium text-white">
            Start cycle
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">History</h2>
        <ul className="divide-y divide-neutral-100 rounded-xl bg-white">
          {cycles.map((cy) => (
            <li key={cy.id} className="flex justify-between p-3 text-sm">
              <span>{new Date(cy.started_at).toLocaleDateString()}</span>
              <span className="text-neutral-500">
                {cy.status === 'active' ? 'Active' : 'Closed'} · {c}{' '}
                {Number(cy.salary_amount).toFixed(0)}
              </span>
            </li>
          ))}
          {cycles.length === 0 && (
            <li className="p-3 text-sm text-neutral-400">No cycles yet.</li>
          )}
        </ul>
      </section>
    </main>
  )
}
