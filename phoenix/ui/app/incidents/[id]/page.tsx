'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CausalGraph } from '@/components/CausalGraph'
import { TimelineViewer } from '@/components/TimelineViewer'
import { NodeDetail } from '@/components/NodeDetail'
import { AgentStatus } from '@/components/AgentStatus'
import { type GraphNode, type TimelineEvent } from '@/lib/demo'
import { useIncident } from '@/components/IncidentProvider'

type CentreTab = 'graph' | 'agents' | 'evidence'

export default function IncidentWorkspace() {
  const [selected, setSelected] = useState<GraphNode | null>(null)
  const [tab,      setTab]      = useState<CentreTab>('graph')
  const bundle = useIncident()
  const inc = bundle.incident
  const [primary, ...secondary] = bundle.rootCauses

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] overflow-hidden">

      {/* ── Banner ─────────────────────────────────────────────────────── */}
      <div className="bg-panel border-b border-line px-6 py-3 flex items-center gap-5 shrink-0">
        <Link href="/incidents" className="text-sm text-ink3 hover:text-ink2 transition-colors shrink-0">← Incidents</Link>
        <div className="vr h-5" />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-base font-semibold text-ink truncate">{inc.title}</h1>
            <span className="mono text-xs font-semibold text-red shrink-0 px-2 py-0.5 rounded border border-red/20 bg-red/5">
              {inc.severity}
            </span>
            <span className={`text-sm shrink-0 ${inc.status === 'RESOLVED' ? 'text-teal' : 'text-amber'}`}>{inc.status.charAt(0) + inc.status.slice(1).toLowerCase()}</span>
            {bundle.producedBy && (
              <span className="mono text-xs text-ink3 shrink-0 px-2 py-0.5 rounded border border-line2">AI analysis · {bundle.producedBy}</span>
            )}
          </div>
          <div className="mono text-xs text-ink3 mt-0.5">{inc.id}</div>
        </div>

        <div className="flex items-center gap-8 shrink-0">
          <Kpi label="MTTR"       value={inc.mttr != null ? `${inc.mttr} min` : '—'}                                              color="amber" />
          <Kpi label="Confidence" value={`${Math.round((inc.rootCauseConfidence ?? 0) * 100)}%`}         color="teal"  />
          <Kpi label="Blast radius" value={`${inc.services.length} services`}                            color="red"   />
        </div>

        <div className="vr h-5" />
        <div className="flex gap-2 shrink-0">
          <Link href={`/incidents/${bundle.routeId}/simulation`}
            className="px-4 py-2 rounded-lg border border-line2 text-sm text-ink2 hover:text-ink hover:bg-panel2 transition-colors">
            Sandbox
          </Link>
          <Link href={`/incidents/${bundle.routeId}/repair`}
            className="px-4 py-2 rounded-lg bg-fire text-white text-sm font-semibold hover:opacity-90 transition-opacity">
            View repair →
          </Link>
        </div>
      </div>

      {/* ── Timeline ───────────────────────────────────────────────────── */}
      <div className="px-6 pt-4 pb-3 shrink-0">
        <TimelineViewer events={bundle.events} incidentStart={inc.detectedAt} />
      </div>

      {/* ── Three-pane workspace ───────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0">

        {/* Left pane — root causes */}
        <div className="w-72 shrink-0 border-r border-line flex flex-col overflow-y-auto bg-panel">

          <div className="px-5 pt-4 pb-2 text-xs font-semibold text-ink3 uppercase tracking-widest">Root causes</div>

          {/* Primary */}
          {primary && (
            <div className="mx-4 mb-3 rounded-xl border border-fire/30 bg-fire/5 overflow-hidden">
              <div className="px-4 pt-4 pb-3">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-base font-semibold text-fire leading-snug">{primary.service}</span>
                  <span className="mono text-sm font-bold text-teal shrink-0">{Math.round(primary.confidence * 100)}%</span>
                </div>
                <p className="text-sm text-ink2 leading-relaxed">{primary.summary}</p>
              </div>
              <div className="h-1 bg-line">
                <div className="h-full bg-fire" style={{ width: `${Math.round(primary.confidence * 100)}%` }} />
              </div>
              <div className="px-4 py-2.5 flex gap-2">
                <Link href={`/incidents/${bundle.routeId}/simulation`}
                  className="text-xs text-fire hover:underline">
                  Simulate counterfactual →
                </Link>
              </div>
            </div>
          )}

          {/* Contributing factors */}
          {secondary.map(rc => (
            <div key={rc.service + rc.summary} className="mx-4 mb-4 rounded-xl border border-line overflow-hidden">
              <div className="px-4 pt-3 pb-3">
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <span className="text-sm font-semibold text-ink2">{rc.service}</span>
                  <span className="mono text-sm text-ink3 shrink-0">{Math.round(rc.confidence * 100)}%</span>
                </div>
                <p className="text-sm text-ink3 leading-relaxed">{rc.summary}</p>
              </div>
              <div className="h-0.5 bg-line">
                <div className="h-full bg-ink3/40" style={{ width: `${Math.round(rc.confidence * 100)}%` }} />
              </div>
            </div>
          ))}

          <div className="px-5 pb-2 text-xs font-semibold text-ink3 uppercase tracking-widest">Affected services</div>
          <div className="flex flex-col gap-1 mx-4 mb-4">
            {inc.services.map(svc => (
              <div key={svc} className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-panel2 border border-line">
                <div className="w-2 h-2 rounded-full bg-red shrink-0 opacity-70" />
                <span className="mono text-sm text-ink2 truncate">{svc}</span>
              </div>
            ))}
          </div>

        </div>

        {/* Centre pane — graph / agents / evidence */}
        <div className="flex-1 min-w-0 flex flex-col">

          {/* Tab bar */}
          <div className="border-b border-line px-5 flex items-center gap-1 h-10 shrink-0 bg-panel">
            {(['graph', 'agents', 'evidence'] as CentreTab[]).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1 rounded text-sm capitalize transition-colors ${
                  tab === t ? 'text-ink bg-panel2' : 'text-ink3 hover:text-ink2'
                }`}
              >
                {t === 'graph' ? 'Causal graph' : t === 'agents' ? 'AI agents' : 'Evidence'}
                {t === 'agents' && (
                  <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-fire animate-pulse-slow" />
                )}
              </button>
            ))}
            <div className="ml-auto mono text-xs text-ink3">
              {bundle.nodes.length} nodes · {bundle.edges.length} edges
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {tab === 'graph' && (
              <CausalGraph nodes={bundle.nodes} edges={bundle.edges} onSelect={setSelected} />
            )}
            {tab === 'agents' && (
              <div className="overflow-y-auto h-full p-5">
                <AgentStatus agents={bundle.agents} />
              </div>
            )}
            {tab === 'evidence' && (
              <div className="overflow-auto h-full">
                <EvidenceTable events={bundle.events} />
              </div>
            )}
          </div>

        </div>

        {/* Right pane — node detail */}
        <div className="w-72 shrink-0 border-l border-line flex flex-col overflow-y-auto bg-panel">
          <div className="px-5 pt-4 pb-2 text-xs font-semibold text-ink3 uppercase tracking-widest">
            {selected ? 'Event detail' : 'Graph inspector'}
          </div>
          <NodeDetail node={selected} />
        </div>

      </div>
    </div>
  )
}

function Kpi({ label, value, color }: { label: string; value: string; color?: 'teal' | 'amber' | 'red' }) {
  const c = color === 'teal' ? 'text-teal' : color === 'amber' ? 'text-amber' : color === 'red' ? 'text-red' : 'text-ink'
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-ink3 uppercase tracking-widest font-medium">{label}</span>
      <span className={`mono text-base font-bold tabular-nums ${c}`}>{value}</span>
    </div>
  )
}

function EvidenceTable({ events }: { events: TimelineEvent[] }) {
  const rows = events
  return (
    <table className="w-full border-collapse">
      <thead className="sticky top-0 bg-panel border-b border-line z-10">
        <tr>
          {['Time', 'Service', 'Type', 'Severity', 'Message'].map(h => (
            <th key={h} className="px-4 py-2.5 text-left text-xs text-ink3 font-medium uppercase tracking-widest whitespace-nowrap">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(ev => (
          <tr key={ev.id} className="border-b border-line hover:bg-panel2 transition-colors">
            <td className="px-4 py-2.5 mono text-xs text-ink3 whitespace-nowrap">
              {new Date(ev.timestamp).toLocaleTimeString('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </td>
            <td className="px-4 py-2.5 text-sm font-medium text-fire">{ev.service}</td>
            <td className="px-4 py-2.5 mono text-xs text-ink3">{ev.sourceType}</td>
            <td className="px-4 py-2.5">
              <span className={`mono text-xs font-semibold ${
                ev.severity === 'CRITICAL' || ev.severity === 'ERROR' ? 'text-red' :
                ev.severity === 'WARN' ? 'text-amber' : 'text-ink3'
              }`}>{ev.severity}</span>
            </td>
            <td className="px-4 py-2.5 text-sm text-ink2 max-w-xs truncate">{ev.message}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
