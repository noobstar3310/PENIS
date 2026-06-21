import type { ExpenseRow } from '@/lib/supabase/types'

export default function ExpenseList({
  expenses,
  currency,
}: {
  expenses: ExpenseRow[]
  currency: string
}) {
  if (expenses.length === 0) {
    return <p className="text-sm text-neutral-400">No expenses yet this cycle.</p>
  }
  return (
    <ul className="divide-y divide-neutral-100 rounded-xl bg-white">
      {expenses.map((e) => (
        <li key={e.id} className="flex items-center justify-between p-3">
          <div>
            <span className="font-medium capitalize">{e.category}</span>
            {e.note && <span className="ml-2 text-sm text-neutral-400">{e.note}</span>}
          </div>
          <span>
            {currency} {Number(e.amount).toFixed(2)}
          </span>
        </li>
      ))}
    </ul>
  )
}
