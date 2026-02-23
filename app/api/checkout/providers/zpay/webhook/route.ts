import { NextResponse } from 'next/server'
import { createServerAdminClient } from '@/utils/supabase/server'
import { buildZpaySignString, md5Lower } from '../_lib'

function textSuccess() {
  return new NextResponse('success', { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } })
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const search = url.searchParams

  const ZPAY_KEY = process.env.ZPAY_KEY
  const ZPAY_PID = process.env.ZPAY_PID

  if (!ZPAY_KEY || !ZPAY_PID) {
    // still return non-success so gateway retries and you notice misconfig
    return new NextResponse('ZPAY_NOT_CONFIGURED', { status: 500 })
  }

  const payload: Record<string, string> = {}
  for (const [k, v] of search.entries()) payload[k] = v

  const sign = payload.sign
  const sign_type = payload.sign_type

  // quick checks
  if (!sign || (sign_type && sign_type !== 'MD5')) {
    return new NextResponse('invalid', { status: 400 })
  }

  if (payload.pid !== ZPAY_PID) {
    return new NextResponse('invalid', { status: 400 })
  }

  const signStr = buildZpaySignString(payload)
  const expected = md5Lower(signStr + ZPAY_KEY)
  if (expected !== sign) {
    return new NextResponse('invalid', { status: 400 })
  }

  const trade_status = payload.trade_status
  const out_trade_no = payload.out_trade_no
  const trade_no = payload.trade_no || null
  const money = payload.money
  const type = payload.type === 'wxpay' ? 'wxpay' : 'alipay'
  const param = payload.param || null

  if (!out_trade_no) {
    return new NextResponse('invalid', { status: 400 })
  }

  if (trade_status !== 'TRADE_SUCCESS') {
    // non-success payments are still acknowledged to stop retries
    return textSuccess()
  }

  // Amount check (security): must equal 0.50 (string compare after normalization)
  const moneyNum = Number(money)
  if (!Number.isFinite(moneyNum) || Math.abs(moneyNum - 0.5) > 1e-9) {
    return new NextResponse('invalid', { status: 400 })
  }

  const admin = createServerAdminClient()

  // Idempotency: if already paid/consumed, just return success
  const { data: existing, error: readErr } = await admin
    .from('orders')
    .select('id,status,amount_yuan')
    .eq('out_trade_no', out_trade_no)
    .maybeSingle()

  if (readErr) {
    console.error('Webhook read order failed:', readErr)
    return new NextResponse('error', { status: 500 })
  }

  if (!existing) {
    return new NextResponse('invalid', { status: 404 })
  }

  const amount = Number(existing.amount_yuan)
  if (!Number.isFinite(amount) || Math.abs(amount - 0.5) > 1e-9) {
    return new NextResponse('invalid', { status: 400 })
  }

  if (existing.status === 'paid' || existing.status === 'consumed') {
    return textSuccess()
  }

  const { error: updateErr } = await admin
    .from('orders')
    .update({
      status: 'paid',
      trade_no,
      pay_type: type,
      param,
      paid_at: new Date().toISOString(),
    })
    .eq('id', existing.id)
    .eq('status', 'created')

  if (updateErr) {
    console.error('Webhook update order failed:', updateErr)
    // do NOT return success so zpay retries (safer for money flow)
    return new NextResponse('error', { status: 500 })
  }

  return textSuccess()
}

