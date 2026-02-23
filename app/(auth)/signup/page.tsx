import { redirect } from 'next/navigation'

export default async function SignUpRedirect({
  searchParams,
}: {
  searchParams?: { redirect?: string }
}) {
  const params = new URLSearchParams()
  params.set('mode', 'signup')
  if (searchParams?.redirect) params.set('redirect', searchParams.redirect)
  redirect(`/auth?${params.toString()}`)
}
