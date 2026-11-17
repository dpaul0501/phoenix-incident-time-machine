'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { DEMO_INCIDENT } from '@/lib/demo'

type RunStatus = 'pending' | 'running' | 'pass' | 'fail'

interface Run {
  id:         string
  label:      string
  patch?:     string
  status:     RunStatus
  errorBefore: number
  errorAfter:  number
  events:     number
}

const RUNS: Run[] = [
  { id: 'RUN-001', label: 'Baseline replay',   status: 'pass', errorBefore: 18.7, errorAfter: 18.7, events: 9 },
  { id: 'RUN-002', label: 'With RC-A1B2-01',  patch: 'RC-A1B2-01', status: 'pass', errorBefore: 18.7, errorAfter: 0.1,  events: 9 },
  { id: 'RUN-003', label: 'With RC-A1B2-02',  patch: 'RC-A1B2-02', status: 'pass', errorBefore: 18.7, errorAfter: 2.3,  events: 9 },
  { id: 'RUN-004', label: 'With RC-A1B2-03',  patch: 'RC-A1B2-03', status: 'fail', errorBefore: 18.7, errorAfter: 18.7, events: 9 },
]

export default function SimulationPage() {
  const [selected, setSelected] = useState<string>('RUN-002')
  const inc = DEMO_INCIDENT

  const run = RUNS.find(r => r.id === selected) ?? RUNS[0]

  return (
    <div className="max-w-6xl mx-auto w-full px-6 py-8 flex flex-col gap-6">

      <div className="flex items-center gap-3">
        <Link href={`/incidents/${inc.id}`} className="text-text3 hover:text-text2 text-sm transition-colors">
          ← Workspace
        </Link>
        <div className="w-px h-4 bg-border2" />
        <span className="text-sm font-medium">Sandbox simulations</span>
        <Badge label={inc.id} />
      </div>

      <div className="grid grid-cols-[260px_1fr] gap-4">

        {/* Run list */}
        <div className="flex flex-col gap-2">
          <div className="text-text3 text-[10px] uppercase tracking-widest mb-1">Runs</div>
          {RUNS.map(r => (
            <button
              key={r.id}
              onClick={() => setSelected(r.id)}
              className={`text-left px-3 py-2.5 rounded border transition-colors ${
                r.id === selected
                  ? 'bg-surface2 border-border2 text-text'
                  : 'bg-surface border-border text-text2 hover:bg-surface2'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">{r.label}</span>
                <span className={`text-[9px] mono uppercase ${r.status === 'pass' ? 'text-teal' : r.status === 'fail' ? 'text-red' : 'text-text3'}`}>
                  {r.status}
                </span>
              </div>
              <div className="mono text-text3 text-[10px] mt-0.5">{r.id}</div>
            </button>
          ))}
        </div>

        {/* Run detail */}
        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="font-medium text-sm">{run.label}</div>
                <div className="mono text-text3 text-xs mt-0.5">{run.id}</div>
              </div>
              <span className={`text-xs mono px-2 py-1 rounded border ${
                run.status === 'pass' ? 'bg-teal/10 text-teal border-teal/20' :
                run.status === 'fail' ? 'bg-red/10 text-red border-red/20' :
                'bg-surface2 text-text3 border-border2'
              }`}>
                {run.status.toUpperCase()}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-6 py-4 border-y border-border">
              <div>
                <div className="text-text3 text-[10px] uppercase tracking-widest mb-1">Error rate before</div>
                <div className="text-2xl font-semibold tabular-nums text-red">{run.errorBefore}%</div>
              </div>
              <div>
                <div className="text-text3 text-[10px] uppercase tracking-widest mb-1">Error rate after</div>
                <div className={`text-2xl font-semibold tabular-nums ${run.errorAfter < 1 ? 'text-teal' : run.errorAfter < 5 ? 'text-amber' : 'text-red'}`}>
                  {run.errorAfter}%
                </div>
              </div>
              <div>
                <div className="text-text3 text-[10px] uppercase tracking-widest mb-1">Events replayed</div>
                <div className="text-2xl font-semibold tabular-nums">{run.events}</div>
              </div>
            </div>

            {run.patch && (
              <div className="mt-4 flex items-center gap-2">
                <span className="text-text3 text-xs">Patch applied:</span>
                <span className="mono text-xs text-fire">{run.patch}</span>
                <Link
                  href={`/incidents/${inc.id}/repair`}
                  className="ml-auto text-xs text-text3 hover:text-text2 transition-colors"
                >
                  View diff →
                </Link>
              </div>
            )}
          </Card>

          {/* Visual diff of error rate */}
          <Card className="p-5">
            <div className="text-xs text-text3 uppercase tracking-widest mb-3">Error rate comparison</div>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-text2">Before patch</span>
                  <span className="mono text-red">{run.errorBefore}%</span>
                </div>
                <div className="h-2 bg-border rounded">
                  <div className="h-full bg-red/80 rounded transition-all" style={{ width: `${run.errorBefore}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-text2">After patch</span>
                  <span className={`mono ${run.errorAfter < 1 ? 'text-teal' : 'text-amber'}`}>{run.errorAfter}%</span>
                </div>
                <div className="h-2 bg-border rounded">
                  <div
                    className="h-full rounded transition-all"
                    style={{
                      width: `${run.errorAfter}%`,
                      background: run.errorAfter < 1 ? 'var(--teal)' : run.errorAfter < 5 ? 'var(--amber)' : 'var(--red)',
                    }}
                  />
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
