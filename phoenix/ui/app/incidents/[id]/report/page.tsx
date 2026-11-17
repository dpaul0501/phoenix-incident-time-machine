import Link from 'next/link'
import { DEMO_INCIDENT } from '@/lib/demo'

const EVENTS = [
  { time: '23:41:03', text: 'inventory-service v2.14.1 deployed — bulk lock feature' },
  { time: '23:44:30', text: 'Lock wait duration rises from 12 ms baseline to 87 ms' },
  { time: '23:46:55', text: 'First lock timeout: 503 ms per item on batch of 248 SKUs' },
  { time: '23:47:02', text: 'DB connection pool exhausted — 50/50 connections active' },
  { time: '23:47:14', text: 'payment-service reports inventory upstream timeout' },
  { time: '23:47:30', text: 'PagerDuty fires: payment error rate >5% sustained 1 min' },
  { time: '23:47:45', text: 'api-gateway 5xx rate reaches 18.7% (SLO threshold 1%)' },
  { time: '23:48:01', text: 'cart-service checkout failure rate peaks' },
  { time: '00:38:44', text: 'RC-A1B2-01 deployed — error rate returns to baseline 0.1%' },
]

export default function ReportPage() {
  const inc = DEMO_INCIDENT

  return (
    <div className="max-w-2xl mx-auto px-6 py-10 w-full">

      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <Link href={`/incidents/${inc.id}`} className="text-2xs text-ink3 hover:text-ink2 transition-colors">← workspace</Link>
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
        <p className="text-sm text-ink2 leading-relaxed">
          Starting 31 Oct 2024 at 23:47 UTC, payment error rates spiked from 0.1% to 34% over 8 minutes,
          affecting approximately 127,000 checkout attempts. The cascade originated in inventory-service
          6 minutes after a deployment.
        </p>
      </div>

      <Divider />

      {/* Root cause */}
      <Section title="Root cause">
        <div className="rounded border border-fire/20 bg-fire/5 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-fire">inventory-service v2.14.1</span>
            <span className="mono text-2xs text-teal">94% confidence · counterfactual verified</span>
          </div>
          <p className="text-sm text-ink2 leading-relaxed">{inc.rootCauseSummary}</p>
        </div>
      </Section>

      {/* Timeline */}
      <Section title="Timeline">
        <div className="relative pl-6">
          <div className="absolute left-2 top-2 bottom-2 w-px bg-line2" />
          {EVENTS.map(({ time, text }, i) => (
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
          {[
            { label: 'Duration',         value: '51 min 32 s' },
            { label: 'Failed checkouts', value: '~127,000'     },
            { label: 'Services down',    value: '4'            },
          ].map(({ label, value }) => (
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
          <div className="text-xs font-medium text-teal mb-2">RC-A1B2-01 · deployed 00:38 UTC</div>
          <p className="text-sm text-ink2 leading-relaxed">
            Changed bulk lock acquisition to apply the 500 ms timeout to the entire batch, not each item.
            Error rate dropped from 18.7% to 0.1% in sandbox replay and confirmed in production.
          </p>
        </div>
      </Section>

      {/* Prevention */}
      <Section title="Prevention">
        <ul className="flex flex-col gap-2.5">
          {[
            'Add a bulk-lock load test to the pre-deploy checklist for inventory-service.',
            'Alert at 80% DB connection pool saturation — currently no alert fires below 100%.',
            'Add lock timeout semantics to the inventory-service behavioral contract and enforce with property-based tests.',
          ].map((item, i) => (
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
