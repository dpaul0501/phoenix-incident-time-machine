import Link from 'next/link'
import { Badge } from '@/components/ui/Badge'
import { DEMO_INCIDENT } from '@/lib/demo'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="text-xs uppercase tracking-widest text-text3 mb-3">{title}</h2>
      {children}
    </section>
  )
}

export default function ReportPage() {
  const inc = DEMO_INCIDENT

  const events = [
    { time: '23:41:03', text: `inventory-service v2.14.1 deployed — bulk locking feature` },
    { time: '23:44:30', text: `Lock wait duration rises to 87 ms (baseline 12 ms)` },
    { time: '23:46:55', text: `First lock timeout logged: 503 ms per-item on batch of 248 SKUs` },
    { time: '23:47:02', text: `DB connection pool exhausted — 50/50 connections active` },
    { time: '23:47:14', text: `payment-service reports upstream inventory timeout` },
    { time: '23:47:30', text: `PagerDuty fires: payment error rate >5 % for 1 min` },
    { time: '23:47:45', text: `api-gateway 5xx rate reaches 18.7 %` },
    { time: '23:48:01', text: `cart-service checkout failure rate peaks` },
    { time: '00:38:44', text: `Patch RC-A1B2-01 deployed to production — error rate returns to 0.1 %` },
  ]

  return (
    <div className="max-w-3xl mx-auto w-full px-6 py-10">

      <div className="flex items-center gap-3 mb-8">
        <Link href={`/incidents/${inc.id}`} className="text-text3 hover:text-text2 text-sm transition-colors">
          ← Workspace
        </Link>
        <div className="w-px h-4 bg-border2" />
        <span className="text-sm font-medium">Postmortem</span>
        <div className="flex gap-2 ml-auto">
          <button className="px-3 py-1.5 text-xs rounded bg-surface2 border border-border2 text-text2 hover:text-text transition-colors">
            Export Markdown
          </button>
          <button className="px-3 py-1.5 text-xs rounded bg-surface border border-border text-text2 hover:text-text transition-colors">
            Export PDF
          </button>
        </div>
      </div>

      <div className="mb-8 pb-8 border-b border-border">
        <div className="flex items-center gap-2 mb-2">
          <Badge label={inc.severity} />
          <Badge label={inc.status} />
          <span className="text-text3 text-xs mono">{inc.id}</span>
        </div>
        <h1 className="text-xl font-semibold mt-2">{inc.title}</h1>
        <p className="text-text2 text-sm mt-2 leading-relaxed">
          Starting 31 Oct 2024 at 23:47 UTC, payment processing errors spiked from 0.1 % to 34 % over 8 minutes, affecting an estimated 127,000 checkout attempts. The cascade originated in the inventory service 6 minutes after a deployment.
        </p>
      </div>

      <Section title="Root cause">
        <div className="bg-fire/[0.06] border border-fire/20 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-fire text-xs font-medium">inventory-service v2.14.1</span>
            <span className="mono text-xs text-teal ml-auto">94% confidence</span>
          </div>
          <p className="text-sm text-text2 leading-relaxed">{inc.rootCauseSummary}</p>
        </div>
      </Section>

      <Section title="Timeline">
        <div className="relative pl-5">
          <div className="absolute left-1.5 top-1 bottom-1 w-px bg-border2" />
          {events.map(({ time, text }, i) => (
            <div key={i} className="relative mb-3 last:mb-0">
              <div className="absolute -left-[13px] top-1 w-2 h-2 rounded-full bg-border2 border border-border" />
              <span className="mono text-[10px] text-text3 mr-3">{time}</span>
              <span className="text-sm text-text2">{text}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Impact">
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Duration',         value: '51 m 32 s' },
            { label: 'Checkout failures', value: '~127,000'  },
            { label: 'Services affected', value: '4'         },
          ].map(({ label, value }) => (
            <div key={label} className="p-3 bg-surface2 rounded border border-border">
              <div className="text-text3 text-[10px] uppercase tracking-widest mb-1">{label}</div>
              <div className="text-lg font-semibold tabular-nums">{value}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Remediation">
        <div className="bg-teal/[0.05] border border-teal/20 rounded-lg p-4">
          <div className="text-teal text-xs font-medium mb-1">Applied — RC-A1B2-01</div>
          <p className="text-sm text-text2">
            Changed bulk lock acquisition to apply the 500 ms timeout to the entire batch rather than each item individually. Error rate dropped from 18.7 % to 0.1 % in sandbox replay.
          </p>
        </div>
      </Section>

      <Section title="Prevention">
        <ul className="space-y-2">
          {[
            'Add a load test for bulk locking under peak-traffic conditions to the pre-deploy checklist.',
            'Set a DB connection pool alert at 80 % saturation (currently no alert exists below 100 %).',
            'Add lock timeout semantics to the inventory-service API contract and enforce via property-based tests.',
          ].map((item, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-text2">
              <span className="text-text3 mt-0.5">–</span>
              {item}
            </li>
          ))}
        </ul>
      </Section>

    </div>
  )
}
