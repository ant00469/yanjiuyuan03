import { NextResponse } from 'next/server'
import { createServerAdminClient } from '@/utils/supabase/server'
import { buildZpaySignString, md5Sign } from '../_lib'

function textSuccess() {
  return new NextResponse('success', { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } })
}

async function handleInfoCallback(infoBase64: string, zpayKey: string) {
  let info: Record<string, string>
  try {
    info = JSON.parse(Buffer.from(infoBase64, 'base64').toString('utf-8'))
  } catch { return new NextResponse('invalid', { status: 400 }) }

  console.log('[zpay/webhook] info callback:', info)
  const moneyNum = Number(info.money)
  if (!Number.isFinite(moneyNum) || Math.abs(moneyNum - 0.5) > 1e-9) return new NextResponse('invalid', { status: 400 })

  const admin = createServerAdminClient()
  const cutoff = new Date(Date.now() - 2 * 3600000).toISOString()
  const { data: txn } = await admin.from('zpay_transactions').select('id,status').eq('status','pending').eq('amount_yuan',0.5).gte('created_at',cutoff).order('created_at',{ascending:false}).limit(1).maybeSingle()
  if (!txn || txn.status === 'paid') return textSuccess()

  await admin.from('zpay_transactions').update({ status:'paid', trade_no: info.id||null, pay_type: info.type==='wxpay'?'wxpay':'alipay', notify_raw: info, paid_at: new Date().toISOString() }).eq('id', txn.id).eq('status','pending')
  console.log('[zpay/webhook] info paid OK', { txn_id: txn.id })
  return textSuccess()
}

async function handleStandardCallback(payload: Record<string,string>, zpayKey: string, zpayPid: string) {
  const { sign, sign_type, pid, trade_status, out_trade_no, trade_no, money, type, param } = payload
  if (!sign || (sign_type && sign_type !== 'MD5')) return new NextResponse('invalid',{status:400})
  if (pid !== zpayPid) return new NextResponse('invalid',{status:400})

  const expected = md5Sign(buildZpaySignString(payload) + zpayKey)
  if (expected !== sign) return new NextResponse('invalid',{status:400})
  if (!out_trade_no) return new NextResponse('invalid',{status:400})
  if (trade_status !== 'TRADE_SUCCESS') return textSuccess()

  const moneyNum = Number(money)
  if (!Number.isFinite(moneyNum) || Math.abs(moneyNum-0.5)>1e-9) return new NextResponse('invalid',{status:400})

  const admin = createServerAdminClient()
  const { data: existing, error: readErr } = await admin.from('zpay_transactions').select('id,status,amount_yuan').eq('out_trade_no',out_trade_no).maybeSingle()
  if (readErr) return new NextResponse('error',{status:500})
  if (!existing) return new NextResponse('invalid',{status:404})

  const dbAmt = Number(existing.amount_yuan)
  if (!Number.isFinite(dbAmt) || Math.abs(dbAmt-0.5)>1e-9) return new NextResponse('invalid',{status:400})
  if (existing.status === 'paid' || existing.status === 'consumed') return textSuccess()

  const { error: upErr } = await admin.from('zpay_transactions').update({ status:'paid', trade_no: trade_no||null, pay_type: type==='wxpay'?'wxpay':'alipay', param: param||null, notify_raw: payload, paid_at: new Date().toISOString() }).eq('id',existing.id).eq('status','pending')
  if (upErr) return new NextResponse('error',{status:500})

  console.log('[zpay/webhook] standard paid OK', { out_trade_no })
  return textSuccess()
}

async function handleRequest(request: Request) {
  const ZPAY_KEY = process.env.ZPAY_KEY
  const ZPAY_PID = process.env.ZPAY_PID
  if (!ZPAY_KEY || !ZPAY_PID) return new NextResponse('config_error',{status:500})

  const url = new URL(request.url)

  // 合并 GET 和 POST 参数
  const p: Record<string,string> = {}
  url.searchParams.forEach((v,k) => { p[k] = v })

  // 如果是 POST，也读取 body
  if (request.method === 'POST') {
    try {
      const ct = request.headers.get('content-type') || ''
      if (ct.includes('json')) {
        const json = await request.json()
        Object.entries(json).forEach(([k,v]) => { if (typeof v === 'string') p[k] = v })
      } else {
        const text = await request.text()
        new URLSearchParams(text).forEach((v,k) => { p[k] = v })
      }
    } catch {}
  }

  console.log('[zpay/webhook] 收到回调:', request.method, Object.keys(p))

  // info 回调（base64 encoded）
  const info = p['info'] || url.searchParams.get('info')
  if (info) return handleInfoCallback(info, ZPAY_KEY)

  return handleStandardCallback(p, ZPAY_KEY, ZPAY_PID)
}

export async function GET(request: Request) { return handleRequest(request) }
export async function POST(request: Request) { return handleRequest(request) }
