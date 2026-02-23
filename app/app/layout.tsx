import { createServerSupabaseClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth?mode=signin&redirect=/app')
  }

  // Full-bleed layout – hero header extends edge-to-edge on mobile
  return <div className="min-h-screen bg-[#f7f5f0]">{children}</div>
}
