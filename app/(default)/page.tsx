import { redirect } from 'next/navigation'
import { createServerSupabaseClient } from '@/utils/supabase/server'

export default async function Home() {
  const supabase = createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  redirect(user ? '/app' : '/auth?mode=signin&redirect=/app')
}
