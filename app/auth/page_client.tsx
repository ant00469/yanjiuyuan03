'use client'

import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'

type Mode = 'signin' | 'signup'

const SpinIcon = () => (
  <svg className="animate-spin h-4 w-4 inline-block mr-2" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
)

export default function AuthPageClient() {
  const searchParams = useSearchParams()
  const supabase = useMemo(() => createClient(), [])
  const redirectTo = searchParams.get('redirect') || '/app'

  const [mode, setMode] = useState<Mode>(searchParams.get('mode') === 'signup' ? 'signup' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreedToTerms, setAgreedToTerms] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const switchMode = (m: Mode) => { setError(null); setNotice(null); setMode(m) }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null); setNotice(null); setLoading(true)
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        window.location.href = redirectTo  // 强制整页跳转，确保 session 完全加载
        return
      }
      if (!agreedToTerms) { setError('请同意服务条款和隐私政策'); setLoading(false); return }
      if (password.length < 6) { setError('密码长度不能少于6个字符'); setLoading(false); return }
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      })
      if (error) throw error
      if (data?.user?.identities?.length === 0) { setError('该邮箱已注册，请直接登录'); switchMode('signin'); setLoading(false); return }
      setNotice('注册成功！请查收验证邮件，点击链接后即可登录。')
      switchMode('signin')
    } catch (err: any) {
      setError(err?.message || (mode === 'signin' ? '登录失败，请检查邮箱和密码' : '注册失败'))
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Hero Banner */}
      <header className="relative overflow-hidden"
        style={{ background: 'linear-gradient(160deg,#5c1111 0%,#7e1f1f 35%,#a63030 65%,#7e1f1f 100%)' }}>
        <div className="absolute inset-0 pointer-events-none opacity-10"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg,transparent,transparent 18px,rgba(255,220,180,0.15) 18px,rgba(255,220,180,0.15) 19px)' }} />
        <div className="absolute -bottom-6 left-0 w-full h-12 pointer-events-none"
          style={{ background: 'linear-gradient(0deg,#f7f5f0 0%,transparent 100%)', borderRadius: '50% 50% 0 0 / 80%' }} />
        <div className="relative px-5 pt-10 pb-14 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="h-px w-10 block" style={{ background: 'linear-gradient(90deg,transparent,#d4af6f)' }} />
            <span className="text-[11px] tracking-[0.25em]" style={{ color: '#e8c97a' }}>AI 颜值鉴定</span>
            <span className="h-px w-10 block" style={{ background: 'linear-gradient(90deg,#d4af6f,transparent)' }} />
          </div>
          <h1 className="text-[52px] font-bold leading-tight mb-2"
            style={{ color: '#f0c060', fontFamily: '"Noto Serif SC","SimSun",serif',
                     textShadow: '0 2px 12px rgba(0,0,0,0.4)', letterSpacing: '0.1em' }}>
            颜究院
          </h1>
          <p className="text-red-100 text-sm mb-1 tracking-wide">AI颜值分析 · 发现你的历史原型</p>
          <p className="text-red-200/70 text-xs mb-5">测测你像哪位历史名人 · 仅需 ¥0.50</p>
          <div className="flex justify-center gap-1">
            {(['signin','signup'] as Mode[]).map((m) => (
              <button key={m} type="button" onClick={() => switchMode(m)}
                className="px-6 py-1.5 rounded-full text-xs font-semibold transition-all"
                style={mode === m ? { background: '#f0c060', color: '#5c1111' } : { color: '#fcd34d' }}>
                {m === 'signin' ? '登录' : '注册'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pt-4 pb-10 space-y-4 max-w-lg mx-auto w-full">
        {/* 特性卡片 */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: '✦', bg: 'bg-rose-50', title: 'AI颜值评分', desc: '五官比例综合评分' },
            { icon: '⚡', bg: 'bg-amber-50', title: '历史名人匹配', desc: '发现你的历史原型' },
            { icon: '◆', bg: 'bg-orange-50', title: '即时出结果', desc: '支付后秒出报告' },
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

        {/* 登录/注册表单 */}
        <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
          <div className="text-center">
            <h2 className="font-bold text-gray-800 text-base">
              {mode === 'signin' ? '欢迎回来 👋' : '加入颜究院 ✨'}
            </h2>
            <p className="text-gray-500 text-sm mt-1">
              {mode === 'signin' ? '登录后即可上传照片，开始 AI 颜值鉴定' : '注册账号，解锁专属颜值档案'}
            </p>
          </div>

          {notice && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm flex items-start gap-2">
              <span className="shrink-0">✅</span><span>{notice}</span>
            </div>
          )}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm flex items-start gap-2">
              <span className="shrink-0">⚠️</span><span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-gray-600 text-xs font-semibold mb-1.5" htmlFor="auth-email">邮箱地址</label>
              <input id="auth-email" type="email" className="form-input w-full text-gray-800"
                placeholder="请输入您的邮箱" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            <div>
              <label className="block text-gray-600 text-xs font-semibold mb-1.5" htmlFor="auth-password">
                {mode === 'signin' ? '密码' : '设置密码'}
              </label>
              <input id="auth-password" type="password" className="form-input w-full text-gray-800"
                placeholder={mode === 'signin' ? '请输入密码' : '至少6个字符'}
                value={password} onChange={(e) => setPassword(e.target.value)} required
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
              {mode === 'signup' && <p className="text-[11px] text-gray-400 mt-1">密码至少需要6个字符</p>}
            </div>
            {mode === 'signup' && (
              <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" className="form-checkbox mt-0.5" checked={agreedToTerms} onChange={(e) => setAgreedToTerms(e.target.checked)} />
                <span className="text-xs text-gray-500">我同意服务条款和隐私政策</span>
              </label>
            )}
            <button type="submit" disabled={loading}
              className="w-full py-3.5 rounded-2xl text-base font-bold shadow-md transition-all active:scale-[0.98] disabled:opacity-50"
              style={{ background: 'linear-gradient(90deg,#c42d2d 0%,#9e2020 100%)', color: '#fff' }}>
              {loading
                ? <span className="flex items-center justify-center"><SpinIcon />{mode === 'signin' ? '登录中...' : '注册中...'}</span>
                : mode === 'signin' ? '登录，开始鉴定 →' : '注册，立即体验 →'
              }
            </button>
          </form>

          <div className="text-center">
            <button type="button" onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
              className="text-sm text-gray-500 hover:text-red-600 transition-colors">
              {mode === 'signin'
                ? <>还没有账号？<span className="text-red-600 font-medium underline underline-offset-2">立即注册</span></>
                : <>已有账号？<span className="text-red-600 font-medium underline underline-offset-2">直接登录</span></>}
            </button>
          </div>
        </div>

        {/* 用户好评 */}
        <div className="bg-white rounded-2xl shadow-sm p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-1 h-4 rounded-full block" style={{ background: '#c42d2d' }} />
            <h3 className="text-sm font-bold text-gray-700">用户好评如潮 🔥</h3>
          </div>
          <div className="space-y-3">
            {[
              { avatar: '👩', name: 'Lisa同学', score: '92分 · 倾国倾城', comment: '太准了！说我像杨贵妃，截图直接发朋友圈了哈哈！' },
              { avatar: '👨', name: '小明哥', score: '85分 · 貌美如花', comment: '五官分析超详细，这也太懂我了吧！' },
              { avatar: '🧑', name: '晓雯', score: '88分 · 貌美如花', comment: '说我有武则天的气场？AI眼光不错！' },
            ].map((r, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-base" style={{ background: 'rgba(196,45,45,0.08)' }}>{r.avatar}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="text-xs font-semibold text-gray-700">{r.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ background:'#fff0f0', color:'#c42d2d', border:'1px solid #f4b8b8' }}>{r.score}</span>
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">{r.comment}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-gray-100 flex justify-center gap-6 text-center">
            {[['12,000+','已鉴定用户'],['98%','好评率'],['¥0.50','一次鉴定']].map(([val,label])=>(
              <div key={label}>
                <div className="text-base font-bold" style={{ color:'#c42d2d' }}>{val}</div>
                <div className="text-[10px] text-gray-400">{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 三步流程 */}
        <div className="bg-white rounded-2xl shadow-sm p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-1 h-4 rounded-full block" style={{ background: '#c42d2d' }} />
            <h3 className="text-sm font-bold text-gray-700">三步轻松完成</h3>
          </div>
          <div className="flex items-center justify-around">
            {([['📝','注册/登录'],['💳','支付¥0.50'],['🎯','获得报告']] as const).map(([icon,label],i)=>(
              <div key={i} className="flex items-center gap-2">
                <div className="text-center">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-1" style={{ background:'rgba(196,45,45,0.08)' }}>
                    <span className="text-lg">{icon}</span>
                  </div>
                  <div className="text-[10px] font-semibold text-gray-600">{label}</div>
                </div>
                {i < 2 && <span className="text-gray-300 text-sm -mt-4">→</span>}
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className="text-center py-6 space-y-1">
        <p className="text-xs font-semibold text-gray-500">颜究院</p>
        <p className="text-[10px] text-gray-400">结果仅供娱乐参考 · 版权所有</p>
      </footer>
    </div>
  )
}

