'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CausalGraph } from '@/components/CausalGraph'
import { TimelineViewer } from '@/components/TimelineViewer'
import { NodeDetail } from '@/components/NodeDetail'
import { AgentStatus } from '@/components/AgentStatus'
import {
  DEMO_INCIDENT,
  DEMO_EVENTS,
  DEMO_NODES,
  DEMO_EDGES,
  type GraphNode,
} from '@/lib/demo'

type Panel = 'graph' | 'agents'

export default function IncidentWorkspace() {
  const [selected, setSelected] = useState<GraphNode | null>(null)
  const [panel,    setPanel]    = useState<Panel>('graph')
  const inc = DEMO_INCIDENT

  return (
    <div className="flex flex-col h-[calc(100vh-44px)] overflow-hidden">

      {/* ── Incident banner ───────────────────────────────────────────── */}
      <div className="bg-panel border-b border-line px-5 py-3 flex items-center gap-4 shrink-0">

        <Link href="/incidents" className="text-ink3 hover:text-ink2 text-xs transition-colors shrink-0">
          ← back
        </Link>
        <div className="vr h-4" />

        {/* Title */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-ink leading-none truncate">{inc.title}</span>
            <span className="mono text-2xs text-red shrink-0">{inc.severity}</span>
          </div>
          <div className="mono text-2xs text-ink3 mt-0.5">{inc.id}</div>
        </div>

        {/* Metrics */}
        <div className="flex items-center gap-6 shrink-0">
          <Metric label="MTTR"       value={`${inc.mttr} min`}                                              color="amber" />
          <Metric label="Confidence" value={`${Math.round((inc.rootCauseConfidence ?? 0) * 100)}%`}         color="teal"  />
          <Metric label="Services"   value={`${inc.services.length}`}                                       />
        </div>

        <div className="vr h-4" />

        {/* Actions */}
        <div className="flex gap-2 shrink-0">
          <Link href={`/incidents/${inc.id}/simulation`}
            className="px-3 py-1.5 rounded bg-panel2 border border-line2 text-xs text-ink2 hover:text-ink transition-colors">
            Sandbox
          </Link>
          <Link href={`/incidents/${inc.id}/repair`}
            className="px-3 py-1.5 rounded bg-fire text-white text-xs font-medium hover:opacity-90 transition-opacity">
            Repair
          </Link>
        </div>
      </div>

      {/* ── Timeline ──────────────────────────────────────────────────── */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        <TimelineViewer events={DEMO_EVENTS} incidentStart={inc.detectedAt} />
      </div>

      {/* ── Three-column workspace ────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 gap-0">

        {/* Left column — root causes + affected services */}
        <div className="w-56 shrink-0 border-r border-line flex flex-col overflow-y-auto">

          <SectionHeader>Root causes</SectionHeader>

          {/* Primary root cause */}
          <div className="mx-3 my-2 rounded border border-fire/25 bg-fire/5 p-3">
            <div className="flex items-start justify-between gap-1 mb-2">
              <span className="text-xs font-medium text-fire leading-snug">inventory-service</span>
              <span className="mono text-2xs text-teal shrink-0">94%</span>
            </div>
            <p className="text-2xs text-ink2 leading-relaxed">
              v2.14.1 applies 500 ms lock timeout per item. At 248 items per batch, cumulative wait exhausts the DB connection pool and cascades to payment-service.
            </p>
            <ConfidenceBar pct={94} color="var(--fire)" />
          </div>

          {/* Secondary */}
          <div className="mx-3 mb-2 rounded border border-line p-3">
            <div className="flex items-start justify-between gap-1 mb-1.5">
              <span className="text-xs font-medium text-ink2 leading-snug">payment-service</span>
              <span className="mono text-2xs text-ink3 shrink-0">34%</span>
            </div>
            <p className="text-2xs text-ink3 leading-relaxed">
              Retry storms on upstream timeout amplified pool exhaustion.
            </p>
            <ConfidenceBar pct={34} color="var(--ink-3)" />
          </div>

          <SectionHeader className="mt-2">Affected services</SectionHeader>

          <div className="flex flex-col gap-1 mx-3 mb-3">
            {inc.services.map(svc => (
              <div key={svc} className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-panel2 border border-line">
                <div className="w-1.5 h-1.5 rounded-full shrink-0 bg-red opacity-70" />
                <span className="mono text-2xs text-ink2 truncate">{svc}</span>
              </div>
            ))}
          </div>

        </div>

        {/* Centre — causal graph */}
        <div className="flex-1 min-w-0 flex flex-col">

          {/* Tab bar */}
          <div className="flex items-center gap-4 px-4 py-2 border-b border-line shrink-0">
            <TabBtn active={panel === 'graph'} onClick={() => setPanel('graph')}>
              Causal graph
            </TabBtn>
            <TabBtn active={panel === 'agents'} onClick={() => setPanel('agents')}>
              Agents
              <span className="ml-1.5 w-1.5 h-1.5 rounded-full bg-fire animate-pulse-slow inline-block" />
            </TabBtn>
            <div className="ml-auto mono text-2xs text-ink3">
              {DEMO_NODES.length} nodes · {DEMO_EDGES.length} edges
            </div>
          </div>

          <div className="flex-1 min-h-0">
            {panel === 'graph' ? (
              <CausalGraph nodes={DEMO_NODES} edges={DEMO_EDGES} onSelect={setSelected} />
            ) : (
              <div className="overflow-y-auto h-full">
                <AgentStatus />
              </div>
            )}
          </div>

        </div>

        {/* Right column — node detail */}
        <div className="w-56 shrink-0 border-l border-line overflow-y-auto">
          <SectionHeader>
            {selected ? 'Event detail' : 'Select a node'}
          </SectionHeader>
          <NodeDetail node={selected} />
        </div>

      </div>

    </div>
  )
}

/* ── Small shared primitives ────────────────────────────────────────── */

function Metric({ label, value, color }: { label: string; value: string; color?: 'teal' | 'amber' | 'red' }) {
  const c = color === 'teal' ? 'text-teal' : color === 'amber' ? 'text-amber' : color === 'red' ? 'text-red' : 'text-ink'
  return (
    <div className="flex flex-col gap-0.5">
      <span className="mono text-2xs text-ink3 uppercase tracking-widest leading-none">{label}</span>
      <span className={`mono text-sm font-semibold tabular-nums leading-tight ${c}`}>{value}</span>
    </div>
  )
}

function SectionHeader({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`px-3 pt-3 pb-1.5 mono text-2xs text-ink3 uppercase tracking-widest ${className}`}>
      {children}
    </div>
  )
}

function ConfidenceBar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="mt-2 h-px bg-line2 rounded-full overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center text-xs pb-1 border-b-2 transition-colors ${
        active ? 'text-ink border-fire' : 'text-ink3 border-transparent hover:text-ink2'
      }`}
    >
      {children}
    </button>
  )
}
