'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function Nav() {
  const path = usePathname()
  const onIncident = path.startsWith('/incidents/INC-')

  return (
    <header className="h-11 flex items-center px-5 border-b border-line bg-panel shrink-0 gap-4">

      <Link href="/" className="flex items-center gap-2 mr-2 group">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M8 0.5C5.5 3.5 2 5 2 8.5a6 6 0 0 0 12 0C14 5 10.5 3.5 8 0.5Z" fill="var(--fire)" />
          <path d="M8 6C6.8 7.5 6 8.8 6 10.5a2 2 0 0 0 4 0C10 8.8 9.2 7.5 8 6Z" fill="var(--bg)" fillOpacity=".55" />
        </svg>
        <span className="font-semibold text-ink tracking-tight leading-none">Phoenix</span>
      </Link>

      <div className="vr h-4" />

      <nav className="flex items-center gap-0.5">
        {[
          { href: '/incidents', label: 'Incidents', match: '/incidents' },
          { href: '/graph',     label: 'Graph',     match: '/graph'     },
          { href: '/sandbox',   label: 'Sandbox',   match: '/sandbox'   },
        ].map(({ href, label, match }) => (
          <Link
            key={href}
            href={href}
            className={`px-2.5 py-1 rounded text-sm transition-colors leading-none ${
              path.startsWith(match)
                ? 'text-ink bg-panel2'
                : 'text-ink2 hover:text-ink hover:bg-panel2'
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-3">
        {onIncident && (
          <Link
            href={`${path.split('/').slice(0, 3).join('/')}/report`}
            className="text-xs text-ink2 hover:text-ink transition-colors"
          >
            Postmortem
          </Link>
        )}
        <div className="flex items-center gap-1.5 text-teal text-xs mono">
          <span className="w-1.5 h-1.5 rounded-full bg-teal animate-pulse-slow" />
          live
        </div>
      </div>

    </header>
  )
}
