// eslint-disable-next-line @typescript-eslint/no-require-imports
const utility = require('utility') as { md5: (str: string) => string }

export type ZpayPayType = 'alipay' | 'wxpay'

/**
 * zpay 签名规则：
 *   按参数名 ASCII 排序（a-z），sign、sign_type、空值不参与签名
 *   拼接成 a=b&c=d 格式，不做 URL 编码
 */
export function buildZpaySignString(params: Record<string, string | undefined | null>): string {
  const sPara: [string, string][] = []
  for (const key in params) {
    const value = params[key]
    if (!value || key === 'sign' || key === 'sign_type') continue
    sPara.push([key, String(value)])
  }
  sPara.sort()
  let prestr = ''
  for (let i = 0; i < sPara.length; i++) {
    const [k, v] = sPara[i]
    prestr += i === sPara.length - 1 ? `${k}=${v}` : `${k}=${v}&`
  }
  return prestr
}

/** MD5 签名，与 zpay 官方示例 utility.md5(str + key) 完全一致 */
export function md5Sign(str: string): string {
  return utility.md5(str)
}

/**
 * 拼接 zpay 跳转 URL（与官方示例一致）：
 *   result = gateway + '?' + str + '&sign=' + sign + '&sign_type=MD5'
 */
export function buildZpayUrl({
  gateway, params, key,
}: {
  gateway: string
  params: Record<string, string | undefined | null>
  key: string
}): string {
  const str  = buildZpaySignString(params)
  const sign = md5Sign(str + key)
  return `${gateway}?${str}&sign=${sign}&sign_type=MD5`
}

/** 金额格式化：保留两位小数 */
export function safeMoneyYuan(value: number): string {
  return value.toFixed(2)
}

/** 订单号：YYYYMMDDHHmmss + 3位随机数 */
export function generateOutTradeNo(): string {
  const d = new Date()
  const pad2 = (n: number) => String(n).padStart(2, '0')
  const pad3 = (n: number) => String(n).padStart(3, '0')
  const ts =
    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}` +
    `${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`
  return `${ts}${pad3(Math.floor(Math.random() * 1000))}`
}
