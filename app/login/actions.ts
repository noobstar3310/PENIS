'use server'

import { createClient } from '@/lib/supabase/server'

export async function signInWithOtp(
  _prev: { ok: boolean; message: string } | undefined,
  formData: FormData,
): Promise<{ ok: boolean; message: string }> {
  const email = String(formData.get('email') ?? '').trim()
  if (!email) return { ok: false, message: 'Enter your email.' }

  const supabase = await createClient()
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  })
  if (error) return { ok: false, message: error.message }
  return { ok: true, message: 'Check your email for the magic link.' }
}
