import { NextResponse } from 'next/server'
import { createServerSupabaseClient, createServerAdminClient } from '@/utils/supabase/server'

/**
 * GET /api/checkout/poll?out_trade_no=xxx
 * 轮询订单支付状态（前端每 2s 调用一次）
 */
export async function GET(request: Request) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const out_trade_no = searchParams.get('out_trade_no')
  if (!out_trade_no) return NextResponse.json({ error: 'MISSING_ORDER_NO' }, { status: 400 })

  const admin = createServerAdminClient()
  const { data: txn } = await admin
    .from('zpay_transactions')
    .select('id, status, out_trade_no, amount_yuan, paid_at')
    .eq('user_id', user.id)
    .eq('out_trade_no', out_trade_no)
    .maybeSingle()

  if (!txn) return NextResponse.json({ status: 'not_found' })

  return NextResponse.json({
    status: txn.status,           // pending | paid | consumed | failed
    paid: txn.status === 'paid',  // 快捷判断
    txnId: txn.id,
    out_trade_no: txn.out_trade_no,
  })
}
