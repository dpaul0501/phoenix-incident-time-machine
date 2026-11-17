'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function Nav() {
  const path = usePathname()

  return (
    <header className="h-12 flex items-center px-6 border-b border-border bg-surface shrink-0">
      <Link href="/" className="flex items-center gap-2.5 mr-8">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
          <path
            d="M9 1C6 4 3 5.5 3 9a6 6 0 0 0 12 0c0-3.5-3-5-6-8Z"
            fill="var(--fire)"
            fillOpacity="0.9"
          />
          <path
            d="M9 7c-1 1.5-2 2.5-2 4a2 2 0 0 0 4 0c0-1.5-1-2.5-2-4Z"
            fill="var(--bg)"
            fillOpacity="0.6"
          />
        </svg>
        <span className="font-semibold text-text tracking-tight">Phoenix</span>
      </Link>

      <nav className="flex items-center gap-1">
        <NavLink href="/incidents" active={path.startsWith('/incidents')}>
          Incidents
        </NavLink>
        <NavLink href="/graph" active={path === '/graph'}>
          Graph
        </NavLink>
        <NavLink href="/sandbox" active={path === '/sandbox'}>
          Sandbox
        </NavLink>
      </nav>

      <div className="ml-auto flex items-center gap-3">
        <span className="flex items-center gap-1.5 text-teal text-xs mono">
          <span className="w-1.5 h-1.5 rounded-full bg-teal animate-pulse-dot" />
          live
        </span>
      </div>
    </header>
  )
}

function NavLink({
  href,
  active,
  children,
}: {
  href: string
  active: boolean
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className={`px-3 py-1.5 rounded text-sm transition-colors ${
        active
          ? 'text-text bg-surface2'
          : 'text-text2 hover:text-text hover:bg-surface2'
      }`}
    >
      {children}
    </Link>
  )
}
