import { NextResponse } from 'next/server'
import { createServerSupabaseClient, createServerAdminClient } from '@/utils/supabase/server'
import { buildZpaySignString, md5Sign, generateOutTradeNo, safeMoneyYuan, type ZpayPayType } from '../_lib'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })

  const body = await request.json().catch(() => ({} as any))
  const type: ZpayPayType = body?.type === 'wxpay' ? 'wxpay' : 'alipay'

  const ZPAY_PID = process.env.ZPAY_PID
  const ZPAY_KEY = process.env.ZPAY_KEY
  const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || new URL(request.url).origin

  if (!ZPAY_PID || !ZPAY_KEY) return NextResponse.json({ error: 'ZPAY_NOT_CONFIGURED' }, { status: 500 })

  const out_trade_no = generateOutTradeNo()
  const money = safeMoneyYuan(0.5)
  const name  = '颜究院·AI颜值鉴定'

  // ── 1. 创建订单记录 ────────────────────────────────────────
  const admin = createServerAdminClient()
  const { data: txn, error: insertError } = await admin
    .from('zpay_transactions')
    .insert({
      user_id: user.id, out_trade_no, product_name: name,
      amount_yuan: 0.5, pay_type: type, status: 'pending', param: user.id,
    })
    .select('id, out_trade_no, amount_yuan, status')
    .single()

  if (insertError) {
    console.error('[zpay/url] insert failed:', insertError)
    return NextResponse.json({ error: 'ORDER_CREATE_FAILED' }, { status: 500 })
  }

  const notify_url = `${BASE_URL}/api/checkout/providers/zpay/webhook`
  const return_url = `${BASE_URL}/app`

  const params: Record<string, string> = {
    pid: ZPAY_PID, type, out_trade_no,
    notify_url, return_url, name, money, param: user.id,
  }

  // ── 2. 签名并构建 URL ─────────────────────────────────────
  const signStr = buildZpaySignString(params)
  const sign = md5Sign(signStr + ZPAY_KEY)
  const gateway = process.env.ZPAY_GATEWAY || 'https://zpayz.cn/submit.php'
  const submitUrl = `${gateway}?${signStr}&sign=${sign}&sign_type=MD5`

  console.log('[zpay/url] ✅ 订单创建成功:', out_trade_no, '跳转 URL 已生成')

  // ── 3. 直接返回 URL（由前端在新窗口打开 zpay 页面）────────
  // 不在服务端 fetch zpay（会 ConnectTimeout），让浏览器直接访问
  return NextResponse.json({
    url: submitUrl,
    order: {
      id:           txn.id,
      out_trade_no: txn.out_trade_no,
      amount_yuan:  txn.amount_yuan,
      status:       txn.status,
    },
  })
}
