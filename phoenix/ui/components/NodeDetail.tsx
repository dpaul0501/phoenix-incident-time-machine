'use client'

import { type GraphNode } from '@/lib/demo'

const SEV_COLOR: Record<string, string> = {
  CRITICAL: 'text-red',
  ERROR:    'text-red',
  WARN:     'text-amber',
  INFO:     'text-ink3',
}

export function NodeDetail({ node }: { node: GraphNode | null }) {
  if (!node) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-2 text-ink3 select-none animate-fade-in">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" opacity=".3">
          <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="10" cy="10" r="3" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <span className="text-xs">Select a node</span>
      </div>
    )
  }

  return (
    <div className="p-4 flex flex-col gap-5 animate-slide-up">

      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-medium text-sm text-ink truncate">{node.service}</div>
          <div className="mono text-2xs text-ink3 mt-0.5">{node.sourceType}</div>
        </div>
        <span className={`mono text-2xs font-medium shrink-0 ${SEV_COLOR[node.severity]}`}>
          {node.severity}
        </span>
      </div>

      {/* Root cause callout */}
      {node.isRootCause && (
        <div className="rounded border border-fire/25 bg-fire/5 px-3 py-2.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-fire">Root cause</span>
            {node.confidence != null && (
              <span className="mono text-2xs text-fire">{Math.round(node.confidence * 100)}%</span>
            )}
          </div>
          {node.confidence != null && (
            <div className="h-0.5 bg-line2 rounded-full overflow-hidden">
              <div className="h-full bg-fire rounded-full" style={{ width: `${node.confidence * 100}%` }} />
            </div>
          )}
        </div>
      )}

      {/* Message */}
      <div>
        <div className="text-2xs text-ink3 uppercase tracking-widest mb-1.5">Event</div>
        <p className="text-xs text-ink2 leading-relaxed">{node.message}</p>
      </div>

      {/* Meta */}
      <div className="flex flex-col gap-2.5">
        <div>
          <div className="text-2xs text-ink3 uppercase tracking-widest mb-1">Time</div>
          <span className="mono text-2xs text-ink2">
            {new Date(node.timestamp).toLocaleString('en-GB', {
              timeZone: 'UTC', day: 'numeric', month: 'short',
              hour: '2-digit', minute: '2-digit', second: '2-digit',
            })} UTC
          </span>
        </div>
        <div>
          <div className="text-2xs text-ink3 uppercase tracking-widest mb-1">ID</div>
          <span className="mono text-2xs text-ink3">{node.id}</span>
        </div>
      </div>

    </div>
  )
}
