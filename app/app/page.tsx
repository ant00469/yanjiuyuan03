import { createServerSupabaseClient } from '@/utils/supabase/server'
import AppClient from './page_client'

export const metadata = {
  title: '颜究院 - AI颜值鉴定',
  description: 'AI颜值分析，发现你的历史原型',
}

export default async function AppPage() {
  const supabase = createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // layout 已经处理未登录重定向，这里做安全兜底
  if (!user) return null

  return <AppClient userEmail={user.email || ''} />
}
