'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function Nav() {
  const path = usePathname() ?? ''
  const onIncident = /^\/incidents\/(INC-|custom)/.test(path)
  const incidentBase = onIncident ? path.split('/').slice(0, 3).join('/') : ''

  return (
    <header className="h-14 flex items-center px-6 border-b border-line bg-panel shrink-0 gap-5">

      <Link href="/" className="flex items-center gap-2.5 mr-1 group">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M10 1C6.5 4.5 3 6.5 3 11a7 7 0 0 0 14 0C17 6.5 13.5 4.5 10 1Z" fill="var(--fire)" />
          <path d="M10 7.5c-1.6 2-3 3.5-3 5.5a3 3 0 0 0 6 0c0-2-1.4-3.5-3-5.5Z" fill="var(--bg)" fillOpacity=".55" />
        </svg>
        <span className="font-semibold text-base text-ink tracking-tight leading-none">Phoenix</span>
      </Link>

      <div className="vr h-5" />

      <nav className="flex items-center gap-0.5">
        {[
          { href: '/incidents', label: 'Incidents', match: '/incidents' },
          { href: '/graph',     label: 'Graph',     match: '/graph'     },
          { href: '/sandbox',   label: 'Sandbox',   match: '/sandbox'   },
          { href: '/demo',      label: '▶ Demo',    match: '/demo'      },
        ].map(({ href, label, match }) => (
          <Link
            key={href}
            href={href}
            className={`px-3 py-1.5 rounded text-sm transition-colors leading-none ${
              href === '/demo'
                ? path === '/demo'
                  ? 'text-fire bg-fire/10 font-medium'
                  : 'text-fire/70 hover:text-fire hover:bg-fire/10 font-medium'
                : path.startsWith(match)
                  ? 'text-ink bg-panel2'
                  : 'text-ink2 hover:text-ink hover:bg-panel2'
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-4">
        {onIncident && (
          <Link
            href={`${incidentBase}/report`}
            className="text-sm text-ink2 hover:text-ink transition-colors"
          >
            Postmortem
          </Link>
        )}
        <div className="flex items-center gap-2 text-teal text-sm mono">
          <span className="w-2 h-2 rounded-full bg-teal animate-pulse-slow" />
          live
        </div>
      </div>

    </header>
  )
}
