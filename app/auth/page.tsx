import { Suspense } from 'react'
import AuthPageClient from './page_client'

/** Next.js 要求：useSearchParams() 必须被 Suspense 包裹（否则 Vercel 预渲染会失败） */
export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm text-gray-500">Loading...</div>}>
      <AuthPageClient />
    </Suspense>
  )
}
