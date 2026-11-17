/**
 * TimelineViewer — Horizontal timeline with event lanes and time scrubber.
 *
 * Shows events organized by source type (lane), with a scrubber that
 * drives the causal graph state. The incident window is highlighted in red.
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import { formatDistanceToNow, format, parseISO } from 'date-fns'

interface TimelineEvent {
  id: string
  service: string
  sourceType: 'LOG' | 'METRIC' | 'TRACE' | 'DEPLOY' | 'ALERT' | 'CODE_CHANGE'
  timestamp: string
  severity: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL'
  message: string
}

interface TimelineViewerProps {
  events: TimelineEvent[]
  incidentStart?: string
  incidentEnd?: string
  onTimeSelect?: (timestamp: string) => void
  onEventSelect?: (event: TimelineEvent) => void
}

const LANE_CONFIG = {
  DEPLOY:      { color: '#f59e0b', label: 'Deploys',  height: 24 },
  CODE_CHANGE: { color: '#8b5cf6', label: 'Code',     height: 24 },
  METRIC:      { color: '#3b82f6', label: 'Metrics',  height: 24 },
  TRACE:       { color: '#06b6d4', label: 'Traces',   height: 24 },
  LOG:         { color: '#6b7280', label: 'Logs',     height: 24 },
  ALERT:       { color: '#ff3366', label: 'Alerts',   height: 24 },
}

const SEVERITY_OPACITY = {
  INFO: 0.4,
  WARN: 0.7,
  ERROR: 0.9,
  CRITICAL: 1.0,
}

export function TimelineViewer({
  events,
  incidentStart,
  incidentEnd,
  onTimeSelect,
  onEventSelect,
}: TimelineViewerProps) {
  const [hoveredEvent, setHoveredEvent] = useState<TimelineEvent | null>(null)
  const [scrubPosition, setScrubPosition] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  if (events.length === 0) {
    return (
      <div className="bg-phoenix-surface rounded-lg border border-phoenix-border p-6 text-center text-phoenix-muted text-sm">
        No events loaded yet. Ingest incident data to populate the timeline.
      </div>
    )
  }

  const timestamps = events.map(e => new Date(e.timestamp).getTime())
  const minTime = Math.min(...timestamps)
  const maxTime = Math.max(...timestamps)
  const timeRange = maxTime - minTime || 1

  const timeToPercent = (ts: number) => ((ts - minTime) / timeRange) * 100

  const laneTypes = Array.from(new Set(events.map(e => e.sourceType)))
  const laneOrder: (keyof typeof LANE_CONFIG)[] = ['DEPLOY', 'CODE_CHANGE', 'ALERT', 'METRIC', 'TRACE', 'LOG']
  const activeLanes = laneOrder.filter(l => laneTypes.includes(l))

  return (
    <div ref={containerRef} className="bg-phoenix-surface rounded-lg border border-phoenix-border overflow-hidden">
      {/* Time axis */}
      <div className="px-16 py-2 border-b border-phoenix-border flex justify-between text-xs text-phoenix-muted font-mono">
        <span>{format(new Date(minTime), 'HH:mm:ss')} UTC</span>
        <span className="text-phoenix-fire text-center">
          {incidentStart && `⚡ Incident @ ${format(parseISO(incidentStart), 'HH:mm:ss')}`}
        </span>
        <span>{format(new Date(maxTime), 'HH:mm:ss')} UTC</span>
      </div>

      {/* Lanes */}
      <div className="relative">
        {incidentStart && incidentEnd && (
          <div
            className="absolute top-0 bottom-0 bg-phoenix-error opacity-10 pointer-events-none z-10"
            style={{
              left: `calc(4rem + ${timeToPercent(new Date(incidentStart).getTime())}% * (100% - 8rem) / 100)`,
              width: `calc(${timeToPercent(new Date(incidentEnd).getTime()) - timeToPercent(new Date(incidentStart).getTime())}% * (100% - 8rem) / 100)`,
            }}
          />
        )}

        {activeLanes.map(laneType => {
          const config = LANE_CONFIG[laneType]
          const laneEvents = events.filter(e => e.sourceType === laneType)

          return (
            <div key={laneType} className="flex items-center border-b border-phoenix-border last:border-0" style={{ height: `${config.height + 16}px` }}>
              <div className="w-16 px-2 text-xs font-mono shrink-0" style={{ color: config.color }}>
                {config.label}
              </div>
              <div className="flex-1 relative h-full">
                {laneEvents.map(event => (
                  <div
                    key={event.id}
                    className="absolute top-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-150"
                    style={{
                      left: `${timeToPercent(new Date(event.timestamp).getTime())}%`,
                    }}
                    onMouseEnter={() => setHoveredEvent(event)}
                    onMouseLeave={() => setHoveredEvent(null)}
                    onClick={() => onEventSelect?.(event)}
                  >
                    <div
                      className="rounded-sm"
                      style={{
                        width: laneType === 'ALERT' ? 10 : 6,
                        height: laneType === 'ALERT' ? 10 : 6,
                        background: config.color,
                        opacity: SEVERITY_OPACITY[event.severity],
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Hover tooltip */}
      {hoveredEvent && (
        <div className="p-3 border-t border-phoenix-border bg-phoenix-surface-2 text-xs font-mono">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-phoenix-muted">{format(parseISO(hoveredEvent.timestamp), 'HH:mm:ss.SSS')}</span>
            <span className="text-phoenix-fire">{hoveredEvent.service}</span>
            <span className={`px-1 rounded text-xs ${
              hoveredEvent.severity === 'CRITICAL' ? 'bg-phoenix-error text-white' :
              hoveredEvent.severity === 'ERROR' ? 'text-phoenix-error' :
              hoveredEvent.severity === 'WARN' ? 'text-phoenix-warn' :
              'text-phoenix-muted'
            }`}>{hoveredEvent.severity}</span>
          </div>
          <div className="text-gray-300 truncate max-w-2xl">{hoveredEvent.message}</div>
        </div>
      )}
    </div>
  )
}
