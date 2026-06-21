export default function EnvelopeBar({
  label,
  spent,
  alloc,
  currency,
}: {
  label: string
  spent: number
  alloc: number
  currency: string
}) {
  const remaining = alloc - spent
  const pct = alloc > 0 ? Math.min(100, Math.round((spent / alloc) * 100)) : 0
  const over = remaining < 0
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <div className="flex items-baseline justify-between">
        <span className="font-medium">{label}</span>
        <span className={over ? 'text-red-600' : 'text-neutral-700'}>
          {currency} {remaining.toFixed(2)} left
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
        <div
          className={`h-full ${over ? 'bg-red-500' : 'bg-black'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1 text-xs text-neutral-400">
        {currency} {spent.toFixed(2)} of {alloc.toFixed(2)}
      </div>
    </div>
  )
}
