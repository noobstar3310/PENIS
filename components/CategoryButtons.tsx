'use client'

import { useState } from 'react'
import type { Category } from '@/lib/supabase/types'

const CATEGORIES: Category[] = ['food', 'wants', 'other', 'fixed', 'savings']

export default function CategoryButtons() {
  const [selected, setSelected] = useState<Category>('food')
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm text-neutral-500">Category</span>
      <input type="hidden" name="category" value={selected} />
      <div className="grid grid-cols-3 gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setSelected(c)}
            className={`rounded-lg border px-3 py-3 capitalize ${
              selected === c
                ? 'border-black bg-black text-white'
                : 'border-neutral-300 bg-white'
            }`}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  )
}
