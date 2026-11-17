import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'PHOENIX: Incident Time Machine',
  description: 'AI-powered incident reconstruction — causal investigation, historical replay, sandboxed simulation',
  icons: {
    icon: '/favicon.ico',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-phoenix-bg text-white min-h-screen`}>
        <div className="flex flex-col min-h-screen">
          <header className="border-b border-phoenix-border bg-phoenix-surface px-6 py-3 flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xl">🔥</span>
              <span className="font-mono text-phoenix-fire font-bold tracking-wider text-sm uppercase">
                PHOENIX
              </span>
              <span className="text-phoenix-muted text-xs font-mono">
                Incident Time Machine
              </span>
            </div>
            <div className="flex-1" />
            <nav className="flex items-center gap-6 text-sm">
              <a href="/incidents" className="text-phoenix-muted hover:text-white transition-colors">
                Incidents
              </a>
              <a href="/docs" className="text-phoenix-muted hover:text-white transition-colors">
                API Docs
              </a>
            </nav>
          </header>
          <main className="flex-1">
            {children}
          </main>
        </div>
      </body>
    </html>
  )
}
