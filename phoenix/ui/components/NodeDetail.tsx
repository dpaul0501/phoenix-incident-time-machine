'use client'

import Link from 'next/link'
import { type GraphNode } from '@/lib/demo'

const SEV_PILL: Record<string, string> = {
  CRITICAL: 'text-red border-red/20 bg-red/5',
  ERROR:    'text-red border-red/20 bg-red/5',
  WARN:     'text-amber border-amber/20 bg-amber/5',
  INFO:     'text-ink3 border-line2',
}

export function NodeDetail({ node }: { node: GraphNode | null }) {
  if (!node) {
    return (
      <div className="flex flex-col px-5 py-5 gap-4 animate-fade-in">
        <p className="text-sm text-ink3 leading-relaxed">
          Click any node in the causal graph to inspect the event that produced it.
        </p>
        <div className="flex flex-col gap-2 text-xs text-ink3">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full border-2 border-fire flex items-center justify-center shrink-0">
              <div className="w-1.5 h-1.5 rounded-full bg-fire" />
            </div>
            <span>Orange ring = root cause node</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full border border-red shrink-0" />
            <span>Red border = error or critical event</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full border border-line2 shrink-0" />
            <span>Thicker edges = higher causal confidence</span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col animate-slide-up">

      {/* Service + severity */}
      <div className="px-5 py-4 border-b border-line">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-base font-semibold text-ink">{node.service}</div>
            <div className="mono text-xs text-ink3 mt-0.5">{node.sourceType}</div>
          </div>
          <span className={`mono text-xs font-semibold px-2 py-0.5 rounded border shrink-0 ${SEV_PILL[node.severity] ?? 'text-ink3 border-line2'}`}>
            {node.severity}
          </span>
        </div>
      </div>

      {/* Root cause highlight */}
      {node.isRootCause && (
        <div className="mx-4 my-3 rounded-lg border border-fire/25 bg-fire/5 px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-fire">Root cause</span>
            {node.confidence != null && (
              <span className="mono text-sm font-bold text-teal">{Math.round(node.confidence * 100)}%</span>
            )}
          </div>
          {node.confidence != null && (
            <div className="h-1 bg-line2 rounded-full overflow-hidden">
              <div className="h-full bg-fire rounded-full" style={{ width: `${node.confidence * 100}%` }} />
            </div>
          )}
        </div>
      )}

      {/* Event message */}
      <div className="px-5 py-4 border-b border-line">
        <div className="text-xs text-ink3 uppercase tracking-widest font-medium mb-2">Event message</div>
        <p className="text-sm text-ink leading-relaxed">{node.message}</p>
      </div>

      {/* Metadata */}
      <div className="px-5 py-4 border-b border-line flex flex-col gap-3">
        <div>
          <div className="text-xs text-ink3 uppercase tracking-widest font-medium mb-1">Timestamp</div>
          <span className="mono text-sm text-ink2">
            {new Date(node.timestamp).toLocaleString('en-GB', {
              timeZone: 'UTC',
              day: 'numeric', month: 'short',
              hour: '2-digit', minute: '2-digit', second: '2-digit',
            })} UTC
          </span>
        </div>
        <div>
          <div className="text-xs text-ink3 uppercase tracking-widest font-medium mb-1">Event ID</div>
          <span className="mono text-xs text-ink3">{node.id}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="px-5 py-4 flex flex-col gap-2">
        <Link
          href={`/incidents/INC-20241031-0042/simulation`}
          className="w-full px-3 py-2.5 rounded-lg border border-fire/30 bg-fire/5 text-sm text-fire font-medium text-center hover:bg-fire/10 transition-colors"
        >
          Simulate counterfactual
        </Link>
        <Link
          href={`/incidents/INC-20241031-0042/repair`}
          className="w-full px-3 py-2.5 rounded-lg border border-line text-sm text-ink2 font-medium text-center hover:bg-panel2 transition-colors"
        >
          View repair candidates
        </Link>
      </div>

    </div>
  )
}
