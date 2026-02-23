import { NextResponse } from 'next/server'
import { createServerAdminClient, createServerSupabaseClient } from '@/utils/supabase/server'

function extractJson(text: string): any | null {
  try {
    return JSON.parse(text)
  } catch {}
  // try to find the first {...} block
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) return null
  try {
    return JSON.parse(m[0])
  } catch {
    return null
  }
}

async function scoreWithDashScope(imageUrl: string) {
  const apiKey = process.env.DASHSCOPE_API_KEY
  const model = process.env.DASHSCOPE_MODEL || 'qwen-vl-max'

  if (!apiKey) {
    throw new Error('DASHSCOPE_NOT_CONFIGURED')
  }

  const prompt =
    '请你作为严格的图片审美与质量评审，对图片进行0-100分打分，并给出不超过120字中文评价。' +
    '只输出严格JSON，不要输出多余内容：{"score": 0-100, "comment": "..." }'

  const resp = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      input: {
        messages: [
          {
            role: 'user',
            content: [
              { image: imageUrl },
              { text: prompt },
            ],
          },
        ],
      },
      parameters: {
        temperature: 0.2,
      },
    }),
  })

  const data = await resp.json().catch(() => null as any)
  if (!resp.ok) {
    console.error('DashScope error:', data)
    throw new Error('DASHSCOPE_CALL_FAILED')
  }

  const content = data?.output?.choices?.[0]?.message?.content
  // sometimes content is array, sometimes string
  const text =
    Array.isArray(content)
      ? content.map((c: any) => (typeof c?.text === 'string' ? c.text : '')).join('\n')
      : (typeof content === 'string' ? content : '')

  const json = extractJson(text)
  if (!json || typeof json.score !== 'number' || typeof json.comment !== 'string') {
    return { score: 0, comment: text || '模型返回格式不符合预期', raw: data }
  }

  return { score: json.score, comment: json.comment, raw: data }
}

export async function POST(request: Request) {
  const supabase = createServerSupabaseClient()
  const admin = createServerAdminClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  const body = await request.json().catch(() => ({} as any))
  const orderId = String(body?.orderId || '')
  const imagePath = String(body?.imagePath || '')

  if (!orderId || !imagePath) {
    return NextResponse.json({ error: 'BAD_REQUEST' }, { status: 400 })
  }

  // Verify order is paid and belongs to user (RLS enforces user_id)
  const { data: order, error: orderErr } = await supabase
    .from('orders')
    .select('id,status,amount_yuan,user_id')
    .eq('id', orderId)
    .maybeSingle()

  if (orderErr) {
    console.error('Read order failed:', orderErr)
    return NextResponse.json({ error: 'ORDER_READ_FAILED' }, { status: 500 })
  }

  if (!order) {
    return NextResponse.json({ error: 'ORDER_NOT_FOUND' }, { status: 404 })
  }

  if (order.status !== 'paid') {
    return NextResponse.json({ error: 'ORDER_NOT_PAID' }, { status: 400 })
  }

  // Create signed URL for the uploaded image (bucket must exist: photos)
  const { data: signed, error: signedErr } = await admin.storage
    .from('photos')
    .createSignedUrl(imagePath, 60)

  if (signedErr || !signed?.signedUrl) {
    console.error('Create signed url failed:', signedErr)
    return NextResponse.json({ error: 'SIGNED_URL_FAILED' }, { status: 500 })
  }

  const scoring = await scoreWithDashScope(signed.signedUrl)

  // Consume order (idempotent)
  const { error: updateErr } = await admin
    .from('orders')
    .update({
      status: 'consumed',
      image_path: imagePath,
      score_json: scoring,
    })
    .eq('id', orderId)
    .eq('user_id', user.id)
    .eq('status', 'paid')

  if (updateErr) {
    console.error('Consume order failed:', updateErr)
    return NextResponse.json({ error: 'ORDER_CONSUME_FAILED' }, { status: 500 })
  }

  return NextResponse.json({
    score: scoring.score,
    comment: scoring.comment,
  })
}

