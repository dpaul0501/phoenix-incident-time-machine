'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useIncident } from '@/components/IncidentProvider'

const STATUS_COLOR: Record<string, string> = {
  SANDBOX_PASS: 'text-teal',
  SANDBOX_FAIL: 'text-red',
  APPROVED:     'text-teal',
  DRAFT:        'text-ink3',
}

const STATUS_LABEL: Record<string, string> = {
  SANDBOX_PASS: 'pass',
  SANDBOX_FAIL: 'fail',
  APPROVED:     'approved',
  DRAFT:        'draft',
}

function DiffLine({ line }: { line: string }) {
  if (!line) return <div className="h-3" />
  const cls =
    line.startsWith('+') ? 'text-teal bg-teal/[0.04]' :
    line.startsWith('-') ? 'text-red  bg-red/[0.04]'  :
    line.startsWith('@') ? 'text-ink3' :
    'text-ink2'
  return (
    <div className={`mono text-2xs px-4 py-px leading-5 whitespace-pre ${cls}`}>
      {line}
    </div>
  )
}

export default function RepairPage() {
  const bundle  = useIncident()
  const patches = bundle.patches
  const inc     = bundle.incident
  const [selId, setSelId] = useState(patches[0]?.id ?? '')
  const patch = patches.find(p => p.id === selId) ?? patches[0]

  if (!patch) {
    return <div className="flex-1 flex items-center justify-center py-24 text-sm text-ink3">No patch candidates for this incident.</div>
  }

  return (
    <div className="flex h-[calc(100vh-44px)] overflow-hidden">

      {/* Sidebar */}
      <div className="w-56 border-r border-line flex flex-col shrink-0">
        <div className="px-4 py-3 border-b border-line">
          <Link href={`/incidents/${bundle.routeId}`} className="text-2xs text-ink3 hover:text-ink2 transition-colors">← workspace</Link>
          <div className="font-medium text-sm text-ink mt-2 leading-snug">Repair candidates</div>
          <div className="mono text-2xs text-ink3 mt-0.5">{inc.id}</div>
        </div>

        <div className="flex flex-col gap-1 p-2 overflow-y-auto flex-1">
          {patches.map(p => (
            <button
              key={p.id}
              onClick={() => setSelId(p.id)}
              className={`text-left px-3 py-2.5 rounded border transition-colors ${
                p.id === selId ? 'bg-panel2 border-line2' : 'bg-panel border-line hover:bg-panel2'
              }`}
            >
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="mono text-2xs text-ink3">#{p.rank}</span>
                <span className="mono text-2xs text-ink font-medium">{p.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="h-0.5 w-10 bg-line2 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${p.confidence * 100}%`,
                        background: p.confidence > 0.8 ? 'var(--teal)' : p.confidence > 0.5 ? 'var(--amber)' : 'var(--red)',
                      }}
                    />
                  </div>
                  <span className="mono text-2xs text-ink2">{Math.round(p.confidence * 100)}%</span>
                </div>
                <span className={`mono text-2xs ${STATUS_COLOR[p.status]}`}>{STATUS_LABEL[p.status]}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">

        {/* Patch header */}
        <div className="px-5 py-3.5 border-b border-line flex items-center gap-6 shrink-0">
          <div>
            <div className="font-medium text-sm text-ink leading-none">{patch.id}</div>
            <div className="mono text-2xs text-ink3 mt-0.5">{patch.file}</div>
          </div>
          <div className="vr h-8" />

          <div className="flex gap-6">
            <MetricCell label="Confidence" value={`${Math.round(patch.confidence * 100)}%`}
              color={patch.confidence > 0.8 ? 'teal' : patch.confidence > 0.5 ? 'amber' : 'red'} />
            <MetricCell label="Error before" value={`${patch.errorRateBefore}%`} color="red"  />
            <MetricCell label="Error after"  value={`${patch.errorRateAfter}%`}
              color={patch.errorRateAfter < 1 ? 'teal' : patch.errorRateAfter < 5 ? 'amber' : 'red'} />
          </div>

          <div className="ml-auto flex gap-2">
            {patch.status === 'SANDBOX_PASS' && (
              <button className="px-3 py-1.5 bg-fire text-white text-xs font-medium rounded hover:opacity-90 transition-opacity">
                Approve for staging
              </button>
            )}
            <Link
              href={`/incidents/${bundle.routeId}/simulation`}
              className="px-3 py-1.5 text-xs text-ink2 border border-line2 rounded hover:text-ink transition-colors"
            >
              View simulation
            </Link>
          </div>
        </div>

        {/* Description */}
        <div className="px-5 py-3 border-b border-line shrink-0">
          <p className="text-sm text-ink2">{patch.description}</p>
          {bundle.source === 'llm' && (
            <p className="text-xs text-amber mt-1.5">
              Draft written by {bundle.producedBy} from your logs alone, without your source code. Error rates are its projection. Review the diff before applying it anywhere.
            </p>
          )}
        </div>

        {/* Diff */}
        <div className="flex-1 overflow-auto bg-bg">
          <div className="py-2">
            {patch.diff.split('\n').map((line, i) => (
              <DiffLine key={i} line={line} />
            ))}
          </div>
        </div>

      </div>
    </div>
  )
}

function MetricCell({ label, value, color }: { label: string; value: string; color?: 'teal' | 'amber' | 'red' }) {
  const c = color === 'teal' ? 'text-teal' : color === 'amber' ? 'text-amber' : color === 'red' ? 'text-red' : 'text-ink'
  return (
    <div>
      <div className="mono text-2xs text-ink3 uppercase tracking-widest leading-none mb-1">{label}</div>
      <div className={`mono text-lg font-semibold tabular-nums leading-none ${c}`}>{value}</div>
    </div>
  )
}
