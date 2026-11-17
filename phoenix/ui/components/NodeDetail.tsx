'use client'

import { type GraphNode } from '@/lib/demo'
import { Badge } from './ui/Badge'

export function NodeDetail({ node }: { node: GraphNode | null }) {
  if (!node) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-text3 text-sm select-none">
        <span className="text-2xl mb-2 opacity-30">◆</span>
        Select a node
      </div>
    )
  }

  return (
    <div className="p-4 flex flex-col gap-4 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-medium text-sm">{node.service}</div>
          <div className="mono text-text3 text-xs mt-0.5">{node.sourceType}</div>
        </div>
        <Badge label={node.severity} />
      </div>

      {node.isRootCause && (
        <div className="rounded bg-fire/10 border border-fire/20 px-3 py-2 flex items-center gap-2">
          <span className="text-fire text-xs font-medium">Root cause</span>
          {node.confidence != null && (
            <span className="mono text-xs text-fire ml-auto">{Math.round(node.confidence * 100)}% confidence</span>
          )}
        </div>
      )}

      <div>
        <div className="text-text3 text-xs uppercase tracking-widest mb-1">Message</div>
        <p className="text-text2 text-sm leading-relaxed">{node.message}</p>
      </div>

      <div>
        <div className="text-text3 text-xs uppercase tracking-widest mb-1">Timestamp</div>
        <span className="mono text-xs text-text2">
          {new Date(node.timestamp).toUTCString()}
        </span>
      </div>

      <div>
        <div className="text-text3 text-xs uppercase tracking-widest mb-1">Event ID</div>
        <span className="mono text-xs text-text3">{node.id}</span>
      </div>
    </div>
  )
}
