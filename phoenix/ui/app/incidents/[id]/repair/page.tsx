'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { DEMO_INCIDENT, DEMO_PATCHES, type PatchCandidate } from '@/lib/demo'

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  SANDBOX_PASS: { label: 'Sandbox pass', cls: 'text-teal' },
  SANDBOX_FAIL: { label: 'Sandbox fail', cls: 'text-red'  },
  APPROVED:     { label: 'Approved',     cls: 'text-teal' },
  DRAFT:        { label: 'Draft',        cls: 'text-text3' },
}

function DiffLine({ line }: { line: string }) {
  const cls =
    line.startsWith('+') ? 'bg-teal/5 text-teal' :
    line.startsWith('-') ? 'bg-red/5 text-red'   :
    'text-text3'
  return (
    <div className={`px-3 py-0.5 mono text-xs whitespace-pre ${cls}`}>
      {line}
    </div>
  )
}

export default function RepairPage() {
  const [selected, setSelected] = useState<string>(DEMO_PATCHES[0].id)
  const inc = DEMO_INCIDENT

  const patch = DEMO_PATCHES.find(p => p.id === selected) ?? DEMO_PATCHES[0]
  const st    = STATUS_LABEL[patch.status] ?? STATUS_LABEL.DRAFT

  return (
    <div className="max-w-6xl mx-auto w-full px-6 py-8 flex flex-col gap-6">

      <div className="flex items-center gap-3">
        <Link href={`/incidents/${inc.id}`} className="text-text3 hover:text-text2 text-sm transition-colors">
          ← Workspace
        </Link>
        <div className="w-px h-4 bg-border2" />
        <span className="text-sm font-medium">Repair candidates</span>
        <Badge label={inc.id} />
      </div>

      <div className="grid grid-cols-[260px_1fr] gap-4">

        {/* Candidate list */}
        <div className="flex flex-col gap-2">
          <div className="text-text3 text-[10px] uppercase tracking-widest mb-1">Candidates</div>
          {DEMO_PATCHES.map(p => (
            <button
              key={p.id}
              onClick={() => setSelected(p.id)}
              className={`text-left px-3 py-2.5 rounded border transition-colors ${
                p.id === selected
                  ? 'bg-surface2 border-border2'
                  : 'bg-surface border-border hover:bg-surface2'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-text3 mono text-[10px]">#{p.rank}</span>
                <span className="text-xs font-medium flex-1 truncate">{p.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="h-1 w-16 bg-border2 rounded">
                  <div
                    className="h-full rounded"
                    style={{
                      width: `${p.confidence * 100}%`,
                      background: p.confidence > 0.8 ? 'var(--teal)' : p.confidence > 0.5 ? 'var(--amber)' : 'var(--red)',
                    }}
                  />
                </div>
                <span className={`text-[9px] mono ${STATUS_LABEL[p.status]?.cls ?? 'text-text3'}`}>
                  {STATUS_LABEL[p.status]?.label}
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Patch detail */}
        <div className="flex flex-col gap-4">
          <Card className={patch.status === 'SANDBOX_PASS' ? '' : ''} glow={patch.status === 'SANDBOX_PASS' && patch.rank === 1 ? 'teal' : patch.status === 'SANDBOX_FAIL' ? 'red' : undefined}>
            <div className="flex items-center justify-between p-4 border-b border-border">
              <div>
                <div className="font-medium text-sm">{patch.id}</div>
                <div className="text-text3 text-xs mono mt-0.5">{patch.file}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="mono text-xs text-text2">{Math.round(patch.confidence * 100)}% confidence</span>
                <span className={`text-xs mono ${st.cls}`}>{st.label}</span>
              </div>
            </div>

            <div className="p-4 border-b border-border">
              <p className="text-text2 text-sm">{patch.description}</p>
            </div>

            <div className="grid grid-cols-2 gap-4 p-4 border-b border-border">
              <div>
                <div className="text-text3 text-[10px] uppercase tracking-widest mb-1">Error rate before</div>
                <div className="text-xl font-semibold tabular-nums text-red">{patch.errorRateBefore}%</div>
              </div>
              <div>
                <div className="text-text3 text-[10px] uppercase tracking-widest mb-1">Error rate after</div>
                <div className={`text-xl font-semibold tabular-nums ${patch.errorRateAfter < 1 ? 'text-teal' : 'text-amber'}`}>
                  {patch.errorRateAfter}%
                </div>
              </div>
            </div>

            {/* Diff */}
            <div className="overflow-x-auto">
              <div className="p-2 bg-bg rounded-b-lg">
                {patch.diff.split('\n').map((line, i) => (
                  <DiffLine key={i} line={line} />
                ))}
              </div>
            </div>
          </Card>

          {patch.status === 'SANDBOX_PASS' && (
            <div className="flex justify-end gap-2">
              <Link
                href={`/incidents/${inc.id}/simulation`}
                className="px-4 py-2 text-xs rounded bg-surface2 border border-border2 text-text2 hover:text-text transition-colors"
              >
                View simulation
              </Link>
              <button className="px-4 py-2 text-xs rounded bg-fire text-white font-medium hover:bg-fire/90 transition-colors">
                Approve for staging
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
