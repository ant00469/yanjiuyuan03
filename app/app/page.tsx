import { createServerSupabaseClient } from '@/utils/supabase/server'
import AppClient from './page_client'

export default async function AppPage() {
  const supabase = createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // layout already redirects when !user, but keep it safe
  if (!user) {
    return null
  }

  const { data: paidOrder } = await supabase
    .from('orders')
    .select('id,out_trade_no,status,amount_yuan,created_at')
    .eq('status', 'paid')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  return (
    <AppClient
      userId={user.id}
      userEmail={user.email || ''}
      paidOrder={paidOrder ? {
        id: paidOrder.id,
        out_trade_no: paidOrder.out_trade_no,
        status: paidOrder.status,
        amount_yuan: Number(paidOrder.amount_yuan),
      } : null}
    />
  )
}

