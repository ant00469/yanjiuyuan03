export const metadata = {
  title: '颜究院 - 登录 / 注册',
  description: 'AI颜值分析平台，登录后即可体验',
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#f7f5f0]">{children}</div>
}
