import crypto from 'crypto'

export type ZpayPayType = 'alipay' | 'wxpay'

export function buildZpaySignString(params: Record<string, string | undefined | null>) {
  const entries = Object.entries(params)
    .filter(([key, value]) => {
      if (key === 'sign' || key === 'sign_type') return false
      if (value === undefined || value === null) return false
      if (String(value).length === 0) return false
      return true
    })
    .map(([key, value]) => [key, String(value)] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))

  return entries.map(([k, v]) => `${k}=${v}`).join('&')
}

export function md5Lower(input: string) {
  return crypto.createHash('md5').update(input, 'utf8').digest('hex').toLowerCase()
}

export function buildZpayUrl({
  gateway,
  params,
  key,
}: {
  gateway: string
  params: Record<string, string | undefined | null>
  key: string
}) {
  const signStr = buildZpaySignString(params)
  const sign = md5Lower(signStr + key)

  const urlParams = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue
    if (String(v).length === 0) continue
    urlParams.set(k, String(v))
  }
  urlParams.set('sign', sign)
  urlParams.set('sign_type', 'MD5')

  return `${gateway}?${urlParams.toString()}`
}

export function safeMoneyYuan(value: number) {
  // keep 2 decimals max; zpay wants a string like "0.50"
  return value.toFixed(2)
}

export function generateOutTradeNo() {
  // YYYYMMDDHHmmss + 3 random digits
  const d = new Date()
  const pad2 = (n: number) => String(n).padStart(2, '0')
  const pad3 = (n: number) => String(n).padStart(3, '0')
  const ts =
    `${d.getFullYear()}` +
    `${pad2(d.getMonth() + 1)}` +
    `${pad2(d.getDate())}` +
    `${pad2(d.getHours())}` +
    `${pad2(d.getMinutes())}` +
    `${pad2(d.getSeconds())}`
  const rnd = pad3(Math.floor(Math.random() * 1000))
  return `${ts}${rnd}`
}

