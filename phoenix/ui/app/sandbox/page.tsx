import Link from 'next/link'

const SNAPSHOTS = [
  { id: 'SNAP-A1B2', incident: 'INC-20241031-0042', capturedAt: '2024-10-31T23:36:00Z', services: 4, status: 'ACTIVE'  },
  { id: 'SNAP-C3D4', incident: 'INC-20241029-0031', capturedAt: '2024-10-29T14:17:00Z', services: 3, status: 'EXPIRED' },
]

function utc(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    timeZone: 'UTC', day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit',
  }) + ' UTC'
}

export default function SandboxPage() {
  return (
    <div className="flex flex-col flex-1">

      <div className="px-6 py-5 border-b border-line flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-ink leading-none">Sandbox</h1>
          <p className="text-xs text-ink2 mt-1">Isolated simulation environments for incident replay</p>
        </div>
        <button className="px-3 py-1.5 bg-fire text-white rounded text-xs font-medium hover:opacity-90 transition-opacity">
          + New snapshot
        </button>
      </div>

      <div className="flex-1 overflow-auto px-6 py-4 flex flex-col gap-2">
        {SNAPSHOTS.map(snap => (
          <div key={snap.id} className="flex items-center gap-6 px-4 py-3.5 bg-panel border border-line rounded-lg hover:bg-panel2 transition-colors">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="mono text-sm font-medium text-ink">{snap.id}</span>
                <span className={`mono text-2xs px-1.5 py-0.5 rounded border ${
                  snap.status === 'ACTIVE'
                    ? 'text-teal border-teal/20 bg-teal/5'
                    : 'text-ink3 border-line2'
                }`}>
                  {snap.status.toLowerCase()}
                </span>
              </div>
              <div className="mono text-2xs text-ink3 mt-0.5">{snap.incident}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="mono text-2xs text-ink3 uppercase tracking-widest mb-0.5">Captured</div>
              <div className="mono text-xs text-ink2">{utc(snap.capturedAt)}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="mono text-2xs text-ink3 uppercase tracking-widest mb-0.5">Services</div>
              <div className="text-sm font-semibold text-ink tabular-nums">{snap.services}</div>
            </div>
            {snap.status === 'ACTIVE' ? (
              <Link
                href={`/incidents/${snap.incident}/simulation`}
                className="px-3 py-1.5 text-xs rounded border border-line2 text-ink2 hover:text-ink transition-colors shrink-0"
              >
                Run simulation →
              </Link>
            ) : (
              <span className="px-3 py-1.5 text-xs text-ink3 shrink-0">Expired</span>
            )}
          </div>
        ))}
      </div>

    </div>
  )
}
