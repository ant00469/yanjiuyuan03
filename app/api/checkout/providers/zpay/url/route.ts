import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/utils/supabase/server'
import { buildZpayUrl, generateOutTradeNo, safeMoneyYuan, type ZpayPayType } from '../_lib'

export async function POST(request: Request) {
  const supabase = createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  const body = await request.json().catch(() => ({} as any))
  const type: ZpayPayType = body?.type === 'wxpay' ? 'wxpay' : 'alipay'

  const ZPAY_PID = process.env.ZPAY_PID
  const ZPAY_KEY = process.env.ZPAY_KEY
  const gateway = process.env.ZPAY_GATEWAY || 'https://zpayz.cn/submit.php'

  if (!ZPAY_PID || !ZPAY_KEY) {
    return NextResponse.json({ error: 'ZPAY_NOT_CONFIGURED' }, { status: 500 })
  }

  const origin = new URL(request.url).origin
  const notify_url = `${origin}/api/checkout/providers/zpay/webhook`
  const return_url = `${origin}/app`

  const out_trade_no = generateOutTradeNo()
  const money = safeMoneyYuan(0.5)
  const name = '图片评分服务'

  // Create order row (RLS: user can insert own order only)
  const { data: order, error: insertError } = await supabase
    .from('orders')
    .insert({
      user_id: user.id,
      out_trade_no,
      amount_yuan: 0.5,
      status: 'created',
      pay_type: type,
    })
    .select('id,out_trade_no,amount_yuan,status')
    .single()

  if (insertError) {
    console.error('Failed to create order:', insertError)
    return NextResponse.json({ error: 'ORDER_CREATE_FAILED' }, { status: 500 })
  }

  const url = buildZpayUrl({
    gateway,
    key: ZPAY_KEY,
    params: {
      pid: ZPAY_PID,
      type,
      out_trade_no,
      notify_url,
      return_url,
      name,
      money,
      // param will be returned to webhook as-is (optional)
      param: order.id,
    },
  })

  return NextResponse.json({
    url,
    order: {
      id: order.id,
      out_trade_no: order.out_trade_no,
      amount_yuan: order.amount_yuan,
      status: order.status,
    },
  })
}

