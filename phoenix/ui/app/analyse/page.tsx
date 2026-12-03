'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { runAnalysis, INITIAL_STEPS, type AnalysisStep, type AnalysisResult } from '@/lib/analyser'
import { DEMO_INCIDENT } from '@/lib/demo'

type Phase = 'running' | 'done' | 'error'

function StepRow({ step, index }: { step: AnalysisStep; index: number }) {
  return (
    <div className="flex items-start gap-4 py-4 border-b border-line last:border-0">

      {/* Status icon */}
      <div className="mt-0.5 w-6 h-6 flex items-center justify-center shrink-0">
        {step.status === 'complete' && (
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="10" r="9" fill="var(--teal)" fillOpacity=".15" stroke="var(--teal)" strokeWidth="1.5"/>
            <path d="M6 10l3 3 5-5" stroke="var(--teal)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )}
        {step.status === 'running' && (
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="animate-spin-slow">
            <circle cx="10" cy="10" r="8" stroke="var(--line2)" strokeWidth="2"/>
            <path d="M10 2a8 8 0 0 1 8 8" stroke="var(--fire)" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        )}
        {step.status === 'pending' && (
          <div className="w-5 h-5 rounded-full border border-line2" />
        )}
        {step.status === 'error' && (
          <div className="w-5 h-5 rounded-full border border-red bg-red/10 flex items-center justify-center">
            <span className="text-red text-xs font-bold">!</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-2">
          <span className={`font-medium text-base ${
            step.status === 'complete' ? 'text-ink' :
            step.status === 'running'  ? 'text-ink' :
            'text-ink3'
          }`}>
            {step.label}
          </span>
          {step.status === 'running' && (
            <span className="text-sm text-fire mono">{step.progress}%</span>
          )}
          {step.status === 'complete' && (
            <span className="text-sm text-teal mono">done</span>
          )}
        </div>

        {/* Progress bar */}
        <div className="h-1.5 bg-line rounded-full overflow-hidden mb-2">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${step.progress}%`,
              background: step.status === 'complete' ? 'var(--teal)' :
                          step.status === 'running'  ? 'var(--fire)' :
                          'var(--line2)',
            }}
          />
        </div>

        {/* Detail text */}
        {(step.status === 'running' || step.status === 'complete') && (
          <p className="text-sm text-ink2">{step.detail}</p>
        )}
      </div>
    </div>
  )
}

export default function AnalysePage() {
  const router = useRouter()
  const [steps,  setSteps]  = useState<AnalysisStep[]>(INITIAL_STEPS)
  const [phase,  setPhase]  = useState<Phase>('running')
  const [result, setResult] = useState<AnalysisResult | null>(null)

  useEffect(() => {
    const stored = typeof window !== 'undefined'
      ? localStorage.getItem('phoenix_analysis_input')
      : null

    const input = stored
      ? JSON.parse(stored)
      : { raw: '', source: 'demo' as const }

    runAnalysis(input, updatedSteps => setSteps(updatedSteps))
      .then(res => {
        setResult(res)
        setPhase('done')
      })
      .catch(() => setPhase('error'))
  }, [])

  const totalProgress = Math.round(
    steps.reduce((sum, s) => sum + s.progress, 0) / steps.length
  )

  return (
    <div className="flex flex-col flex-1 items-center justify-start px-6 py-16">
      <div className="w-full max-w-xl">

        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-3">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M12 1C8 5 4 7 4 12a8 8 0 0 0 16 0c0-5-4-7-8-11Z" fill="var(--fire)" />
              <path d="M12 8c-1.5 2-3 3.5-3 5.5a3 3 0 0 0 6 0c0-2-1.5-3.5-3-5.5Z" fill="var(--bg)" fillOpacity=".6" />
            </svg>
            <h1 className="text-2xl font-semibold text-ink tracking-tight">
              {phase === 'running' ? 'Analysing incident…' : phase === 'done' ? 'Analysis complete' : 'Analysis failed'}
            </h1>
          </div>
          {phase === 'running' && (
            <p className="text-base text-ink2">
              Building the causal chain from your logs. This takes a few seconds.
            </p>
          )}
          {phase === 'done' && result && (
            <p className="text-base text-ink2">
              Found <span className="text-ink font-medium">{result.eventsFound} events</span> across{' '}
              <span className="text-ink font-medium">{result.servicesFound.length} services</span>.{' '}
              {result.rootCauses[0] && (
                <>Root cause identified in <span className="text-fire font-medium">{result.rootCauses[0].service}</span> with <span className="text-teal font-medium">{Math.round(result.rootCauses[0].confidence * 100)}% confidence</span>.</>
              )}
            </p>
          )}
        </div>

        {/* Steps */}
        <div className="bg-panel border border-line rounded-xl overflow-hidden mb-8">
          {steps.map((step, i) => (
            <StepRow key={step.id} step={step} index={i} />
          ))}
        </div>

        {/* Result summary — shown after completion */}
        {phase === 'done' && result && (
          <div className="bg-panel border border-line rounded-xl overflow-hidden mb-8 animate-fade-in">
            <div className="px-5 py-4 border-b border-line">
              <div className="text-xs text-ink3 uppercase tracking-widest font-medium mb-0.5">Summary</div>
            </div>
            <div className="grid grid-cols-3 divide-x divide-line">
              {[
                { label: 'Events parsed',   value: String(result.eventsFound)          },
                { label: 'Services traced', value: String(result.servicesFound.length)  },
                { label: 'Graph edges',     value: String(result.graph.edges)           },
              ].map(({ label, value }) => (
                <div key={label} className="px-5 py-4">
                  <div className="text-xs text-ink3 mb-1">{label}</div>
                  <div className="text-2xl font-semibold tabular-nums text-ink">{value}</div>
                </div>
              ))}
            </div>

            {/* Root cause preview */}
            {result.rootCauses[0] && (
              <div className="px-5 py-4 border-t border-line bg-fire/[0.04]">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-xs text-fire font-medium uppercase tracking-wide">Root cause</span>
                      <span className="mono text-xs text-teal font-medium">{Math.round(result.rootCauses[0].confidence * 100)}% confidence</span>
                    </div>
                    <div className="text-sm font-semibold text-ink mb-1">{result.rootCauses[0].service}</div>
                    <p className="text-sm text-ink2 leading-relaxed line-clamp-2">{result.rootCauses[0].summary}</p>
                  </div>
                  <div className="shrink-0 w-14 h-14 rounded-full border-2 border-fire flex items-center justify-center">
                    <span className="text-fire font-bold text-lg mono">{Math.round(result.rootCauses[0].confidence * 100)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Clock skew notice */}
            {result.skewCorrected && (
              <div className="px-5 py-3 border-t border-line flex items-center gap-2">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0">
                  <circle cx="7" cy="7" r="6" stroke="var(--amber)" strokeWidth="1.5"/>
                  <path d="M7 4v3.5l2 1.5" stroke="var(--amber)" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
                <span className="text-sm text-amber">Clock skew corrected: {result.skewDetail}</span>
              </div>
            )}
          </div>
        )}

        {/* CTA */}
        {phase === 'done' && result && (
          <button
            onClick={() => router.push(`/incidents/${DEMO_INCIDENT.id}`)}
            className="w-full py-4 bg-fire text-white rounded-xl text-base font-semibold hover:opacity-90 transition-opacity animate-slide-up"
          >
            View causal graph →
          </button>
        )}

        {phase === 'error' && (
          <div className="text-center">
            <p className="text-base text-ink2 mb-4">Something went wrong during analysis.</p>
            <button
              onClick={() => router.push('/')}
              className="px-6 py-3 bg-panel border border-line2 text-ink rounded-lg text-base hover:bg-panel2 transition-colors"
            >
              ← Try again
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
