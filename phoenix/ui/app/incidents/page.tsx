import Link from 'next/link'
import { Badge } from '@/components/ui/Badge'
import { DEMO_INCIDENT, type Incident } from '@/lib/demo'

const INCIDENTS: Incident[] = [
  DEMO_INCIDENT,
  {
    id: 'INC-20241029-0031',
    title: 'Auth service latency spike — EU region',
    severity: 'ERROR',
    status: 'RESOLVED',
    detectedAt: '2024-10-29T14:22:00Z',
    resolvedAt: '2024-10-29T15:04:00Z',
    services: ['auth-service', 'token-store', 'api-gateway'],
    mttr: 42,
    rootCauseConfidence: 0.87,
  },
  {
    id: 'INC-20241027-0019',
    title: 'Search index out of sync post-migration',
    severity: 'WARN',
    status: 'RESOLVED',
    detectedAt: '2024-10-27T09:11:00Z',
    resolvedAt: '2024-10-27T10:40:00Z',
    services: ['search-service', 'catalog-db'],
    mttr: 89,
    rootCauseConfidence: 0.76,
  },
]

function fmt(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    timeZone: 'UTC', timeZoneName: 'short',
  })
}

export default function IncidentsPage() {
  return (
    <div className="max-w-5xl mx-auto w-full px-6 py-10">
      <div className="flex items-baseline justify-between mb-8">
        <div>
          <h1 className="text-xl font-semibold">Incidents</h1>
          <p className="text-text2 text-sm mt-0.5">{INCIDENTS.length} total</p>
        </div>
        <button className="px-3 py-1.5 bg-fire text-white rounded text-sm font-medium hover:bg-fire/90 transition-colors">
          New incident
        </button>
      </div>

      <div className="border border-border rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface2">
              {['Incident', 'Severity', 'Status', 'Detected', 'MTTR', 'Confidence', ''].map(h => (
                <th key={h} className="px-4 py-2.5 text-left text-xs text-text3 uppercase tracking-widest font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {INCIDENTS.map((inc, i) => (
              <tr
                key={inc.id}
                className={`border-b border-border last:border-0 hover:bg-surface2 transition-colors ${i === 0 ? 'bg-fire/[0.03]' : ''}`}
              >
                <td className="px-4 py-3">
                  <div className="font-medium text-sm">{inc.title}</div>
                  <div className="text-text3 mono text-xs mt-0.5">{inc.id}</div>
                </td>
                <td className="px-4 py-3">
                  <Badge label={inc.severity} />
                </td>
                <td className="px-4 py-3">
                  <Badge label={inc.status} />
                </td>
                <td className="px-4 py-3 text-text2 text-xs mono">
                  {fmt(inc.detectedAt)}
                </td>
                <td className="px-4 py-3 text-text2 text-sm tabular-nums">
                  {inc.mttr != null ? `${inc.mttr} m` : '—'}
                </td>
                <td className="px-4 py-3">
                  {inc.rootCauseConfidence != null ? (
                    <div className="flex items-center gap-2">
                      <div className="h-1 w-16 bg-border2 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${inc.rootCauseConfidence * 100}%`,
                            background: inc.rootCauseConfidence > 0.8 ? 'var(--teal)' : 'var(--amber)',
                          }}
                        />
                      </div>
                      <span className="text-xs text-text2 tabular-nums">
                        {Math.round(inc.rootCauseConfidence * 100)}%
                      </span>
                    </div>
                  ) : '—'}
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/incidents/${inc.id}`}
                    className="text-xs text-text2 hover:text-text transition-colors"
                  >
                    Investigate →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
