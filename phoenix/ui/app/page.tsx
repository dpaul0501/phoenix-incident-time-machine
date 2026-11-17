import Link from 'next/link'

export default function Home() {
  return (
    <div className="flex flex-col flex-1 min-h-0">

      {/* Hero */}
      <div className="flex flex-col items-center justify-center flex-1 px-8 py-20 text-center max-w-2xl mx-auto w-full">
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="mb-7 opacity-90">
          <path d="M20 1C13 8 6 11 6 20a14 14 0 0 0 28 0c0-9-7-12-14-19Z" fill="var(--fire)" />
          <path d="M20 15c-2.5 3.5-4.5 5.5-4.5 9.5a4.5 4.5 0 0 0 9 0c0-4-2-6-4.5-9.5Z" fill="var(--bg)" fillOpacity=".6" />
        </svg>

        <h1 className="text-3xl font-semibold tracking-tight text-ink mb-3 leading-tight">
          Incident Time Machine
        </h1>
        <p className="text-ink2 text-base leading-relaxed mb-8 max-w-md">
          Connect evidence from logs, traces, deploys, and metrics into a causal chain.
          Replay what happened. Simulate a fix. Ship it with confidence.
        </p>

        <div className="flex gap-2.5">
          <Link
            href="/incidents/INC-20241031-0042"
            className="px-4 py-2 bg-fire text-white rounded font-medium text-sm hover:opacity-90 transition-opacity"
          >
            Open demo incident
          </Link>
          <Link
            href="/incidents"
            className="px-4 py-2 bg-panel2 text-ink2 border border-line2 rounded text-sm hover:text-ink transition-colors"
          >
            All incidents
          </Link>
        </div>
      </div>

      {/* How it works strip */}
      <div className="border-t border-line bg-panel">
        <div className="max-w-4xl mx-auto px-8 py-8 grid grid-cols-4 gap-0 divide-x divide-line">
          {[
            { n: '01', label: 'Ingest',    body: 'Logs, traces, deploys, metrics — unified into a single corrected timeline.' },
            { n: '02', label: 'Cause',     body: 'PC-algorithm causal discovery distinguishes root cause from correlated noise.' },
            { n: '03', label: 'Simulate',  body: 'Snapshot system state before the incident, replay it in an isolated sandbox.' },
            { n: '04', label: 'Repair',    body: 'LLM-generated patches verified against behavioral contracts before surfacing.' },
          ].map(({ n, label, body }) => (
            <div key={n} className="px-6 first:pl-0 last:pr-0">
              <div className="flex items-baseline gap-2 mb-2">
                <span className="mono text-2xs text-ink3">{n}</span>
                <span className="text-sm font-medium text-ink">{label}</span>
              </div>
              <p className="text-xs text-ink2 leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}
