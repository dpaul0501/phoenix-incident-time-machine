'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CausalGraph } from '@/components/CausalGraph'
import { TimelineViewer } from '@/components/TimelineViewer'
import { NodeDetail } from '@/components/NodeDetail'
import { AgentStatus } from '@/components/AgentStatus'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Stat } from '@/components/ui/Stat'
import {
  DEMO_INCIDENT,
  DEMO_EVENTS,
  DEMO_NODES,
  DEMO_EDGES,
  type GraphNode,
} from '@/lib/demo'

export default function IncidentWorkspace() {
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)
  const [activeTab, setActiveTab]       = useState<'graph' | 'agents'>('graph')

  const inc = DEMO_INCIDENT

  return (
    <div className="flex flex-col h-[calc(100vh-48px)] overflow-hidden">

      {/* Top bar */}
      <div className="flex items-center gap-4 px-6 py-3 border-b border-border bg-surface shrink-0">
        <Link href="/incidents" className="text-text3 hover:text-text2 transition-colors text-sm">
          ← Incidents
        </Link>
        <div className="w-px h-4 bg-border2" />
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="font-medium text-sm truncate">{inc.title}</span>
          <Badge label={inc.severity} />
          <Badge label={inc.status} />
        </div>
        <div className="flex items-center gap-6 shrink-0">
          <Stat label="MTTR" value={`${inc.mttr}m`} color="amber" />
          <Stat label="Confidence" value={`${Math.round((inc.rootCauseConfidence ?? 0) * 100)}%`} color="teal" />
          <div className="flex gap-2">
            <Link
              href={`/incidents/${inc.id}/simulation`}
              className="px-3 py-1.5 rounded bg-surface2 border border-border2 text-xs text-text2 hover:text-text transition-colors"
            >
              Sandbox
            </Link>
            <Link
              href={`/incidents/${inc.id}/repair`}
              className="px-3 py-1.5 rounded bg-fire text-white text-xs font-medium hover:bg-fire/90 transition-colors"
            >
              Repair
            </Link>
          </div>
        </div>
      </div>

      {/* Main layout: timeline top, then three columns */}
      <div className="flex flex-col flex-1 min-h-0 p-4 gap-3">

        {/* Timeline */}
        <div className="shrink-0">
          <TimelineViewer
            events={DEMO_EVENTS}
            incidentStart={inc.detectedAt}
          />
        </div>

        {/* Three-column workspace */}
        <div className="flex gap-3 flex-1 min-h-0">

          {/* Left: root causes */}
          <div className="w-56 shrink-0 flex flex-col gap-2 overflow-y-auto">
            <div className="text-text3 text-[10px] uppercase tracking-widest px-1 mb-1">
              Root causes
            </div>

            <Card glow="fire" className="p-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-fire">inventory-service</span>
                <span className="mono text-[10px] text-teal">94%</span>
              </div>
              <p className="text-text2 text-xs leading-relaxed">
                v2.14.1 applies 500 ms lock timeout per item. At 248 items per batch, cumulative wait exhausts the DB connection pool.
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                <div className="h-0.5 flex-1 bg-border2 rounded">
                  <div className="h-full bg-fire rounded" style={{ width: '94%' }} />
                </div>
              </div>
            </Card>

            <Card className="p-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-text2">payment-service</span>
                <span className="mono text-[10px] text-text3">34%</span>
              </div>
              <p className="text-text3 text-xs leading-relaxed">
                Upstream timeout retry storms amplified pool exhaustion.
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                <div className="h-0.5 flex-1 bg-border2 rounded">
                  <div className="h-full bg-border2 rounded" style={{ width: '34%' }} />
                </div>
              </div>
            </Card>

            <div className="text-text3 text-[10px] uppercase tracking-widest px-1 mt-2 mb-1">
              Blast radius
            </div>
            {inc.services.map(svc => (
              <div key={svc} className="flex items-center gap-2 px-3 py-1.5 bg-surface2 rounded border border-border">
                <div className="w-1 h-1 rounded-full bg-red" />
                <span className="text-xs text-text2 mono">{svc}</span>
              </div>
            ))}
          </div>

          {/* Centre: graph */}
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <div className="flex items-center gap-3 px-1">
              <button
                onClick={() => setActiveTab('graph')}
                className={`text-xs pb-0.5 border-b transition-colors ${activeTab === 'graph' ? 'text-text border-fire' : 'text-text3 border-transparent hover:text-text2'}`}
              >
                Causal graph
              </button>
              <button
                onClick={() => setActiveTab('agents')}
                className={`text-xs pb-0.5 border-b transition-colors ${activeTab === 'agents' ? 'text-text border-fire' : 'text-text3 border-transparent hover:text-text2'}`}
              >
                Agents
              </button>
            </div>

            <div className="flex-1 min-h-0 bg-surface border border-border rounded-lg overflow-hidden">
              {activeTab === 'graph' ? (
                <CausalGraph
                  nodes={DEMO_NODES}
                  edges={DEMO_EDGES}
                  onSelect={setSelectedNode}
                />
              ) : (
                <div className="p-4">
                  <AgentStatus />
                </div>
              )}
            </div>
          </div>

          {/* Right: node detail */}
          <div className="w-60 shrink-0 bg-surface border border-border rounded-lg overflow-y-auto">
            <NodeDetail node={selectedNode} />
          </div>

        </div>
      </div>
    </div>
  )
}
