'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { CUSTOM_ROUTE_ID, DEMO_BUNDLE, loadCustomBundle, type IncidentBundle } from '@/lib/bundle'

const IncidentContext = createContext<IncidentBundle | null>(null)

/** The incident the current /incidents/[id]/… page renders. */
export function useIncident(): IncidentBundle {
  const bundle = useContext(IncidentContext)
  if (!bundle) throw new Error('useIncident() must be used inside <IncidentProvider>')
  return bundle
}

export function IncidentProvider({ children }: { children: React.ReactNode }) {
  const params = useParams<{ id: string }>()
  const isCustom = params?.id === CUSTOM_ROUTE_ID
  // undefined = still reading localStorage, null = nothing stored
  const [custom, setCustom] = useState<IncidentBundle | null | undefined>(undefined)

  useEffect(() => {
    if (isCustom) setCustom(loadCustomBundle())
  }, [isCustom])

  if (!isCustom) {
    return <IncidentContext.Provider value={DEMO_BUNDLE}>{children}</IncidentContext.Provider>
  }
  if (custom === undefined) {
    return <div className="flex-1 flex items-center justify-center text-sm text-ink3 py-24">Loading analysis…</div>
  }
  if (custom === null) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 py-24 text-center px-6">
        <p className="text-base text-ink2 max-w-md">
          No analysis of your own logs is saved in this browser yet. Paste or upload logs with an API key to create one.
        </p>
        <Link href="/" className="px-5 py-2.5 bg-fire text-white rounded-lg text-sm font-semibold hover:opacity-90">
          ← Analyse logs
        </Link>
      </div>
    )
  }
  return <IncidentContext.Provider value={custom}>{children}</IncidentContext.Provider>
}
