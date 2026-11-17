'use client'

import { useState } from 'react'
import { type TimelineEvent } from '@/lib/demo'

const LANE_CFG = {
  DEPLOY:      { color: '#d97706', label: 'Deploy' },
  CODE_CHANGE: { color: '#7c3aed', label: 'Code'   },
  ALERT:       { color: '#e83a5a', label: 'Alert'  },
  METRIC:      { color: '#3b82f6', label: 'Metric' },
  TRACE:       { color: '#06b6d4', label: 'Trace'  },
  LOG:         { color: '#55556a', label: 'Log'    },
} as const

const SEV_OPACITY: Record<string, number> = { INFO: 0.35, WARN: 0.65, ERROR: 0.9, CRITICAL: 1 }

function ts(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC',
  })
}

interface Props {
  events: TimelineEvent[]
  incidentStart?: string
  onSelect?: (event: TimelineEvent) => void
}

export function TimelineViewer({ events, incidentStart, onSelect }: Props) {
  const [hovered, setHovered] = useState<TimelineEvent | null>(null)

  if (events.length === 0) return null

  const times    = events.map(e => +new Date(e.timestamp))
  const minT     = Math.min(...times)
  const maxT     = Math.max(...times)
  const span     = maxT - minT || 1
  const pct      = (t: number) => ((t - minT) / span) * 100

  const laneOrder = Object.keys(LANE_CFG) as (keyof typeof LANE_CFG)[]
  const usedTypes = new Set(events.map(e => e.sourceType))
  const lanes     = laneOrder.filter(l => usedTypes.has(l))

  const incidentPct = incidentStart ? pct(+new Date(incidentStart)) : null

  return (
    <div className="bg-surface border border-border rounded-lg overflow-hidden">
      {/* Time header */}
      <div className="flex justify-between px-4 py-1.5 border-b border-border text-[10px] mono text-text3">
        <span>{ts(new Date(minT).toISOString())} UTC</span>
        {incidentStart && (
          <span className="text-red">⚡ {ts(incidentStart)} UTC</span>
        )}
        <span>{ts(new Date(maxT).toISOString())} UTC</span>
      </div>

      {/* Lanes */}
      <div className="relative">
        {incidentPct != null && (
          <div
            className="absolute top-0 bottom-0 pointer-events-none z-10"
            style={{
              left: `calc(44px + ${incidentPct}% * (100% - 44px) / 100)`,
              width: 1,
              background: 'var(--red)',
              opacity: 0.4,
            }}
          />
        )}

        {lanes.map(lane => {
          const cfg        = LANE_CFG[lane]
          const laneEvents = events.filter(e => e.sourceType === lane)

          return (
            <div
              key={lane}
              className="flex items-center border-b border-border last:border-0"
              style={{ height: 32 }}
            >
              <span
                className="w-11 pl-2 text-[9px] mono shrink-0 uppercase tracking-wider"
                style={{ color: cfg.color, opacity: 0.75 }}
              >
                {cfg.label}
              </span>
              <div className="flex-1 relative h-full">
                {laneEvents.map(ev => (
                  <button
                    key={ev.id}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-transform hover:scale-150 focus:outline-none"
                    style={{ left: `${pct(+new Date(ev.timestamp))}%` }}
                    onMouseEnter={() => setHovered(ev)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSelect?.(ev)}
                    aria-label={ev.message}
                  >
                    <div
                      style={{
                        width:   lane === 'ALERT' ? 9 : lane === 'DEPLOY' ? 8 : 6,
                        height:  lane === 'ALERT' ? 9 : lane === 'DEPLOY' ? 8 : 6,
                        background: cfg.color,
                        opacity: SEV_OPACITY[ev.severity],
                        borderRadius: lane === 'DEPLOY' ? 1 : '50%',
                        transform:    lane === 'DEPLOY' ? 'rotate(45deg)' : undefined,
                      }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Hover row */}
      <div className={`px-4 py-2 border-t border-border bg-surface2 transition-opacity ${hovered ? 'opacity-100' : 'opacity-0'}`} style={{ minHeight: 36 }}>
        {hovered && (
          <div className="flex items-center gap-3 text-xs">
            <span className="mono text-text3">{ts(hovered.timestamp)}</span>
            <span className="text-fire font-medium">{hovered.service}</span>
            <span className={`mono ${hovered.severity === 'CRITICAL' || hovered.severity === 'ERROR' ? 'text-red' : hovered.severity === 'WARN' ? 'text-amber' : 'text-text3'}`}>
              {hovered.severity}
            </span>
            <span className="text-text2 truncate">{hovered.message}</span>
          </div>
        )}
      </div>
    </div>
  )
}
