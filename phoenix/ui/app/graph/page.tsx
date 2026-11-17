'use client'

import { useState } from 'react'
import { CausalGraph } from '@/components/CausalGraph'
import { NodeDetail } from '@/components/NodeDetail'
import { DEMO_NODES, DEMO_EDGES, type GraphNode } from '@/lib/demo'

export default function GraphPage() {
  const [selected, setSelected] = useState<GraphNode | null>(null)

  return (
    <div className="flex flex-1 min-h-0 h-[calc(100vh-48px)]">
      <div className="flex-1 min-w-0 p-4">
        <CausalGraph nodes={DEMO_NODES} edges={DEMO_EDGES} onSelect={setSelected} />
      </div>
      <div className="w-64 border-l border-border bg-surface overflow-y-auto">
        <NodeDetail node={selected} />
      </div>
    </div>
  )
}
