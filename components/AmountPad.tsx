'use client'

import { useState } from 'react'

export default function AmountPad() {
  const [value, setValue] = useState('')
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm text-neutral-500">Amount</span>
      <input
        name="amount"
        aria-label="Amount"
        inputMode="decimal"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ''))}
        placeholder="0.00"
        className="rounded-lg border border-neutral-300 px-3 py-3 text-2xl"
      />
    </label>
  )
}
