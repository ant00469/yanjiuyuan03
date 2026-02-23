'use client'

import Image from 'next/image'
import { useRef, useState } from 'react'

// ── 分析结果类型 ──────────────────────────────────────────────
type Features = {
  face_shape?: string
  eyes?:       string
  nose?:       string
  mouth?:      string
  skin?:       string
  symmetry?:   string
}

type AnalysisResult = {
  score?:           number
  level?:           string
  features?:        Features
  celebrity_match?: string
  dynasty?:         string
  style?:           string
  highlights?:      string[]
  comment?:         string
  error?:           string
  raw?:             string
}

// ── 工具函数：File → base64 ───────────────────────────────────
function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      const [meta, base64] = dataUrl.split(',')
      const mimeType = meta.match(/:(.*?);/)?.[1] || 'image/jpeg'
      resolve({ base64, mimeType })
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

// ── 五官字段中文标签 ──────────────────────────────────────────
const FEATURE_LABELS: Record<string, string> = {
  face_shape: '脸型',
  eyes:       '眼睛',
  nose:       '鼻子',
  mouth:      '嘴巴',
  skin:       '肤质',
  symmetry:   '对称性',
}

// ── 颜值等级对应色值 ──────────────────────────────────────────
const LEVEL_STYLE: Record<string, { bg: string; text: string }> = {
  '倾国倾城': { bg: '#f0c060', text: '#5c1111' },
  '貌美如花': { bg: '#f4a0c0', text: '#7a1040' },
  '清秀可人': { bg: '#a0d4b8', text: '#1a5c38' },
  '平平无奇': { bg: '#d0ccc8', text: '#444444' },
}

// ── SVG 图标 ──────────────────────────────────────────────────
const CameraIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
      d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
      d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
)

const SpinIcon = () => (
  <svg className="animate-spin h-5 w-5 inline-block mr-2" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
)

// ── 主组件 ────────────────────────────────────────────────────
export default function AppClient({ userEmail }: { userEmail: string }) {
  const [busy,         setBusy]         = useState(false)
  const [error,        setError]        = useState<string | null>(null)
  const [result,       setResult]       = useState<AnalysisResult | null>(null)
  const [preview,      setPreview]      = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const cameraInputRef  = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  // Express 服务器地址（NEXT_PUBLIC_ 变量在构建时替换）
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001'

  // ── 核心：转 base64 → 发送给 Express → 展示结果 ────────────
  const analyzeImage = async (file: File) => {
    setError(null)
    setResult(null)
    setBusy(true)
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('图片不能超过 5 MB，请压缩后再试')
      if (!file.type.startsWith('image/'))  throw new Error('只支持图片文件（JPG / PNG / WEBP）')

      const { base64, mimeType } = await fileToBase64(file)

      const res = await fetch(`${BACKEND_URL}/api/analyze`, {
        method:  'POST',
        headers: { 'content-type': 'application/json' },
        body:    JSON.stringify({ imageBase64: base64, mimeType }),
      })

      const json: AnalysisResult = await res.json()

      // 服务端返回了业务级错误
      if (json.error) throw new Error(json.error)
      if (!res.ok)    throw new Error('服务器错误，请稍后重试')

      setResult(json)
    } catch (e: any) {
      setError(e?.message || '分析失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  // ── 文件选择 ──────────────────────────────────────────────
  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // 允许重复选同一文件
    if (!file) return
    setSelectedFile(file)
    setPreview(URL.createObjectURL(file))
    setResult(null)
    setError(null)
  }

  const reset = () => {
    setResult(null)
    setPreview(null)
    setSelectedFile(null)
    setError(null)
  }

  // ── 退出登录 ──────────────────────────────────────────────
  const signOut = async () => {
    const { createClient } = await import('@/utils/supabase/client')
    await createClient().auth.signOut()
    window.location.href = '/auth'
  }

  /* ════════════════════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════════════════════ */
  return (
    <div className="min-h-screen flex flex-col">

      {/* ── Hero Banner ──────────────────────────────────── */}
      <header
        className="relative overflow-hidden"
        style={{ background: 'linear-gradient(160deg,#5c1111 0%,#7e1f1f 35%,#a63030 65%,#7e1f1f 100%)' }}
      >
        {/* 斜纹纹理 */}
        <div className="absolute inset-0 pointer-events-none opacity-10"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg,transparent,transparent 18px,rgba(255,220,180,0.15) 18px,rgba(255,220,180,0.15) 19px)' }}
        />
        {/* 波浪过渡 */}
        <div className="absolute -bottom-6 left-0 w-full h-12 pointer-events-none"
          style={{ background: 'linear-gradient(0deg,#f7f5f0 0%,transparent 100%)', borderRadius: '50% 50% 0 0 / 80%' }}
        />
        <div className="relative px-5 pt-10 pb-14 text-center">
          {/* — AI 颜值鉴定 — */}
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="h-px w-10 block" style={{ background: 'linear-gradient(90deg,transparent,#d4af6f)' }} />
            <span className="text-[11px] tracking-[0.25em]" style={{ color: '#e8c97a' }}>AI 颜值鉴定</span>
            <span className="h-px w-10 block" style={{ background: 'linear-gradient(90deg,#d4af6f,transparent)' }} />
          </div>

          {/* 颜究院 */}
          <h1 className="text-[52px] font-bold leading-tight mb-2"
            style={{ color: '#f0c060', fontFamily: '"Noto Serif SC","SimSun",serif',
                     textShadow: '0 2px 12px rgba(0,0,0,0.4),0 0 30px rgba(240,192,96,0.2)',
                     letterSpacing: '0.1em' }}>
            颜究院
          </h1>

          <p className="text-red-100 text-sm mb-1 tracking-wide">AI颜值分析 · 发现你的历史原型</p>
          <p className="text-red-200/70 text-xs mb-5">测测你像哪位历史名人</p>

          {/* 标签 */}
          <div className="flex justify-center gap-2 flex-wrap">
            {['五官分析', '名人匹配', '颜值档案'].map((tag) => (
              <span key={tag} className="px-4 py-1 rounded-full text-[11px] font-medium"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(240,192,96,0.35)', color: '#f5dfa0' }}>
                {tag}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* ── 主内容 ───────────────────────────────────────── */}
      <main className="flex-1 px-4 pt-4 pb-10 space-y-4 max-w-lg mx-auto w-full">

        {/* 特性卡片 */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: '✦', bg: 'bg-rose-50',   title: 'AI颜值评分',   desc: '基于五官比例、面部对称性综合评分' },
            { icon: '⚡', bg: 'bg-amber-50',  title: '历史名人匹配', desc: '找出与你最相似的历史名人' },
            { icon: '◆', bg: 'bg-orange-50', title: '趣味颜值报告', desc: '生成专属档案，一键分享朋友圈' },
          ].map(({ icon, bg, title, desc }) => (
            <div key={title} className="bg-white rounded-2xl p-3 text-center shadow-sm">
              <div className={`w-10 h-10 rounded-full ${bg} flex items-center justify-center mx-auto mb-2`}>
                <span className="text-base">{icon}</span>
              </div>
              <p className="text-[11px] font-bold text-gray-800 leading-tight">{title}</p>
              <p className="text-[9px] text-gray-400 mt-1 leading-tight">{desc}</p>
            </div>
          ))}
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="bg-red-50 text-red-600 px-4 py-3 rounded-2xl text-sm flex items-start gap-2">
            <span className="text-base mt-0.5 shrink-0">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* ════════════════════════════════════════════════
            RESULT 卡片
        ════════════════════════════════════════════════ */}
        {result && !result.error ? (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">

            {/* 评分顶部 */}
            <div className="px-5 py-6 text-center relative overflow-hidden"
              style={{ background: 'linear-gradient(135deg,#5c1111,#a63030)' }}>
              <div className="absolute inset-0 opacity-10"
                style={{ backgroundImage: 'repeating-linear-gradient(45deg,transparent,transparent 10px,rgba(255,220,180,0.2) 10px,rgba(255,220,180,0.2) 11px)' }}
              />
              <div className="relative z-10">
                {/* 等级标签 */}
                {result.level && (
                  <span className="inline-block px-3 py-0.5 rounded-full text-[10px] font-bold mb-3"
                    style={{
                      background: LEVEL_STYLE[result.level]?.bg  || '#f0c060',
                      color:      LEVEL_STYLE[result.level]?.text || '#5c1111',
                    }}>
                    {result.level}
                  </span>
                )}
                {/* 分数 */}
                <div className="text-7xl font-bold leading-none"
                  style={{ color: '#f0c060', textShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>
                  {result.score}
                </div>
                <div className="text-red-200/70 text-xs mt-1">颜值评分 / 100</div>
                {result.style && (
                  <div className="mt-2 text-red-100/90 text-sm">✨ {result.style}</div>
                )}
              </div>
            </div>

            {/* 照片预览 + 名人匹配 */}
            <div className="px-4 pt-4 flex items-start gap-3">
              {preview && (
                <Image src={preview} alt="你的照片" width={80} height={80}
                  className="rounded-xl object-cover shadow-sm shrink-0 w-20 h-20" unoptimized />
              )}
              {result.celebrity_match && (
                <div className="flex-1 bg-amber-50 rounded-xl p-3 min-w-0">
                  <p className="text-[10px] text-amber-700 font-semibold mb-1">🏛️ 历史名人匹配</p>
                  <p className="text-sm text-gray-800 leading-snug break-words">{result.celebrity_match}</p>
                  {result.dynasty && (
                    <p className="text-[10px] text-amber-600/80 mt-1">{result.dynasty}</p>
                  )}
                </div>
              )}
            </div>

            {/* 颜值亮点 */}
            {result.highlights && result.highlights.length > 0 && (
              <div className="px-4 pt-4">
                <p className="text-xs font-bold text-gray-600 mb-2">✦ 颜值亮点</p>
                <div className="flex flex-wrap gap-2">
                  {result.highlights.map((h, i) => (
                    <span key={i}
                      className="px-3 py-1 rounded-full text-xs font-medium"
                      style={{ background: '#fff0f0', color: '#c42d2d', border: '1px solid #f4b8b8' }}>
                      {h}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 五官分析网格 */}
            {result.features && (
              <div className="px-4 pt-4">
                <p className="text-xs font-bold text-gray-600 mb-2">🔍 五官分析</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.entries(result.features) as [string, string | undefined][])
                    .filter(([, v]) => v)
                    .map(([key, val]) => (
                      <div key={key} className="bg-gray-50 rounded-xl p-3">
                        <p className="text-[10px] font-semibold text-gray-400 mb-0.5">
                          {FEATURE_LABELS[key] || key}
                        </p>
                        <p className="text-[11px] text-gray-700 leading-tight">{val}</p>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* 综合点评 */}
            {result.comment && (
              <div className="px-4 pt-4">
                <p className="text-xs font-bold text-gray-600 mb-2">💬 综合点评</p>
                <div className="bg-rose-50/60 rounded-xl p-3">
                  <p className="text-sm text-gray-700 leading-relaxed">{result.comment}</p>
                </div>
              </div>
            )}

            {/* 再次鉴定 */}
            <div className="px-4 py-5">
              <button onClick={reset}
                className="w-full py-3 rounded-xl text-sm font-semibold transition-colors active:scale-[0.98]"
                style={{ color: '#a63030', border: '1px solid #f4b8b8', background: '#fff5f5' }}>
                再次鉴定
              </button>
            </div>
          </div>

        ) : (
          /* ════════════════════════════════════════════════
              UPLOAD 区域
          ════════════════════════════════════════════════ */
          <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3">

            {/* 区块标题 */}
            <div className="flex items-center gap-2">
              <span className="w-1 h-5 rounded-full block" style={{ background: '#c42d2d' }} />
              <h2 className="font-bold text-gray-800 text-sm">上传照片</h2>
            </div>

            {/* 上传区 */}
            <div
              className="rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-colors"
              style={{
                borderColor: preview ? '#f4a8a8' : '#f4c0c0',
                background:  preview ? '#ffffff' : 'rgba(250,240,240,0.45)',
                minHeight:   preview ? 200 : 160,
              }}
              onClick={() => galleryInputRef.current?.click()}
            >
              {preview ? (
                <Image src={preview} alt="预览" width={300} height={220}
                  className="object-contain max-h-56 w-auto rounded-xl" unoptimized />
              ) : (
                <>
                  <div className="w-16 h-16 rounded-full flex items-center justify-center mb-3"
                    style={{ background: 'rgba(196,45,45,0.08)' }}>
                    <CameraIcon className="w-8 h-8 text-red-300" />
                  </div>
                  <p className="text-gray-600 text-sm font-medium">点击上传照片</p>
                  <p className="text-gray-400 text-xs mt-1">支持 JPG / PNG，最大 5 MB</p>
                </>
              )}
            </div>

            {/* 隐藏 input */}
            <input ref={cameraInputRef}  type="file" accept="image/*" capture="environment" onChange={onFileChange} className="hidden" />
            <input ref={galleryInputRef} type="file" accept="image/*"                        onChange={onFileChange} className="hidden" />

            {/* 拍照 / 相册 按钮 */}
            <div className="grid grid-cols-2 gap-3">
              <button type="button" disabled={busy}
                onClick={() => cameraInputRef.current?.click()}
                className="flex items-center justify-center gap-2 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 active:scale-[0.97] transition-all disabled:opacity-40">
                <span className="text-base">📷</span> 拍照
              </button>
              <button type="button" disabled={busy}
                onClick={() => galleryInputRef.current?.click()}
                className="flex items-center justify-center gap-2 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 active:scale-[0.97] transition-all disabled:opacity-40">
                <span className="text-base">🖼️</span> 相册上传
              </button>
            </div>
          </div>
        )}

        {/* ── 主操作按钮（未出结果时显示）─────────────────── */}
        {!result && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => selectedFile && analyzeImage(selectedFile)}
              disabled={!selectedFile || busy}
              className="w-full py-4 rounded-2xl text-base font-bold shadow-md transition-all active:scale-[0.98]"
              style={
                !selectedFile || busy
                  ? { background: '#d4c8b8', color: '#b0a090', cursor: 'not-allowed' }
                  : { background: 'linear-gradient(90deg,#c42d2d 0%,#9e2020 100%)', color: '#fff' }
              }
            >
              {busy ? (
                <span className="flex items-center justify-center">
                  <SpinIcon />AI 鉴定中，请稍候...
                </span>
              ) : selectedFile ? '开始 AI 颜值鉴定' : '请先上传照片'}
            </button>
            <p className="text-center text-xs text-gray-400">AI 分析 · 即时出结果 · 仅供娱乐</p>
          </div>
        )}

        {/* ── 当前账号 / 退出 ───────────────────────────── */}
        <div className="flex items-center justify-between px-1 pt-1">
          <p className="text-[11px] text-gray-400 truncate max-w-[70%]">账号：{userEmail}</p>
          <button type="button" onClick={signOut}
            className="text-[11px] text-gray-400 hover:text-red-500 transition-colors shrink-0">
            退出登录
          </button>
        </div>

      </main>

      {/* ── 页脚 ─────────────────────────────────────────── */}
      <footer className="text-center py-6 space-y-1">
        <p className="text-xs font-semibold text-gray-500">颜究院</p>
        <p className="text-[10px] text-gray-400">结果仅供娱乐参考 · 版权所有</p>
      </footer>
    </div>
  )
}
