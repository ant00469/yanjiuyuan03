'use client'

import { useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'

type Mode = 'signin' | 'signup'

function normalizeMode(value: string | null): Mode {
  return value === 'signup' ? 'signup' : 'signin'
}

export default function AuthPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = useMemo(() => createClient(), [])

  const redirectTo = searchParams.get('redirect') || '/app'
  const [mode, setMode] = useState<Mode>(normalizeMode(searchParams.get('mode')))

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreedToTerms, setAgreedToTerms] = useState(true)

  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const setModeAndUrl = (nextMode: Mode) => {
    setError(null)
    setNotice(null)
    setMode(nextMode)

    const params = new URLSearchParams(searchParams.toString())
    params.set('mode', nextMode)
    router.replace(`/auth?${params.toString()}`)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setLoading(true)

    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error

        router.refresh()
        router.replace(redirectTo)
        return
      }

      // signup
      if (!agreedToTerms) {
        setError('请同意服务条款和隐私政策')
        return
      }

      if (password.length < 6) {
        setError('密码长度不能少于6个字符')
        return
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (error) throw error

      // 已注册但未确认邮箱
      if (data?.user?.identities?.length === 0) {
        setError('该邮箱已注册，请检查邮箱或直接登录')
        setModeAndUrl('signin')
        return
      }

      setNotice('注册成功：我们已向您的邮箱发送验证邮件，请点击邮件链接完成验证后再登录。')
      setModeAndUrl('signin')
    } catch (err: any) {
      console.error('Auth failed:', err)
      setError(err?.message || (mode === 'signin' ? '登录失败，请检查您的邮箱和密码' : '注册失败，请稍后再试'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div className="max-w-3xl mx-auto text-center pb-8">
        <h1 className="h2 font-cabinet-grotesk">{mode === 'signin' ? '登录' : '注册'}</h1>
        <p className="text-gray-600 mt-2">登录后即可上传/拍照并完成支付与评分</p>
      </div>

      <div className="max-w-sm mx-auto">
        <div className="flex items-center justify-center gap-2 mb-6">
          <button
            type="button"
            onClick={() => setModeAndUrl('signin')}
            className={`px-4 py-2 rounded-md text-sm font-medium border ${
              mode === 'signin' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-200'
            }`}
          >
            登录
          </button>
          <button
            type="button"
            onClick={() => setModeAndUrl('signup')}
            className={`px-4 py-2 rounded-md text-sm font-medium border ${
              mode === 'signup' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-200'
            }`}
          >
            注册
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {notice && (
            <div className="bg-blue-50 text-blue-700 p-3 rounded mb-4 text-sm">
              {notice}
            </div>
          )}
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded mb-4 text-sm">
              {error}
            </div>
          )}

          <div className="flex flex-wrap mb-4">
            <div className="w-full">
              <label className="block text-gray-500 text-sm font-medium mb-1" htmlFor="email">
                邮箱
              </label>
              <input
                id="email"
                type="email"
                className="form-input w-full text-gray-800"
                placeholder="请输入您的邮箱"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="flex flex-wrap mb-4">
            <div className="w-full">
              <label className="block text-gray-500 text-sm font-medium mb-1" htmlFor="password">
                密码
              </label>
              <input
                id="password"
                type="password"
                className="form-input w-full text-gray-800"
                placeholder={mode === 'signin' ? '请输入您的密码' : '请设置您的密码（至少6位）'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {mode === 'signup' && <p className="text-xs text-gray-500 mt-1">密码至少需要6个字符</p>}
            </div>
          </div>

          {mode === 'signup' && (
            <div className="mt-5 mb-2">
              <label className="flex items-start">
                <input
                  type="checkbox"
                  className="form-checkbox mt-0.5"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  required
                />
                <span className="text-sm text-gray-500 ml-3">
                  我同意服务条款和隐私政策。
                </span>
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between mt-6">
            <Link
              className="font-medium text-sm sm:text-base text-blue-600 decoration-blue-600 decoration-2 underline-offset-2 hover:underline"
              href={mode === 'signin' ? '/auth?mode=signup' : '/auth?mode=signin'}
              onClick={(e) => {
                e.preventDefault()
                setModeAndUrl(mode === 'signin' ? 'signup' : 'signin')
              }}
            >
              {mode === 'signin' ? '注册新账号' : '返回登录'}
            </Link>
            <div className="ml-2">
              <button
                type="submit"
                className="btn-sm text-white bg-blue-600 hover:bg-blue-700 shadow-sm"
                disabled={loading}
              >
                {loading ? (mode === 'signin' ? '登录中...' : '注册中...') : (mode === 'signin' ? '登录' : '注册')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </>
  )
}

