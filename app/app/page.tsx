import { createServerSupabaseClient, createServerAdminClient } from '@/utils/supabase/server'
import AppClient from './page_client'

export const metadata = {
  title: '颜究院 - AI颜值鉴定',
  description: 'AI颜值分析，发现你的历史原型',
}

export type PaidTxn = {
  id: string
  out_trade_no: string
  amount_yuan: number
}

export default async function AppPage() {
  const supabase = createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  // 查询当前用户是否有 paid 状态的交易（admin client 绕过 RLS）
  const admin = createServerAdminClient()
  const { data: paidTxn } = await admin
    .from('zpay_transactions')
    .select('id, out_trade_no, amount_yuan')
    .eq('user_id', user.id)
    .eq('status', 'paid')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  return (
    <AppClient
      userEmail={user.email || ''}
      paidTxn={paidTxn
        ? { id: paidTxn.id, out_trade_no: paidTxn.out_trade_no, amount_yuan: Number(paidTxn.amount_yuan) }
        : null
      }
    />
  )
}
