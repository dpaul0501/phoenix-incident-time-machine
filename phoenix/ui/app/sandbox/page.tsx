import Link from 'next/link'
import { Card } from '@/components/ui/Card'

export default function SandboxPage() {
  const snapshots = [
    { id: 'SNAP-A1B2', incident: 'INC-20241031-0042', capturedAt: '2024-10-31T23:36:00Z', services: 4, status: 'ACTIVE' },
    { id: 'SNAP-C3D4', incident: 'INC-20241029-0031', capturedAt: '2024-10-29T14:17:00Z', services: 3, status: 'EXPIRED' },
  ]

  return (
    <div className="max-w-4xl mx-auto w-full px-6 py-10">
      <div className="flex items-baseline justify-between mb-8">
        <h1 className="text-xl font-semibold">Sandbox</h1>
        <button className="px-3 py-1.5 bg-fire text-white rounded text-sm font-medium hover:bg-fire/90 transition-colors">
          New snapshot
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {snapshots.map(snap => (
          <Card key={snap.id} className="p-4 flex items-center gap-6">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm mono">{snap.id}</span>
                <span className={`text-[9px] mono uppercase px-1.5 py-0.5 rounded border ${snap.status === 'ACTIVE' ? 'text-teal border-teal/20 bg-teal/5' : 'text-text3 border-border2 bg-surface2'}`}>
                  {snap.status}
                </span>
              </div>
              <div className="text-text3 text-xs mono mt-0.5">{snap.incident}</div>
            </div>
            <div className="text-right">
              <div className="text-text3 text-xs">Captured</div>
              <div className="mono text-xs text-text2">
                {new Date(snap.capturedAt).toLocaleString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} UTC
              </div>
            </div>
            <div className="text-right">
              <div className="text-text3 text-xs">Services</div>
              <div className="text-sm font-medium">{snap.services}</div>
            </div>
            {snap.status === 'ACTIVE' && (
              <Link
                href={`/incidents/${snap.incident}/simulation`}
                className="px-3 py-1.5 text-xs rounded bg-surface2 border border-border2 text-text2 hover:text-text transition-colors"
              >
                Run simulation →
              </Link>
            )}
          </Card>
        ))}
      </div>
    </div>
  )
}
