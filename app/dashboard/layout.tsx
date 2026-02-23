import { redirect } from 'next/navigation'

export default function DashboardRedirectLayout({ children }: { children: React.ReactNode }) {
  void children
  redirect('/app')
}

