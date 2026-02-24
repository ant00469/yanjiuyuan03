import { NextResponse } from 'next/server'
import { createServerSupabaseClient, createServerAdminClient } from '@/utils/supabase/server'

export async function POST(request: Request) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })

  const body = await request.json().catch(() => ({} as any))
  const txnId = typeof body?.txnId === 'string' ? body.txnId.trim() : ''
  if (!txnId) return NextResponse.json({ error: 'MISSING_TXN_ID' }, { status: 400 })

  const admin = createServerAdminClient()
  await admin
    .from('zpay_transactions')
    .update({ status: 'consumed' })
    .eq('id', txnId)
    .eq('user_id', user.id)
    .eq('status', 'paid')

  return NextResponse.json({ ok: true })
}
