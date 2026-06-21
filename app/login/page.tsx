'use client'

import { useActionState } from 'react'
import { signInWithOtp } from './actions'

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(signInWithOtp, undefined)

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">PENIS</h1>
      <p className="text-sm text-neutral-500">
        Personal Expense Navigation Intelligence System
      </p>
      <form action={formAction} className="flex flex-col gap-3">
        <input
          type="email"
          name="email"
          required
          placeholder="you@example.com"
          className="rounded-lg border border-neutral-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-black px-3 py-2 font-medium text-white disabled:opacity-50"
        >
          {pending ? 'Sending…' : 'Send magic link'}
        </button>
      </form>
      {state && (
        <p className={state.ok ? 'text-green-600' : 'text-red-600'}>
          {state.message}
        </p>
      )}
    </main>
  )
}
