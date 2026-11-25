'use client'

import { useState } from 'react'
import { type TimelineEvent } from '@/lib/demo'

const LANE: Record<string, { color: string; label: string }> = {
  DEPLOY:      { color: '#f59e0b', label: 'Deploy'  },
  CODE_CHANGE: { color: '#8b5cf6', label: 'Code'    },
  ALERT:       { color: '#ef4444', label: 'Alert'   },
  METRIC:      { color: '#3b82f6', label: 'Metric'  },
  TRACE:       { color: '#06b6d4', label: 'Trace'   },
  LOG:         { color: '#6b7280', label: 'Log'     },
}

const SEV_OPACITY: Record<string, number> = {
  INFO: 0.35, WARN: 0.65, ERROR: 0.9, CRITICAL: 1,
}

function fmt(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC',
  })
}

export function TimelineViewer({
  events,
  incidentStart,
  onSelect,
}: {
  events:         TimelineEvent[]
  incidentStart?: string
  onSelect?:      (e: TimelineEvent) => void
}) {
  const [hovered, setHovered] = useState<TimelineEvent | null>(null)

  if (!events.length) return null

  const times = events.map(e => +new Date(e.timestamp))
  const minT  = Math.min(...times)
  const maxT  = Math.max(...times)
  const span  = maxT - minT || 1
  const pct   = (t: number) => `${((t - minT) / span) * 100}%`

  const laneOrder = ['DEPLOY', 'CODE_CHANGE', 'ALERT', 'METRIC', 'TRACE', 'LOG'] as const
  const usedTypes = new Set(events.map(e => e.sourceType))
  const lanes     = laneOrder.filter(l => usedTypes.has(l))
  const incPct    = incidentStart ? ((+new Date(incidentStart) - minT) / span) * 100 : null

  return (
    <div className="bg-panel border border-line rounded-xl overflow-hidden">

      {/* Time axis */}
      <div className="flex justify-between px-5 pt-2.5 pb-1">
        <span className="mono text-xs text-ink3">{fmt(new Date(minT).toISOString())} UTC</span>
        {incidentStart && (
          <span className="text-xs font-medium text-red">⚡ Incident starts {fmt(incidentStart)} UTC</span>
        )}
        <span className="mono text-xs text-ink3">{fmt(new Date(maxT).toISOString())} UTC</span>
      </div>

      {/* Lanes */}
      <div className="relative">
        {/* Incident marker line */}
        {incPct !== null && (
          <div
            className="absolute top-0 bottom-0 z-20 pointer-events-none"
            style={{ left: `calc(72px + ${incPct}% * (100% - 72px) / 100)`, width: 1, background: 'var(--red)', opacity: 0.5 }}
          />
        )}

        {lanes.map(lane => {
          const cfg  = LANE[lane]
          const evts = events.filter(e => e.sourceType === lane)
          return (
            <div key={lane} className="flex items-center h-9 border-t border-line">
              <span className="w-[72px] pl-4 text-xs mono font-medium shrink-0" style={{ color: cfg.color }}>
                {cfg.label}
              </span>
              <div className="flex-1 relative h-full">
                {evts.map(ev => (
                  <button
                    key={ev.id}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 hover:scale-150 transition-transform focus:outline-none z-10"
                    style={{ left: pct(+new Date(ev.timestamp)) }}
                    onMouseEnter={() => setHovered(ev)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSelect?.(ev)}
                    aria-label={ev.message}
                  >
                    <div style={{
                      width:        lane === 'ALERT' ? 10 : lane === 'DEPLOY' ? 9 : 7,
                      height:       lane === 'ALERT' ? 10 : lane === 'DEPLOY' ? 9 : 7,
                      borderRadius: lane === 'DEPLOY' ? 2 : '50%',
                      transform:    lane === 'DEPLOY' ? 'rotate(45deg)' : undefined,
                      background:   cfg.color,
                      opacity:      SEV_OPACITY[ev.severity],
                    }} />
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Hover row — fixed height, no layout shift */}
      <div className="border-t border-line h-9 flex items-center px-5 gap-4">
        {hovered ? (
          <>
            <span className="mono text-xs text-ink3 shrink-0">{fmt(hovered.timestamp)} UTC</span>
            <span className="text-sm font-medium text-fire shrink-0">{hovered.service}</span>
            <span className={`mono text-xs font-semibold shrink-0 ${
              hovered.severity === 'ERROR' || hovered.severity === 'CRITICAL' ? 'text-red' :
              hovered.severity === 'WARN' ? 'text-amber' : 'text-ink3'
            }`}>{hovered.severity}</span>
            <span className="text-sm text-ink2 truncate">{hovered.message}</span>
          </>
        ) : (
          <span className="text-xs text-ink3">Hover any event for details</span>
        )}
      </div>
    </div>
  )
}
