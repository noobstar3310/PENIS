import { createClient } from '@/lib/supabase/server'
import type { SettingsRow } from '@/lib/supabase/types'

export async function getSettings(userId: string): Promise<SettingsRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .eq('user_id', userId)
    .single()
  if (error) throw error
  return data
}
