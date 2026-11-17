import Link from 'next/link'
import { DEMO_INCIDENT, type Incident } from '@/lib/demo'

const ALL: Incident[] = [
  DEMO_INCIDENT,
  {
    id: 'INC-20241029-0031',
    title: 'Auth service latency spike — EU region',
    severity: 'ERROR',
    status: 'RESOLVED',
    detectedAt: '2024-10-29T14:22:00Z',
    resolvedAt:  '2024-10-29T15:04:00Z',
    services: ['auth-service', 'token-store', 'api-gateway'],
    mttr: 42,
    rootCauseConfidence: 0.87,
  },
  {
    id: 'INC-20241027-0019',
    title: 'Search index out of sync after migration',
    severity: 'WARN',
    status: 'RESOLVED',
    detectedAt: '2024-10-27T09:11:00Z',
    resolvedAt:  '2024-10-27T10:40:00Z',
    services: ['search-service', 'catalog-db'],
    mttr: 89,
    rootCauseConfidence: 0.76,
  },
]

const SEV: Record<string, string> = {
  CRITICAL: 'text-red',
  ERROR:    'text-red',
  WARN:     'text-amber',
  INFO:     'text-ink3',
}

const STATUS: Record<string, string> = {
  RESOLVED:     'text-teal',
  INVESTIGATING:'text-fire',
  IDENTIFIED:   'text-amber',
  MITIGATED:    'text-blue',
}

function utc(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    timeZone: 'UTC',
  }) + ' UTC'
}

export default function IncidentsPage() {
  return (
    <div className="flex flex-col flex-1">

      {/* Page header */}
      <div className="px-6 py-5 border-b border-line flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-ink leading-none">Incidents</h1>
          <p className="text-xs text-ink2 mt-1">{ALL.length} incidents · sorted by detection time</p>
        </div>
        <button className="px-3 py-1.5 bg-fire text-white rounded text-xs font-medium hover:opacity-90 transition-opacity">
          + New incident
        </button>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 bg-panel border-b border-line z-10">
            <tr>
              {['Incident', 'Severity', 'Status', 'Detected', 'MTTR', 'Root cause confidence', ''].map(h => (
                <th key={h} className="px-5 py-3 text-left text-2xs text-ink3 font-medium uppercase tracking-widest whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ALL.map(inc => (
              <tr key={inc.id} className="border-b border-line hover:bg-panel2 transition-colors group">
                <td className="px-5 py-3.5">
                  <div className="text-sm font-medium text-ink leading-snug">{inc.title}</div>
                  <div className="mono text-2xs text-ink3 mt-0.5">{inc.id}</div>
                </td>
                <td className="px-5 py-3.5">
                  <span className={`mono text-xs font-medium ${SEV[inc.severity] ?? 'text-ink3'}`}>
                    {inc.severity}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <span className={`text-xs ${STATUS[inc.status] ?? 'text-ink2'}`}>
                    {inc.status.charAt(0) + inc.status.slice(1).toLowerCase()}
                  </span>
                </td>
                <td className="px-5 py-3.5 mono text-xs text-ink2 whitespace-nowrap">
                  {utc(inc.detectedAt)}
                </td>
                <td className="px-5 py-3.5 mono text-xs text-ink2 tabular-nums">
                  {inc.mttr != null ? `${inc.mttr} min` : '—'}
                </td>
                <td className="px-5 py-3.5">
                  {inc.rootCauseConfidence != null ? (
                    <div className="flex items-center gap-2.5">
                      <div className="relative h-1 w-20 bg-line2 rounded-full overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 rounded-full"
                          style={{
                            width: `${inc.rootCauseConfidence * 100}%`,
                            background: inc.rootCauseConfidence >= 0.85 ? 'var(--teal)' : 'var(--amber)',
                          }}
                        />
                      </div>
                      <span className="mono text-xs text-ink2 tabular-nums">
                        {Math.round(inc.rootCauseConfidence * 100)}%
                      </span>
                    </div>
                  ) : '—'}
                </td>
                <td className="px-5 py-3.5 text-right">
                  <Link
                    href={`/incidents/${inc.id}`}
                    className="text-xs text-ink3 group-hover:text-ink2 transition-colors"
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
