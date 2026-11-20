'use client'

import { useState } from 'react'
import { CausalGraph } from '@/components/CausalGraph'
import { NodeDetail } from '@/components/NodeDetail'
import { DEMO_NODES, DEMO_EDGES, type GraphNode } from '@/lib/demo'

export default function GraphPage() {
  const [selected, setSelected] = useState<GraphNode | null>(null)

  return (
    <div className="flex flex-1 min-h-0 h-[calc(100vh-44px)]">
      <div className="flex-1 min-w-0">
        <CausalGraph nodes={DEMO_NODES} edges={DEMO_EDGES} onSelect={setSelected} />
      </div>
      <div className="w-56 border-l border-line bg-panel overflow-y-auto shrink-0">
        <div className="px-3 pt-3 pb-1.5 mono text-2xs text-ink3 uppercase tracking-widest">
          {selected ? 'Event detail' : 'Select a node'}
        </div>
        <NodeDetail node={selected} />
      </div>
    </div>
  )
}
