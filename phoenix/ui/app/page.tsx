import Link from 'next/link'

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center flex-1 px-6 py-24 text-center">
      <div className="mb-8">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" className="mx-auto mb-6">
          <path
            d="M24 2C16 10 8 14 8 24a16 16 0 0 0 32 0c0-10-8-14-16-22Z"
            fill="var(--fire)"
            fillOpacity="0.9"
          />
          <path
            d="M24 18c-3 4-6 7-6 11a6 6 0 0 0 12 0c0-4-3-7-6-11Z"
            fill="var(--bg)"
            fillOpacity="0.65"
          />
        </svg>
        <h1 className="text-3xl font-semibold tracking-tight mb-2">Phoenix</h1>
        <p className="text-text2 text-base max-w-sm mx-auto">
          Reconstruct what happened. Find what caused it. Verify the fix before it ships.
        </p>
      </div>

      <div className="flex gap-3">
        <Link
          href="/incidents"
          className="px-5 py-2.5 bg-fire text-white rounded font-medium text-sm hover:bg-fire/90 transition-colors"
        >
          View incidents
        </Link>
        <Link
          href="/incidents/INC-20241031-0042"
          className="px-5 py-2.5 bg-surface2 text-text border border-border2 rounded font-medium text-sm hover:bg-surface transition-colors"
        >
          Demo incident
        </Link>
      </div>

      <div className="mt-20 grid grid-cols-3 gap-6 max-w-2xl w-full text-left">
        {[
          {
            icon: '⬡',
            title: 'Causal graph',
            body: 'Builds a directed evidence graph using PC-algorithm causal discovery and LLM-scored edge plausibility.',
          },
          {
            icon: '⏱',
            title: 'Sandbox replay',
            body: 'Snapshots system state before the incident and replays the exact event sequence in an isolated environment.',
          },
          {
            icon: '✦',
            title: 'Contract verification',
            body: 'Every repair candidate passes pre/postcondition checks and property-based tests before it surfaces.',
          },
        ].map(({ icon, title, body }) => (
          <div key={title} className="p-4 bg-surface border border-border rounded-lg">
            <div className="text-fire text-lg mb-2">{icon}</div>
            <div className="font-medium text-sm mb-1">{title}</div>
            <p className="text-text2 text-xs leading-relaxed">{body}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
