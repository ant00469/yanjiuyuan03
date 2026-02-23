'use client'

import Image from 'next/image'
import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'

type PayType = 'alipay' | 'wxpay'

type PaidOrder = {
  id: string
  out_trade_no: string
  status: 'paid'
  amount_yuan: number
}

/* ─────────────────────────────────────────────
   SVG icons (inline, no extra dependency)
───────────────────────────────────────────── */
const CameraIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
      d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
      d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
)

const SpinIcon = () => (
  <svg className="animate-spin h-5 w-5 text-white inline-block mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
)

/* ─────────────────────────────────────────────
   Main component
───────────────────────────────────────────── */
export default function AppClient({
  userId,
  userEmail,
  paidOrder,
}: {
  userId: string
  userEmail: string
  paidOrder: PaidOrder | null
}) {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  const [payType, setPayType] = useState<PayType>('alipay')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ score: number; comment: string } | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  /* ── Payment ── */
  const startPay = async () => {
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/checkout/providers/zpay/url', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: payType }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'PAY_URL_FAILED')
      if (!json?.url) throw new Error('PAY_URL_MISSING')
      window.location.href = json.url
    } catch (e: any) {
      setError(e?.message || '获取支付链接失败，请稍后重试')
      setBusy(false)
    }
  }

  /* ── Upload & Score ── */
  const uploadAndScore = async (file: File) => {
    setError(null)
    setResult(null)
    setBusy(true)
    try {
      if (!paidOrder) throw new Error('NO_PAID_ORDER')
      if (!file.type.startsWith('image/')) throw new Error('只支持图片文件（JPG / PNG）')
      if (file.size > 5 * 1024 * 1024) throw new Error('图片不能超过 5 MB')

      const ext = file.name.split('.').pop() || 'jpg'
      const path = `${userId}/${paidOrder.id}/${Date.now()}.${ext}`

      const { error: uploadErr } = await supabase.storage
        .from('photos')
        .upload(path, file, { upsert: false, contentType: file.type })
      if (uploadErr) throw uploadErr

      const res = await fetch('/api/score', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ orderId: paidOrder.id, imagePath: path }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'SCORE_FAILED')

      setResult({ score: json.score, comment: json.comment })
      router.refresh()
    } catch (e: any) {
      setError(e?.message || '上传 / 评分失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  /* ── File picker handler ── */
  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setSelectedFile(file)
    setPreview(URL.createObjectURL(file))
    setResult(null)
    setError(null)
  }

  /* ── Main action button ── */
  const handleAction = () => {
    if (busy) return
    if (paidOrder) {
      if (selectedFile) uploadAndScore(selectedFile)
    } else {
      if (selectedFile) startPay()
    }
  }

  const actionLabel = () => {
    if (busy) return '处理中...'
    if (!selectedFile) return '请先上传照片'
    if (!paidOrder) return '支付 0.5 元开始鉴定'
    return '立即开始鉴定'
  }
  const actionDisabled = busy || !selectedFile

  /* ── Reset ── */
  const reset = () => {
    setResult(null)
    setPreview(null)
    setSelectedFile(null)
    setError(null)
    router.refresh()
  }

  /* ════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════ */
  return (
    <div className="min-h-screen flex flex-col">

      {/* ── Hero banner ────────────────────────────────── */}
      <header
        className="relative overflow-hidden"
        style={{
          background: 'linear-gradient(160deg, #5c1111 0%, #7e1f1f 35%, #a63030 65%, #7e1f1f 100%)',
        }}
      >
        {/* subtle diagonal stripe texture */}
        <div
          className="absolute inset-0 pointer-events-none opacity-10"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg,transparent,transparent 18px,rgba(255,220,180,0.15) 18px,rgba(255,220,180,0.15) 19px)',
          }}
        />
        {/* wave blobs */}
        <div className="absolute -bottom-6 left-0 w-full h-12 pointer-events-none" style={{
          background: 'linear-gradient(0deg, #f7f5f0 0%, transparent 100%)',
          borderRadius: '50% 50% 0 0 / 80%',
        }} />

        <div className="relative px-5 pt-10 pb-14 text-center">
          {/* — AI 颜值鉴定 — */}
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="h-px w-10 block" style={{ background: 'linear-gradient(90deg,transparent,#d4af6f)' }} />
            <span className="text-[11px] tracking-[0.25em]" style={{ color: '#e8c97a' }}>AI 颜值鉴定</span>
            <span className="h-px w-10 block" style={{ background: 'linear-gradient(90deg,#d4af6f,transparent)' }} />
          </div>

          {/* 颜究院 */}
          <h1
            className="text-[52px] font-bold leading-tight mb-2"
            style={{
              color: '#f0c060',
              fontFamily: '"Noto Serif SC", "SimSun", serif',
              textShadow: '0 2px 12px rgba(0,0,0,0.4), 0 0 30px rgba(240,192,96,0.2)',
              letterSpacing: '0.1em',
            }}
          >
            颜究院
          </h1>

          <p className="text-red-100 text-sm mb-1 tracking-wide">AI颜值分析 · 发现你的历史原型</p>
          <p className="text-red-200/70 text-xs mb-5">测测你像哪位历史名人</p>

          {/* Tag pills */}
          <div className="flex justify-center gap-2 flex-wrap">
            {['五官分析', '名人匹配', '颜值档案'].map((tag) => (
              <span
                key={tag}
                className="px-4 py-1 rounded-full text-[11px] font-medium"
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(240,192,96,0.35)',
                  color: '#f5dfa0',
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* ── Body ────────────────────────────────────────── */}
      <main className="flex-1 px-4 pt-4 pb-10 space-y-4 max-w-lg mx-auto w-full">

        {/* Feature cards */}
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

        {/* Error banner */}
        {error && (
          <div className="bg-red-50 text-red-600 px-4 py-3 rounded-2xl text-sm flex items-start gap-2">
            <span className="text-base mt-0.5">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* ── Paid order banner (logged back after payment) ── */}
        {paidOrder && !result && (
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-2xl text-sm"
            style={{ background: 'linear-gradient(90deg,#fff5f5,#fff9f0)', border: '1px solid #f4c0a0' }}
          >
            <span className="text-green-500 text-lg">✓</span>
            <p className="text-gray-700">支付成功！请上传照片开始鉴定。</p>
          </div>
        )}

        {/* ── RESULT card ── */}
        {result ? (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            {/* Result header */}
            <div
              className="px-5 py-4 text-center"
              style={{ background: 'linear-gradient(135deg,#7e1f1f,#a63030)' }}
            >
              <p className="text-yellow-200/80 text-xs mb-1">你的颜值评分</p>
              <div className="text-6xl font-bold" style={{ color: '#f0c060' }}>
                {result.score}
              </div>
              <p className="text-red-100 text-xs mt-1">/ 100 分</p>
            </div>

            {/* Uploaded photo preview */}
            {preview && (
              <div className="flex justify-center py-4 border-b border-gray-100">
                <Image
                  src={preview}
                  alt="你的照片"
                  width={180}
                  height={180}
                  className="rounded-xl object-cover shadow-sm"
                  unoptimized
                />
              </div>
            )}

            {/* Comment */}
            <div className="px-5 py-4">
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{result.comment}</p>
            </div>

            {/* Re-score */}
            <div className="px-4 pb-5">
              <button
                onClick={reset}
                className="w-full py-3 rounded-xl text-sm font-semibold border"
                style={{ color: '#a63030', borderColor: '#f4b8b8', background: '#fff5f5' }}
              >
                再次鉴定
              </button>
            </div>
          </div>

        ) : (
          /* ── UPLOAD / PAY section ── */
          <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3">

            {/* Section heading */}
            <div className="flex items-center gap-2">
              <span className="w-1 h-5 rounded-full block" style={{ background: '#c42d2d' }} />
              <h2 className="font-bold text-gray-800 text-sm">上传照片</h2>
            </div>

            {/* Upload zone */}
            <div
              className="relative rounded-2xl overflow-hidden border-2 border-dashed cursor-pointer flex flex-col items-center justify-center transition-colors"
              style={{
                borderColor: preview ? '#f4a8a8' : '#f4c0c0',
                background: preview ? '#fff' : 'rgba(250,240,240,0.5)',
                minHeight: preview ? 200 : 160,
              }}
              onClick={() => galleryInputRef.current?.click()}
            >
              {preview ? (
                <Image
                  src={preview}
                  alt="预览"
                  width={280}
                  height={200}
                  className="object-contain max-h-52 w-auto rounded-xl"
                  unoptimized
                />
              ) : (
                <>
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center mb-3"
                    style={{ background: 'rgba(196,45,45,0.08)' }}
                  >
                    <CameraIcon className="w-8 h-8 text-red-300" />
                  </div>
                  <p className="text-gray-600 text-sm font-medium">点击上传照片</p>
                  <p className="text-gray-400 text-xs mt-1">支持 JPG / PNG，最大 5 MB</p>
                </>
              )}
            </div>

            {/* Hidden inputs */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={onFileChange}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={onFileChange}
              className="hidden"
            />

            {/* 拍照 / 相册 buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={busy}
                className="flex items-center justify-center gap-2 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 active:scale-95 transition-all disabled:opacity-40"
              >
                <span className="text-base">📷</span> 拍照
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                disabled={busy}
                className="flex items-center justify-center gap-2 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 active:scale-95 transition-all disabled:opacity-40"
              >
                <span className="text-base">🖼️</span> 相册上传
              </button>
            </div>

            {/* Pay type selector (only when photo selected & not yet paid) */}
            {selectedFile && !paidOrder && (
              <div className="flex items-center gap-6 px-1">
                <span className="text-xs text-gray-500">支付方式</span>
                {(['alipay', 'wxpay'] as PayType[]).map((t) => (
                  <label key={t} className="flex items-center gap-1.5 text-sm text-gray-600 cursor-pointer">
                    <input
                      type="radio"
                      name="payType"
                      value={t}
                      checked={payType === t}
                      onChange={() => setPayType(t)}
                      className="accent-red-500"
                    />
                    {t === 'alipay' ? '支付宝' : '微信支付'}
                  </label>
                ))}
              </div>
            )}

            {/* Refresh hint (for users returning from payment) */}
            {!paidOrder && (
              <button
                type="button"
                className="w-full text-[11px] text-gray-400 py-1 hover:text-gray-500"
                onClick={() => window.location.reload()}
              >
                已完成支付？点击刷新状态
              </button>
            )}
          </div>
        )}

        {/* ── Action button ── */}
        {!result && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleAction}
              disabled={actionDisabled}
              className="w-full py-4 rounded-2xl text-base font-bold shadow-md transition-all active:scale-[0.98]"
              style={
                actionDisabled
                  ? { background: '#d4c8b8', color: '#b0a090', cursor: 'not-allowed' }
                  : { background: 'linear-gradient(90deg, #c42d2d 0%, #9e2020 100%)', color: '#fff' }
              }
            >
              {busy ? (
                <span className="flex items-center justify-center">
                  <SpinIcon />
                  处理中...
                </span>
              ) : (
                actionLabel()
              )}
            </button>
            <p className="text-center text-xs text-gray-400">仅需0.5元 · 安全支付 · 即时出结果</p>
          </div>
        )}

        {/* ── User info (small) ── */}
        <div className="flex items-center justify-between px-1">
          <p className="text-[11px] text-gray-400">当前账号：{userEmail}</p>
          <button
            type="button"
            className="text-[11px] text-gray-400 hover:text-red-500"
            onClick={async () => {
              const supaClient = createClient()
              await supaClient.auth.signOut()
              window.location.href = '/auth'
            }}
          >
            退出登录
          </button>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="text-center py-6 space-y-1">
        <p className="text-xs font-semibold text-gray-500">颜究院</p>
        <p className="text-[10px] text-gray-400">结果仅供娱乐参考 · 版权所有</p>
      </footer>

    </div>
  )
}
