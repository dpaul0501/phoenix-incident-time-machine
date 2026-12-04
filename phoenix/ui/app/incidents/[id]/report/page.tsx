'use client'

import Link from 'next/link'
import { useIncident } from '@/components/IncidentProvider'

export default function ReportPage() {
  const bundle = useIncident()
  const inc = bundle.incident
  const r = bundle.report

  return (
    <div className="max-w-2xl mx-auto px-6 py-10 w-full">

      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <Link href={`/incidents/${bundle.routeId}`} className="text-2xs text-ink3 hover:text-ink2 transition-colors">← workspace</Link>
        <div className="ml-auto flex gap-2">
          <button className="px-3 py-1.5 text-xs text-ink2 border border-line2 rounded hover:text-ink transition-colors">
            Export Markdown
          </button>
        </div>
      </div>

      {/* Title block */}
      <div className="mb-8">
        <div className="mono text-2xs text-ink3 mb-2">{inc.id} · Postmortem</div>
        <h1 className="text-xl font-semibold text-ink leading-snug mb-3">{inc.title}</h1>
        <p className="text-sm text-ink2 leading-relaxed">{r.summary}</p>
        {bundle.producedBy && (
          <p className="mono text-2xs text-ink3 mt-3">Drafted by {bundle.producedBy} from the logs you provided.</p>
        )}
      </div>

      <Divider />

      {/* Root cause */}
      <Section title="Root cause">
        <div className="rounded border border-fire/20 bg-fire/5 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-fire">{r.rootCauseLabel}</span>
            <span className="mono text-2xs text-teal">
              {Math.round((inc.rootCauseConfidence ?? 0) * 100)}% confidence · {bundle.source === 'llm' ? 'model-inferred' : 'counterfactual verified'}
            </span>
          </div>
          <p className="text-sm text-ink2 leading-relaxed">{inc.rootCauseSummary}</p>
        </div>
      </Section>

      {/* Timeline */}
      <Section title="Timeline">
        <div className="relative pl-6">
          <div className="absolute left-2 top-2 bottom-2 w-px bg-line2" />
          {r.timeline.map(({ time, text }, i) => (
            <div key={i} className="relative mb-3 last:mb-0 flex items-baseline gap-3">
              <div className="absolute -left-4 top-1.5 w-2 h-2 rounded-full border border-line2 bg-panel" />
              <span className="mono text-2xs text-ink3 w-14 shrink-0">{time}</span>
              <span className="text-xs text-ink2 leading-relaxed">{text}</span>
            </div>
          ))}
        </div>
      </Section>

      {/* Impact */}
      <Section title="Impact">
        <div className="grid grid-cols-3 gap-3">
          {r.impact.map(({ label, value }) => (
            <div key={label} className="p-3 rounded border border-line bg-panel">
              <div className="mono text-2xs text-ink3 uppercase tracking-widest mb-1">{label}</div>
              <div className="text-lg font-semibold tabular-nums text-ink">{value}</div>
            </div>
          ))}
        </div>
      </Section>

      {/* Fix */}
      <Section title="Remediation">
        <div className="rounded border border-teal/20 bg-teal/5 p-4">
          <div className="text-xs font-medium text-teal mb-2">{r.remediation.title}</div>
          <p className="text-sm text-ink2 leading-relaxed">{r.remediation.text}</p>
        </div>
      </Section>

      {/* Prevention */}
      <Section title="Prevention">
        <ul className="flex flex-col gap-2.5">
          {r.prevention.map((item, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-ink2 leading-relaxed">
              <span className="text-ink3 mt-px shrink-0">–</span>
              {item}
            </li>
          ))}
        </ul>
      </Section>

    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <div className="mono text-2xs text-ink3 uppercase tracking-widest mb-3">{title}</div>
      {children}
    </div>
  )
}

function Divider() {
  return <div className="border-t border-line mb-8" />
}
