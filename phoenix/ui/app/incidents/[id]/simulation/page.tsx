'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { useIncident } from '@/components/IncidentProvider'
import { runSimulation, type SimulationConfig, type SimulationEvent, type SimulationResult } from '@/lib/simulator'

type RunState = 'idle' | 'running' | 'done'

const SNAPSHOT_LABELS: Record<SimulationConfig['snapshotOffset'], string> = {
  '5min':          '5 min before incident',
  '10min':         '10 min before incident',
  'first_anomaly': 'At first anomaly',
}

const SPEED_LABELS: Record<SimulationConfig['speed'], string> = {
  '1x':      '1× real-time',
  '10x':     '10× faster',
  '100x':    '100× faster',
  'instant': 'Instant',
}

function EventRow({ ev }: { ev: SimulationEvent }) {
  const typeColor: Record<string, string> = {
    deploy:   'text-amber',
    info:     'text-ink3',
    timeout:  'text-amber',
    error:    'text-red',
    recovery: 'text-teal',
    request:  'text-blue',
  }
  return (
    <div className="flex items-start gap-3 py-2 border-b border-line last:border-0 animate-fade-in">
      <span className="mono text-xs text-ink3 shrink-0 pt-0.5 w-20">
        {new Date(ev.timestamp).toLocaleTimeString('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
      <span className="text-xs font-medium text-fire shrink-0 w-32 truncate pt-0.5">{ev.service}</span>
      <span className={`mono text-xs font-medium shrink-0 w-16 pt-0.5 ${typeColor[ev.type] ?? 'text-ink2'}`}>{ev.type}</span>
      <span className="text-sm text-ink2 flex-1 leading-snug">{ev.message}</span>
      {ev.errorRate !== undefined && (
        <span className={`mono text-xs tabular-nums shrink-0 pt-0.5 ${ev.errorRate > 5 ? 'text-red' : ev.errorRate > 1 ? 'text-amber' : 'text-teal'}`}>
          {ev.errorRate.toFixed(1)}%
        </span>
      )}
    </div>
  )
}

export default function SimulationPage() {
  const bundle = useIncident()
  const { resourceLabel, resourceCapacity } = bundle.simulation

  const [config, setConfig] = useState<SimulationConfig>({
    snapshotOffset: '5min',
    patchId:        null,
    speed:          '10x',
  })
  const [runState,  setRunState]  = useState<RunState>('idle')
  const [events,    setEvents]    = useState<SimulationEvent[]>([])
  const [result,    setResult]    = useState<SimulationResult | null>(null)
  const [liveRate,  setLiveRate]  = useState<number>(0)
  const [liveConns, setLiveConns] = useState<number>(resourceCapacity ?? 0)
  const logRef = useRef<HTMLDivElement>(null)

  async function handleRun() {
    setRunState('running')
    setEvents([])
    setResult(null)
    setLiveRate(0)
    setLiveConns(resourceCapacity ?? 0)

    const scenario = (config.patchId && bundle.simulation.byPatch[config.patchId]) || bundle.simulation.baseline
    const res = await runSimulation(config, scenario, (ev, idx, total) => {
      setEvents(prev => [...prev, ev])
      if (ev.errorRate  !== undefined) setLiveRate(ev.errorRate)
      if (ev.connections !== undefined) setLiveConns(ev.connections)
      // Auto-scroll log
      requestAnimationFrame(() => {
        if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
      })
    })

    setResult(res)
    setRunState('done')
  }

  const selectedPatch = config.patchId
    ? bundle.patches.find(p => p.id === config.patchId) ?? null
    : null

  return (
    <div className="flex h-[calc(100vh-56px)] overflow-hidden">

      {/* ── Left: controls ──────────────────────────────────────────── */}
      <div className="w-72 shrink-0 border-r border-line flex flex-col bg-panel">
        <div className="px-5 py-4 border-b border-line">
          <Link href={`/incidents/${bundle.routeId}`} className="text-sm text-ink3 hover:text-ink2 transition-colors">← workspace</Link>
          <h2 className="text-lg font-semibold text-ink mt-3 leading-snug">
            {bundle.source === 'llm' ? 'Projected replay' : 'Sandbox simulator'}
          </h2>
          <p className="text-sm text-ink2 mt-1 leading-snug">
            {bundle.source === 'llm'
              ? `How ${bundle.producedBy} expects the incident to unfold with and without each patch, inferred from your logs. Not executed — verify in a real sandbox.`
              : 'Replays the exact event sequence in an isolated environment with your chosen patch applied.'}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-6">

          {/* How it works */}
          <div className="bg-panel2 border border-line rounded-lg p-4">
            <div className="text-xs font-medium text-ink3 uppercase tracking-widest mb-3">How it works</div>
            <div className="flex flex-col gap-3">
              {[
                { n: '1', t: 'Snapshot', b: 'System state captured before the incident — connections, configs, service topology.' },
                { n: '2', t: 'Patch',    b: 'Your chosen fix is applied to the snapshot. No production system is touched.' },
                { n: '3', t: 'Replay',   b: 'The exact event sequence that caused the incident runs against the patched system.' },
                { n: '4', t: 'Verdict',  b: 'Did the failure still occur? Error rates, connection counts, outcome explained.' },
              ].map(({ n, t, b }) => (
                <div key={n} className="flex gap-3">
                  <div className="w-5 h-5 rounded-full bg-line2 flex items-center justify-center shrink-0 mt-0.5">
                    <span className="mono text-xs text-ink3">{n}</span>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-ink">{t}</div>
                    <div className="text-xs text-ink2 mt-0.5 leading-relaxed">{b}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Snapshot point */}
          <div>
            <label className="block text-xs font-medium text-ink3 uppercase tracking-widest mb-2">Snapshot point</label>
            <div className="flex flex-col gap-1">
              {(['5min', '10min', 'first_anomaly'] as SimulationConfig['snapshotOffset'][]).map(o => (
                <button
                  key={o}
                  onClick={() => setConfig(c => ({ ...c, snapshotOffset: o }))}
                  className={`text-left px-3 py-2.5 rounded border text-sm transition-colors ${
                    config.snapshotOffset === o
                      ? 'bg-fire/10 border-fire/30 text-ink'
                      : 'border-line text-ink2 hover:bg-panel2 hover:text-ink'
                  }`}
                >
                  {SNAPSHOT_LABELS[o]}
                </button>
              ))}
            </div>
          </div>

          {/* Patch */}
          <div>
            <label className="block text-xs font-medium text-ink3 uppercase tracking-widest mb-2">Apply patch</label>
            <div className="flex flex-col gap-1">
              <button
                onClick={() => setConfig(c => ({ ...c, patchId: null }))}
                className={`text-left px-3 py-2.5 rounded border text-sm transition-colors ${
                  config.patchId === null
                    ? 'bg-panel2 border-line2 text-ink'
                    : 'border-line text-ink2 hover:bg-panel2 hover:text-ink'
                }`}
              >
                None — baseline replay
              </button>
              {bundle.patches.map(p => (
                <button
                  key={p.id}
                  onClick={() => setConfig(c => ({ ...c, patchId: p.id }))}
                  className={`text-left px-3 py-2.5 rounded border transition-colors ${
                    config.patchId === p.id
                      ? 'bg-fire/10 border-fire/30 text-ink'
                      : 'border-line text-ink2 hover:bg-panel2 hover:text-ink'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{p.id}</span>
                    <span className={`mono text-xs ${p.status === 'SANDBOX_PASS' ? 'text-teal' : p.status === 'SANDBOX_FAIL' ? 'text-red' : 'text-ink3'}`}>
                      {p.confidence * 100 | 0}%
                    </span>
                  </div>
                  <div className="text-xs text-ink3 mt-0.5 leading-snug truncate">{p.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Speed */}
          <div>
            <label className="block text-xs font-medium text-ink3 uppercase tracking-widest mb-2">Replay speed</label>
            <div className="grid grid-cols-2 gap-1">
              {(['1x', '10x', '100x', 'instant'] as SimulationConfig['speed'][]).map(s => (
                <button
                  key={s}
                  onClick={() => setConfig(c => ({ ...c, speed: s }))}
                  className={`py-2 rounded border text-sm font-medium mono transition-colors ${
                    config.speed === s
                      ? 'bg-fire/10 border-fire/30 text-fire'
                      : 'border-line text-ink2 hover:bg-panel2 hover:text-ink'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Run button */}
        <div className="p-5 border-t border-line">
          <button
            onClick={handleRun}
            disabled={runState === 'running'}
            className="w-full py-3.5 bg-fire text-white rounded-lg text-base font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {runState === 'running' ? (
              <span className="flex items-center justify-center gap-2">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="animate-spin-slow">
                  <circle cx="8" cy="8" r="6" stroke="white" strokeOpacity=".3" strokeWidth="2"/>
                  <path d="M8 2a6 6 0 0 1 6 6" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                </svg>
                Running…
              </span>
            ) : runState === 'done' ? 'Run again' : 'Run simulation'}
          </button>
        </div>
      </div>

      {/* ── Right: live output ───────────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col">

        {/* Live metrics bar */}
        <div className="border-b border-line px-6 py-3 flex items-center gap-8 bg-panel shrink-0 h-14">
          <LiveMetric
            label="Error rate"
            value={runState === 'idle' ? '—' : `${liveRate.toFixed(1)}%`}
            color={liveRate > 5 ? 'red' : liveRate > 1 ? 'amber' : runState === 'idle' ? 'neutral' : 'teal'}
          />
          <div className="vr" />
          {resourceLabel && resourceCapacity ? (
            <>
              <LiveMetric
                label={resourceLabel}
                value={runState === 'idle' ? '—' : `${liveConns}/${resourceCapacity}`}
                color={liveConns >= resourceCapacity ? 'red' : liveConns > resourceCapacity * 0.8 ? 'amber' : runState === 'idle' ? 'neutral' : 'teal'}
              />
              <div className="vr" />
            </>
          ) : null}
          <LiveMetric
            label="Events replayed"
            value={runState === 'idle' ? '—' : String(events.length)}
            color="neutral"
          />
          {result && (
            <>
              <div className="vr" />
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded border text-sm font-semibold ${
                result.passed
                  ? 'bg-teal/10 border-teal/25 text-teal'
                  : 'bg-red/10 border-red/25 text-red'
              }`}>
                {result.passed ? (
                  <>
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M2.5 7l3 3 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    Failure prevented
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                    Failure reproduced
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Event log */}
        <div ref={logRef} className="flex-1 overflow-y-auto px-6 py-2 bg-bg">
          {runState === 'idle' && (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-ink3">
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" opacity=".3">
                <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M15 20l4 4 7-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span className="text-base">Configure and run a simulation to see the event replay</span>
            </div>
          )}
          {events.map((ev, i) => (
            <EventRow key={i} ev={ev} />
          ))}
        </div>

        {/* Result card */}
        {result && (
          <div className="border-t border-line bg-panel p-6 shrink-0 animate-slide-up">
            <div className="max-w-2xl">
              <div className="flex items-start gap-6 mb-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-ink3 uppercase tracking-widest">Error rate before</span>
                  <span className="text-3xl font-bold tabular-nums text-red">{result.errorRateBefore}%</span>
                </div>
                <div className="flex items-center pt-6">
                  <svg width="40" height="16" viewBox="0 0 40 16" fill="none">
                    <path d="M0 8h36M28 2l8 6-8 6" stroke="var(--ink-3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-ink3 uppercase tracking-widest">Error rate after</span>
                  <span className={`text-3xl font-bold tabular-nums ${result.passed ? 'text-teal' : 'text-red'}`}>
                    {result.errorRateAfter}%
                  </span>
                </div>
                {result.passed && (
                  <div className="ml-auto flex flex-col gap-1">
                    <span className="text-xs text-ink3 uppercase tracking-widest">Improvement</span>
                    <span className="text-3xl font-bold tabular-nums text-teal">
                      -{((result.errorRateBefore - result.errorRateAfter) / result.errorRateBefore * 100).toFixed(0)}%
                    </span>
                  </div>
                )}
              </div>
              <p className="text-base text-ink2 leading-relaxed">{result.explanation}</p>
              {result.passed && (
                <div className="mt-4 flex gap-3">
                  <Link
                    href={`/incidents/${bundle.routeId}/repair`}
                    className="px-4 py-2 bg-fire text-white rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity"
                  >
                    View patch & approve →
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}

function LiveMetric({ label, value, color }: { label: string; value: string; color: 'red' | 'amber' | 'teal' | 'neutral' }) {
  const c = { red: 'text-red', amber: 'text-amber', teal: 'text-teal', neutral: 'text-ink' }[color]
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-ink3 uppercase tracking-widest">{label}</span>
      <span className={`mono text-lg font-bold tabular-nums leading-none ${c}`}>{value}</span>
    </div>
  )
}
