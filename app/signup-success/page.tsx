import { redirect } from 'next/navigation'

export default function SignupSuccessRedirect() {
  redirect('/auth?mode=signin')
}

