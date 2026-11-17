'use client'

import { useState, useRef } from 'react'
import { type TimelineEvent } from '@/lib/demo'

const LANE: Record<string, { color: string; label: string }> = {
  DEPLOY:      { color: '#c97d1a', label: 'deploy'  },
  CODE_CHANGE: { color: '#7c5aed', label: 'code'    },
  ALERT:       { color: '#e8395a', label: 'alert'   },
  METRIC:      { color: '#3d7fe8', label: 'metric'  },
  TRACE:       { color: '#0891b2', label: 'trace'   },
  LOG:         { color: '#44445a', label: 'log'     },
}

const OPACITY: Record<string, number> = { INFO: 0.3, WARN: 0.6, ERROR: 0.85, CRITICAL: 1 }

function fmt(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC',
  })
}

interface Props {
  events: TimelineEvent[]
  incidentStart?: string
  onSelect?: (e: TimelineEvent) => void
}

export function TimelineViewer({ events, incidentStart, onSelect }: Props) {
  const [hovered, setHovered] = useState<TimelineEvent | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  if (!events.length) return null

  const times  = events.map(e => +new Date(e.timestamp))
  const minT   = Math.min(...times)
  const maxT   = Math.max(...times)
  const span   = maxT - minT || 1
  const pct    = (t: number) => `${((t - minT) / span) * 100}%`

  const laneOrder = ['DEPLOY', 'CODE_CHANGE', 'ALERT', 'METRIC', 'TRACE', 'LOG'] as const
  const usedTypes = new Set(events.map(e => e.sourceType))
  const lanes     = laneOrder.filter(l => usedTypes.has(l))

  const incPct = incidentStart ? ((+new Date(incidentStart) - minT) / span) * 100 : null

  return (
    <div className="bg-panel border border-line rounded-lg overflow-hidden select-none">

      {/* Tick labels */}
      <div className="flex px-16 pt-2 pb-1">
        <span className="mono text-2xs text-ink3">{fmt(new Date(minT).toISOString())}</span>
        <span className="mono text-2xs text-ink3 ml-auto">{fmt(new Date(maxT).toISOString())}</span>
      </div>

      {/* Lane rows */}
      <div ref={ref} className="relative pb-1">

        {/* Incident marker */}
        {incPct !== null && (
          <div
            className="absolute top-0 bottom-0 z-20 pointer-events-none flex flex-col items-center"
            style={{ left: `calc(64px + ${incPct}% * (100% - 64px) / 100)` }}
          >
            <div className="w-px flex-1 bg-red opacity-50" />
          </div>
        )}

        {lanes.map(lane => {
          const cfg   = LANE[lane]
          const evts  = events.filter(e => e.sourceType === lane)
          return (
            <div key={lane} className="flex items-center h-7 border-t border-line first:border-0">
              <span className="w-16 pl-3 mono text-2xs shrink-0" style={{ color: cfg.color, opacity: 0.7 }}>
                {cfg.label}
              </span>
              <div className="flex-1 relative h-full">
                {evts.map(ev => (
                  <button
                    key={ev.id}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 hover:scale-[2] transition-transform focus:outline-none z-10"
                    style={{ left: pct(+new Date(ev.timestamp)) }}
                    onMouseEnter={() => setHovered(ev)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSelect?.(ev)}
                  >
                    <div style={{
                      width:   lane === 'ALERT' ? 7 : lane === 'DEPLOY' ? 6 : 5,
                      height:  lane === 'ALERT' ? 7 : lane === 'DEPLOY' ? 6 : 5,
                      borderRadius: lane === 'DEPLOY' ? '1px' : '50%',
                      transform:    lane === 'DEPLOY' ? 'rotate(45deg)' : undefined,
                      background:   cfg.color,
                      opacity:      OPACITY[ev.severity],
                    }} />
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Hover detail */}
      <div
        className={`flex items-center gap-3 px-4 h-8 border-t border-line transition-opacity ${hovered ? 'opacity-100' : 'opacity-0'}`}
      >
        {hovered && (
          <>
            <span className="mono text-2xs text-ink3">{fmt(hovered.timestamp)} UTC</span>
            <span className="text-xs text-fire font-medium">{hovered.service}</span>
            <span className={`mono text-2xs ${hovered.severity === 'ERROR' || hovered.severity === 'CRITICAL' ? 'text-red' : hovered.severity === 'WARN' ? 'text-amber' : 'text-ink3'}`}>
              {hovered.severity}
            </span>
            <span className="text-xs text-ink2 truncate">{hovered.message}</span>
          </>
        )}
      </div>
    </div>
  )
}
