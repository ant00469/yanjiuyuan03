import { redirect } from 'next/navigation'

export default async function SignInRedirect({
  searchParams,
}: {
  searchParams?: { redirect?: string }
}) {
  const params = new URLSearchParams()
  params.set('mode', 'signin')
  if (searchParams?.redirect) params.set('redirect', searchParams.redirect)
  redirect(`/auth?${params.toString()}`)
}
