'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const tabs = [
  { href: '/', label: 'Home' },
  { href: '/add', label: 'Add' },
  { href: '/cycle', label: 'Cycle' },
]

export default function BottomNav() {
  const pathname = usePathname()
  if (pathname.startsWith('/login') || pathname.startsWith('/auth')) return null

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-neutral-200 bg-white">
      {tabs.map((t) => {
        const active = t.href === '/' ? pathname === '/' : pathname.startsWith(t.href)
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`flex-1 py-3 text-center text-sm ${
              active ? 'font-semibold text-black' : 'text-neutral-400'
            }`}
          >
            {t.label}
          </Link>
        )
      })}
    </nav>
  )
}
