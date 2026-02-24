/* ──────────────────────────────────────────────────────────────
   颜究院 · Express AI 分析服务
   ┌────────────────────────────────────────────────────────────┐
   │  启动: npm run server            (生产)                    │
   │        npm run server:dev        (开发, 文件变动自动重启)  │
   │        npm run dev:all           (Next.js + Express 一起)  │
   └────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────── */

// 加载 .env.local（Next.js 约定）和 .env（兜底）
require('dotenv').config({ path: '.env.local' })
require('dotenv').config()

const express = require('express')
const cors    = require('cors')
const { OpenAI } = require('openai')

// ── 配置 ─────────────────────────────────────────────────────
const PORT     = parseInt(process.env.BACKEND_PORT  || '3001', 10)
const API_KEY  = process.env.DASHSCOPE_API_KEY
const MODEL    = process.env.DASHSCOPE_MODEL || 'qwen-vl-max'
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL   || 'http://localhost:3000'

if (!API_KEY) {
  console.error('\n[颜究院] ⛔  缺少 DASHSCOPE_API_KEY！\n  请在 .env.local 中添加：\n  DASHSCOPE_API_KEY=sk-xxxx\n')
  process.exit(1)
}

// ── OpenAI 兼容客户端（可用于纯文本模型）────────────────────
// 注意：视觉/多模态(VL)模型的 base64 图片不经过此客户端，
// 需直接调用 DashScope 原生多模态 API（见 callQwenVL 函数）。
const openai = new OpenAI({
  apiKey:  API_KEY,
  baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
})

// ── DashScope 原生多模态 API 调用（支持 base64 图片）────────
// OpenAI 兼容端点不支持 data: URI，原生端点才支持 base64。
async function callQwenVL(imageBase64, mimeType, prompt) {
  const resp = await fetch(
    'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        input: {
          messages: [
            {
              role: 'user',
              content: [
                { image: `data:${mimeType};base64,${imageBase64}` },
                { text: prompt },
              ],
            },
          ],
        },
        parameters: { temperature: 0.7 },
      }),
    }
  )

  const data = await resp.json().catch(() => ({}))

  if (!resp.ok) {
    const msg = data?.message || data?.error?.message || `DashScope HTTP ${resp.status}`
    const err = new Error(msg)
    err.status = resp.status
    throw err
  }

  // 原生 API 的 content 可能是 string 或 [{text:...}] 数组
  const content = data?.output?.choices?.[0]?.message?.content
  if (Array.isArray(content)) {
    return content.map(c => c?.text || '').join('')
  }
  return typeof content === 'string' ? content : ''
}

// ── Express ───────────────────────────────────────────────────
const app = express()

// CORS：允许 Next.js 前端域名访问
// 开发：localhost / 127.0.0.1 任意端口均放行（Next.js 可能在 3000/3001/3002 等）
// 生产：通过 NEXT_PUBLIC_SITE_URL 精确控制
app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true)   // curl / 服务端调用不带 Origin

    // 开发环境：localhost 和 127.0.0.1 任意端口全部放行
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return cb(null, true)
    }

    // 生产环境：匹配配置的 SITE_URL
    if (SITE_URL && origin === SITE_URL) return cb(null, true)

    cb(new Error(`[CORS] 拒绝来自 ${origin} 的请求`))
  },
  methods: ['GET', 'POST', 'OPTIONS'],
}))

// JSON body：支持最大 ~15 MB base64 图片
app.use(express.json({ limit: '20mb' }))

// ── 颜值分析 Prompt ──────────────────────────────────────────
const ANALYZE_PROMPT = `你是一位资深的 AI 颜值分析师，擅长通过五官特征进行历史人物气质匹配。
请仔细观察图片中人物的五官，给出专业且有趣的颜值鉴定报告。

请严格以如下 JSON 格式返回结果（直接输出 JSON，不要用 markdown 代码块包裹）：
{
  "score": <整数，0-100，颜值综合评分>,
  "level": "<从以下四个等级中选一：倾国倾城 | 貌美如花 | 清秀可人 | 平平无奇>",
  "features": {
    "face_shape": "<脸型描述及点评，如：鹅蛋脸，轮廓柔和圆润>",
    "eyes":       "<眼睛特征和评价>",
    "nose":       "<鼻子特征和评价>",
    "mouth":      "<嘴巴/唇形特征和评价>",
    "skin":       "<肤质观感评价>",
    "symmetry":   "<面部对称性分析>"
  },
  "celebrity_match": "<最神似的历史名人或当代明星，附上一句神似理由>",
  "dynasty":         "<若有历史气质，写出朝代与身份；无则写"现代都市感"等>",
  "style":           "<整体气质风格，如：温婉大方、英气逼人、清新脱俗、御姐范儿等>",
  "highlights":      ["<外貌亮点1>", "<外貌亮点2>", "<外貌亮点3>"],
  "comment":         "<综合颜值点评，100字以内，语气亲切有趣>"
}

如果图片中没有清晰可辨的人脸，只返回：
{"error": "未检测到清晰人脸，请上传正面、光线充足的照片"}`

// ── POST /api/analyze ─────────────────────────────────────────
app.post('/api/analyze', async (req, res) => {
  const { imageBase64, mimeType = 'image/jpeg' } = req.body || {}

  if (!imageBase64) {
    return res.status(400).json({ error: '缺少 imageBase64 字段' })
  }

  // 简单校验 mimeType，防止注入
  const safeMime = /^image\/(jpeg|png|webp|gif|bmp)$/.test(mimeType)
    ? mimeType
    : 'image/jpeg'

  try {
    // 使用原生 DashScope 多模态 API（支持 base64），
    // OpenAI 兼容端点不支持 data: URI 格式的图片。
    const raw = await callQwenVL(imageBase64, safeMime, ANALYZE_PROMPT)

    // ── 健壮的 JSON 提取 ──────────────────────────────────────
    let parsed
    try {
      // 优先直接解析
      parsed = JSON.parse(raw)
    } catch {
      // 尝试提取 ```json ... ``` 或 ```...``` 块
      const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/)
      if (fenced) {
        try { parsed = JSON.parse(fenced[1].trim()) }
        catch { /* fall through */ }
      }
      if (!parsed) {
        // 尝试提取第一个 {...} 块
        const block = raw.match(/\{[\s\S]*\}/)
        if (block) {
          try { parsed = JSON.parse(block[0]) }
          catch { /* fall through */ }
        }
      }
      if (!parsed) {
        parsed = { error: '模型返回内容无法解析，请重试', raw }
      }
    }

    return res.json(parsed)

  } catch (err) {
    const msg    = err?.message    || '服务器内部错误'
    const status = err?.status     || 500
    console.error(`[/api/analyze] 调用失败 (${status}):`, msg)
    return res.status(status).json({ error: msg })
  }
})

// ── GET /health ───────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ ok: true, model: MODEL, port: PORT })
})

// ── 启动 ──────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🎨  颜究院 AI Server 已启动`)
  console.log(`    地址：http://localhost:${PORT}`)
  console.log(`    模型：${MODEL}`)
  console.log(`    健康：http://localhost:${PORT}/health\n`)
})
