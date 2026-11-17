'use client'

import { useState } from 'react'
import Link from 'next/link'
import { DEMO_INCIDENT } from '@/lib/demo'

const RUNS = [
  { id: 'RUN-001', label: 'Baseline replay',  patch: null,          status: 'pass' as const, before: 18.7, after: 18.7 },
  { id: 'RUN-002', label: 'Patch RC-A1B2-01', patch: 'RC-A1B2-01', status: 'pass' as const, before: 18.7, after: 0.1  },
  { id: 'RUN-003', label: 'Patch RC-A1B2-02', patch: 'RC-A1B2-02', status: 'pass' as const, before: 18.7, after: 2.3  },
  { id: 'RUN-004', label: 'Patch RC-A1B2-03', patch: 'RC-A1B2-03', status: 'fail' as const, before: 18.7, after: 18.7 },
]

export default function SimulationPage() {
  const [selId, setSelId] = useState('RUN-002')
  const inc = DEMO_INCIDENT
  const run = RUNS.find(r => r.id === selId) ?? RUNS[0]

  return (
    <div className="flex h-[calc(100vh-44px)] overflow-hidden">

      {/* Sidebar */}
      <div className="w-56 border-r border-line flex flex-col shrink-0">
        <div className="px-4 py-3 border-b border-line">
          <Link href={`/incidents/${inc.id}`} className="text-2xs text-ink3 hover:text-ink2 transition-colors">← workspace</Link>
          <div className="font-medium text-sm text-ink mt-2">Sandbox runs</div>
          <div className="mono text-2xs text-ink3 mt-0.5">{inc.id}</div>
        </div>

        <div className="flex flex-col gap-1 p-2 overflow-y-auto flex-1">
          {RUNS.map(r => (
            <button
              key={r.id}
              onClick={() => setSelId(r.id)}
              className={`text-left px-3 py-2.5 rounded border transition-colors ${
                r.id === selId ? 'bg-panel2 border-line2' : 'bg-panel border-line hover:bg-panel2'
              }`}
            >
              <div className="text-xs font-medium text-ink leading-snug mb-1">{r.label}</div>
              <div className="flex items-center justify-between">
                <span className="mono text-2xs text-ink3">{r.id}</span>
                <span className={`mono text-2xs ${r.status === 'pass' ? 'text-teal' : 'text-red'}`}>{r.status}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">

        {/* Run header */}
        <div className="px-5 py-3.5 border-b border-line flex items-center gap-6 shrink-0">
          <div>
            <div className="font-medium text-sm text-ink">{run.label}</div>
            <div className="mono text-2xs text-ink3 mt-0.5">{run.id}</div>
          </div>
          {run.patch && (
            <>
              <div className="vr h-8" />
              <div>
                <div className="mono text-2xs text-ink3 uppercase tracking-widest mb-1">Patch</div>
                <Link href={`/incidents/${inc.id}/repair`} className="mono text-sm text-fire hover:underline">
                  {run.patch}
                </Link>
              </div>
            </>
          )}
          <div className="ml-auto mono text-2xs px-2 py-1 rounded border"
            style={{
              color:   run.status === 'pass' ? 'var(--teal)' : 'var(--red)',
              borderColor: run.status === 'pass' ? 'rgba(0,200,150,.2)' : 'rgba(232,57,90,.2)',
              background:  run.status === 'pass' ? 'var(--teal-muted)' : 'var(--red-muted)',
            }}>
            {run.status.toUpperCase()}
          </div>
        </div>

        {/* Outcome */}
        <div className="flex-1 overflow-auto px-5 py-6 flex flex-col gap-6">

          {/* Error rate comparison */}
          <div>
            <div className="mono text-2xs text-ink3 uppercase tracking-widest mb-4">Error rate comparison</div>
            <div className="flex flex-col gap-4">
              <ErrorBar label="Before patch" pct={run.before} color="var(--red)" />
              <ErrorBar label="After patch"  pct={run.after}
                color={run.after < 1 ? 'var(--teal)' : run.after < 5 ? 'var(--amber)' : 'var(--red)'} />
            </div>
          </div>

          {/* Outcome summary */}
          <div className={`rounded border p-4 ${
            run.status === 'pass'
              ? 'border-teal/20 bg-teal/5'
              : 'border-red/20 bg-red/5'
          }`}>
            <div className={`text-xs font-medium mb-2 ${run.status === 'pass' ? 'text-teal' : 'text-red'}`}>
              {run.status === 'pass' ? 'Failure prevented' : 'Failure reproduced'}
            </div>
            <p className="text-xs text-ink2 leading-relaxed">
              {run.status === 'pass'
                ? `Patch ${run.patch} prevented the original failure from reproducing. Error rate dropped from ${run.before}% to ${run.after}%. No new failures introduced.`
                : 'This patch did not prevent the original failure. The error rate remains unchanged. Consider the alternative candidates.'}
            </p>
          </div>

        </div>

      </div>
    </div>
  )
}

function ErrorBar({ label, pct, color }: { label: string; pct: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="text-ink2">{label}</span>
        <span className="mono font-medium tabular-nums" style={{ color }}>{pct}%</span>
      </div>
      <div className="h-1.5 bg-line2 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  )
}
