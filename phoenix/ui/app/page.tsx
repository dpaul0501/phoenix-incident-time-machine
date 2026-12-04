'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { KeyPanel } from '@/components/KeyPanel'
import { loadKeyConfig, saveKeyConfig, type KeyConfig } from '@/lib/keys'

const DEMO_LOG = `2024-10-31T23:41:03Z INFO  inventory-service Deployed v2.14.1 — bulk inventory locking for flash sales
2024-10-31T23:44:30Z WARN  inventory-service db.lock_wait_duration_ms at 87ms (baseline 12ms)
2024-10-31T23:46:55Z WARN  inventory-service Lock acquisition timeout 503ms for SKU batch [10042..10289]
2024-10-31T23:47:02Z ERROR inventory-service DB connection pool exhausted: 50/50 connections in use
2024-10-31T23:47:14Z ERROR payment-service   Inventory reservation timed out after 3 retries
2024-10-31T23:47:30Z CRIT  payment-service   Error rate >5% for 1min — SLO breach imminent
2024-10-31T23:47:45Z ERROR api-gateway       5xx rate at 18.7% (SLO threshold 1%)
2024-10-31T23:48:01Z ERROR cart-service      Checkout failed: PaymentServiceUnavailable`

type Tab = 'paste' | 'upload' | 'demo'

export default function HomePage() {
  const router = useRouter()
  const [tab, setTab]   = useState<Tab>('paste')
  const [text, setText] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [keyCfg, setKeyCfg] = useState<KeyConfig>({ provider: 'anthropic', model: 'claude-opus-5-5', apiKey: '', remember: false })
  const [fileName, setFileName] = useState('')

  useEffect(() => { setKeyCfg(loadKeyConfig()) }, [])

  const hasKey = keyCfg.apiKey.length > 0 && keyCfg.model.length > 0

  function analyse(source: 'paste' | 'upload' | 'demo', content: string) {
    if (source !== 'demo') {
      if (!hasKey) return
      saveKeyConfig(keyCfg)
    }
    localStorage.setItem('phoenix_analysis_input', JSON.stringify({
      raw: content, source,
      ...(source !== 'demo' ? { provider: keyCfg.provider, model: keyCfg.model } : {}),
    }))
    router.push('/analyse')
  }

  function handleFiles(files: FileList | null) {
    if (!files?.length) return
    const f = files[0]
    const reader = new FileReader()
    reader.onload = e => {
      setText(e.target?.result as string)
      setFileName(f.name)
    }
    reader.readAsText(f)
  }

  return (
    <div className="flex flex-col flex-1">

      {/* Hero */}
      <div className="flex flex-col items-center justify-center flex-1 px-6 py-16 text-center max-w-3xl mx-auto w-full">

        <div className="mb-8">
          <svg width="52" height="52" viewBox="0 0 52 52" fill="none" className="mx-auto mb-6">
            <path d="M26 2C18 10 8 14 8 26a18 18 0 0 0 36 0C44 14 34 10 26 2Z" fill="var(--fire)" />
            <path d="M26 18c-3 4.5-6 7.5-6 12a6 6 0 0 0 12 0c0-4.5-3-7.5-6-12Z" fill="var(--bg)" fillOpacity=".6" />
          </svg>

          <h1 className="text-3xl font-semibold tracking-tight text-ink mb-4 leading-tight">
            Diagnose any incident in minutes
          </h1>
          <p className="text-base text-ink2 leading-relaxed max-w-xl mx-auto">
            Paste logs, traces, or deployment records. Phoenix builds the causal chain, finds the root cause, and generates a verified fix.
          </p>
        </div>

        {/* Input card */}
        <div className="w-full max-w-2xl bg-panel border border-line rounded-xl overflow-hidden">

          {/* Tabs */}
          <div className="flex border-b border-line">
            {(['paste', 'upload', 'demo'] as Tab[]).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-3 text-sm font-medium transition-colors capitalize ${
                  tab === t
                    ? 'text-ink border-b-2 border-fire -mb-px bg-panel2'
                    : 'text-ink2 hover:text-ink'
                }`}
              >
                {t === 'paste' ? 'Paste logs' : t === 'upload' ? 'Upload files' : 'Try demo'}
              </button>
            ))}
          </div>

          {/* Tab: Paste */}
          {tab === 'paste' && (
            <div className="p-5 flex flex-col gap-4">
              <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                rows={8}
                className="w-full bg-bg border border-line rounded-lg p-4 text-sm mono text-ink2 resize-y focus:outline-none focus:border-line2 placeholder:text-ink3"
                placeholder={`2024-10-31 23:46:55 ERROR inventory-service Lock timeout after 503ms for batch SKU-10042..10289\n2024-10-31 23:47:02 ERROR inventory-service DB connection pool exhausted: 50/50 connections\n2024-10-31 23:47:14 ERROR payment-service Upstream timeout calling inventory-service /reserve`}
                spellCheck={false}
              />
              <KeyPanel config={keyCfg} onChange={setKeyCfg} />
              <button
                disabled={!text.trim() || !hasKey}
                onClick={() => analyse('paste', text)}
                className="w-full py-3 bg-fire text-white rounded-lg text-base font-semibold hover:opacity-90 transition-opacity disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {hasKey ? 'Analyse →' : 'Add an API key to analyse'}
              </button>
            </div>
          )}

          {/* Tab: Upload */}
          {tab === 'upload' && (
            <div className="p-5 flex flex-col gap-4">
              <div
                onDragOver={e => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={e => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }}
                onClick={() => fileRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-12 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors ${
                  dragging ? 'border-fire bg-fire/5' : 'border-line2 hover:border-line hover:bg-panel2'
                }`}
              >
                <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="text-ink3">
                  <path d="M16 4v16M8 12l8-8 8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M4 24v2a2 2 0 002 2h20a2 2 0 002-2v-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
                <div className="text-sm text-ink2 text-center">
                  <span className="text-ink font-medium">Drop files here</span> or click to browse<br/>
                  <span className="text-ink3 text-xs">.log · .json · .csv · .txt</span>
                </div>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".log,.json,.csv,.txt"
                className="hidden"
                onChange={e => handleFiles(e.target.files)}
              />
              {fileName && (
                <div className="text-sm text-ink2 text-left">
                  Loaded <span className="mono text-ink">{fileName}</span> · {text.split('\n').filter(l => l.trim()).length} lines
                </div>
              )}
              <KeyPanel config={keyCfg} onChange={setKeyCfg} />
              <button
                disabled={!text.trim() || !hasKey}
                onClick={() => analyse('upload', text)}
                className="w-full py-3 bg-fire text-white rounded-lg text-base font-semibold hover:opacity-90 transition-opacity disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {!text.trim() ? 'Choose a file to analyse' : hasKey ? 'Analyse →' : 'Add an API key to analyse'}
              </button>
            </div>
          )}

          {/* Tab: Demo */}
          {tab === 'demo' && (
            <div className="p-5 flex flex-col gap-4">
              <div className="bg-bg border border-line rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <span className="inline-flex items-center px-2 py-0.5 rounded border border-red/20 bg-red/5 text-red mono text-xs font-medium">CRITICAL</span>
                  <span className="text-sm font-semibold text-ink">Payment cascade — Halloween traffic spike</span>
                </div>
                <p className="text-sm text-ink2 leading-relaxed mb-4">
                  31 Oct 2024, 23:47 UTC — payment error rates spiked from 0.1% to 34% over 8 minutes,
                  affecting ~127,000 checkout attempts. The cascade originated 6 minutes after a deployment to inventory-service.
                </p>
                <pre className="mono text-xs text-ink3 leading-relaxed overflow-x-auto whitespace-pre-wrap bg-panel2 rounded p-3 border border-line">
{DEMO_LOG}
                </pre>
              </div>
              <button
                onClick={() => analyse('demo', DEMO_LOG)}
                className="w-full py-3 bg-fire text-white rounded-lg text-base font-semibold hover:opacity-90 transition-opacity"
              >
                Analyse demo incident →
              </button>
            </div>
          )}

        </div>
      </div>

      {/* How it works strip */}
      <div className="border-t border-line bg-panel">
        <div className="max-w-4xl mx-auto px-8 py-10 grid grid-cols-4 gap-0 divide-x divide-line">
          {[
            { n: '01', label: 'Ingest',   body: 'Logs, traces, deploys, metrics — unified into a single corrected timeline.' },
            { n: '02', label: 'Cause',    body: 'PC-algorithm causal discovery distinguishes root cause from correlated noise.' },
            { n: '03', label: 'Simulate', body: 'Snapshot system state before the incident, replay it in an isolated sandbox.' },
            { n: '04', label: 'Repair',   body: 'LLM-generated patches verified against behavioral contracts before surfacing.' },
          ].map(({ n, label, body }) => (
            <div key={n} className="px-6 first:pl-0 last:pr-0">
              <div className="flex items-baseline gap-2 mb-2">
                <span className="mono text-xs text-ink3">{n}</span>
                <span className="text-sm font-semibold text-ink">{label}</span>
              </div>
              <p className="text-sm text-ink2 leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}
