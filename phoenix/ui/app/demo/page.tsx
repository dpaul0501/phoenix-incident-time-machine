'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import Link from 'next/link'

interface Chapter {
  id:        string
  title:     string
  duration:  string   // approx
  audio:     string   // /audio/segment_XX.mp3
  route:     string   // the app page this narrates
  routeLabel:string
  transcript:string
  keyPoints: string[]
}

const CHAPTERS: Chapter[] = [
  {
    id: 'intro',
    title: 'What is Phoenix?',
    duration: '0:35',
    audio: '/audio/segment_01_intro.mp3',
    route: '/',
    routeLabel: 'Home',
    transcript: 'Meet Phoenix — the incident time machine for engineering teams. When production breaks, the average team spends 40–60 minutes correlating evidence across a dozen tools before they even know what went wrong. Phoenix cuts that to minutes.',
    keyPoints: ['Paste logs from any source', 'No integration setup required', 'From alert to root cause in minutes'],
  },
  {
    id: 'problem',
    title: 'The incident scenario',
    duration: '0:40',
    audio: '/audio/segment_02_problem.mp3',
    route: '/incidents',
    routeLabel: 'Incident list',
    transcript: 'Halloween night. Traffic is 3× normal. At 11:47 PM, payment errors spike from 0.1% to 34% in 8 minutes. 127,000 checkout attempts fail. The on-call engineer has a PagerDuty alert, Slack thread, Datadog graphs, and no idea which of the six deploys from today is responsible.',
    keyPoints: ['Real-world cascade failure', '127,000 users affected', '51-minute MTTR without Phoenix'],
  },
  {
    id: 'ingest',
    title: 'Step 1 — Paste your evidence',
    duration: '0:38',
    audio: '/audio/segment_03_ingest.mp3',
    route: '/',
    routeLabel: 'Ingest page',
    transcript: 'The engineer pastes their log output directly into Phoenix — or uploads a log file, JSON trace export, or CSV from Prometheus. No integration setup. Phoenix accepts logs from any format and normalises everything into a unified timeline.',
    keyPoints: ['Paste, upload, or use demo data', 'Any log format: JSON, plain text, syslog', 'One click to start analysis'],
  },
  {
    id: 'analysis',
    title: 'Step 2 — Watch the analysis',
    duration: '0:52',
    audio: '/audio/segment_04_analysis.mp3',
    route: '/analyse',
    routeLabel: 'Analysis pipeline',
    transcript: '847 events parsed. Clock skew corrected (+127ms on worker-3 — which would have inverted apparent causality without correction). The PC algorithm builds the causal graph. One root cause identified at 94% confidence.',
    keyPoints: ['Clock skew correction prevents false causality', 'PC algorithm — not just correlation', 'Confidence score on every finding'],
  },
  {
    id: 'graph',
    title: 'Step 3 — Read the causal graph',
    duration: '1:05',
    audio: '/audio/segment_05_graph.mp3',
    route: '/incidents/INC-20241031-0042',
    routeLabel: 'Investigation workspace',
    transcript: 'Each node is a real event. Each arrow means "this directly caused that." The orange glowing node is the root cause — the deploy at 11:41 PM. Node size shows impact. Edge thickness shows causal confidence. Click any node to see what it caused, how many users were affected, and what removing it counterfactually would have done.',
    keyPoints: ['Directed causal arrows — not correlation', 'Node size = blast radius impact', 'Edge thickness = causal confidence', 'Click nodes for full narrative'],
  },
  {
    id: 'simulator',
    title: 'Step 4 — Prove it in the sandbox',
    duration: '1:02',
    audio: '/audio/segment_06_simulator.mp3',
    route: '/incidents/INC-20241031-0042/simulation',
    routeLabel: 'Sandbox simulator',
    transcript: 'Phoenix snapshots system state 5 minutes before the incident. No live production access needed. It replays the exact event sequence. Watch the error rate climb to 18.7%. Now apply patch RC-A1B2-01 and run again. Error rate stays at 0.1%. Failure prevented. Sandbox verified.',
    keyPoints: ['No production access required', 'Exact event sequence replay', 'Live error rate + connection metrics', 'Three patches tested, verdicts compared'],
  },
  {
    id: 'repair',
    title: 'Step 5 — Apply the fix',
    duration: '0:50',
    audio: '/audio/segment_07_repair.mp3',
    route: '/incidents/INC-20241031-0042/repair',
    routeLabel: 'Repair workbench',
    transcript: 'Three patch candidates ranked by confidence. The top patch: apply the 500ms timeout to the entire batch, not each item. Three lines of code. Error rate: 18.7% → 0.1%. All behavioral contracts pass. The engineer clicks "Approve for staging."',
    keyPoints: ['LLM-generated, ranked by confidence', 'Diff with risk annotations', 'Behavioral contract verification', 'Sandbox proof before staging'],
  },
  {
    id: 'postmortem',
    title: 'Step 6 — Postmortem auto-draft',
    duration: '0:43',
    audio: '/audio/segment_08_postmortem.mp3',
    route: '/incidents/INC-20241031-0042/report',
    routeLabel: 'Postmortem report',
    transcript: 'The postmortem writes itself. Timeline, root cause, impact numbers, the fix applied, and three prevention recommendations. Export to Markdown or PDF. Prevention: add a bulk-lock load test, alert at 80% connection pool, add lock timeout to behavioral contract.',
    keyPoints: ['Structured report auto-generated', 'Prevention recommendations included', 'Export to Markdown / PDF', 'Links back to evidence for every claim'],
  },
  {
    id: 'summary',
    title: 'Team impact summary',
    duration: '0:38',
    audio: '/audio/segment_09_summary.mp3',
    route: '/',
    routeLabel: 'Home',
    transcript: '51 minutes to resolve without Phoenix. Under 3 minutes to root cause with Phoenix. The on-call engineer stops being a detective and starts being a decision maker. They see what caused it, what fixes it, and proof the fix works — before touching production.',
    keyPoints: ['51 min MTTR → <3 min to root cause', 'Engineers decide, not investigate', 'No production changes until proof exists'],
  },
]

export default function DemoPage() {
  const [current,  setCurrent]  = useState(0)
  const [playing,  setPlaying]  = useState(false)
  const [progress, setProgress] = useState(0)
  const [elapsed,  setElapsed]  = useState(0)
  const [duration, setDuration] = useState(0)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const chapter = CHAPTERS[current]

  // Load audio when chapter changes
  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.pause()
    audioRef.current.src = chapter.audio
    audioRef.current.load()
    setProgress(0)
    setElapsed(0)
    setDuration(0)
    if (playing) {
      audioRef.current.play().catch(() => setPlaying(false))
    }
  }, [current]) // eslint-disable-line react-hooks/exhaustive-deps

  const play = useCallback(() => {
    if (!audioRef.current) return
    audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }, [])

  const pause = useCallback(() => {
    audioRef.current?.pause()
    setPlaying(false)
  }, [])

  const togglePlay = useCallback(() => {
    playing ? pause() : play()
  }, [playing, play, pause])

  const next = useCallback(() => {
    if (current < CHAPTERS.length - 1) {
      setCurrent(c => c + 1)
      setPlaying(true)
    }
  }, [current])

  const prev = useCallback(() => {
    if (current > 0) {
      setCurrent(c => c - 1)
      setPlaying(false)
    }
  }, [current])

  // Audio event handlers
  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    const onTime  = () => {
      setElapsed(el.currentTime)
      setProgress(el.duration ? (el.currentTime / el.duration) * 100 : 0)
    }
    const onMeta  = () => setDuration(el.duration)
    const onEnded = () => { setPlaying(false); if (current < CHAPTERS.length - 1) next() }
    const onPlay  = () => setPlaying(true)
    const onPause = () => setPlaying(false)

    el.addEventListener('timeupdate',      onTime)
    el.addEventListener('loadedmetadata',  onMeta)
    el.addEventListener('ended',           onEnded)
    el.addEventListener('play',            onPlay)
    el.addEventListener('pause',           onPause)
    return () => {
      el.removeEventListener('timeupdate',      onTime)
      el.removeEventListener('loadedmetadata',  onMeta)
      el.removeEventListener('ended',           onEnded)
      el.removeEventListener('play',            onPlay)
      el.removeEventListener('pause',           onPause)
    }
  }, [current, next])

  function fmt(s: number) {
    if (!s || isNaN(s)) return '0:00'
    const m = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    const el = audioRef.current
    if (!el || !el.duration) return
    const rect = e.currentTarget.getBoundingClientRect()
    const pct  = (e.clientX - rect.left) / rect.width
    el.currentTime = pct * el.duration
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-bg">
      <audio ref={audioRef} src={chapter.audio} preload="metadata" />

      {/* ── Page header ───────────────────────────────────────────────── */}
      <div className="px-8 py-5 border-b border-line flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink">How Phoenix works</h1>
          <p className="text-sm text-ink2 mt-0.5">
            Narrated walkthrough · Akash voice · 9 chapters
          </p>
        </div>
        <Link href="/" className="text-sm text-ink3 hover:text-ink2 transition-colors">
          ← Back to app
        </Link>
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* ── Chapter list ──────────────────────────────────────────────── */}
        <div className="w-72 shrink-0 border-r border-line flex flex-col overflow-y-auto bg-panel">
          <div className="px-4 pt-4 pb-2 text-xs font-semibold text-ink3 uppercase tracking-widest">Chapters</div>
          {CHAPTERS.map((ch, i) => (
            <button
              key={ch.id}
              onClick={() => { setCurrent(i); setPlaying(false) }}
              className={`text-left px-4 py-3 border-b border-line transition-colors flex items-start gap-3 ${
                i === current ? 'bg-panel2' : 'hover:bg-panel2'
              }`}
            >
              {/* Chapter number / play indicator */}
              <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold mono ${
                i === current && playing ? 'bg-fire text-white' :
                i === current            ? 'bg-fire/15 text-fire border border-fire/30' :
                i < current              ? 'bg-teal/15 text-teal' :
                'bg-line2 text-ink3'
              }`}>
                {i === current && playing ? (
                  <span className="animate-pulse-slow">▶</span>
                ) : i < current ? (
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M2 5l2.5 2.5L8 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                ) : (
                  i + 1
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className={`text-sm font-medium leading-snug ${i === current ? 'text-ink' : 'text-ink2'}`}>
                  {ch.title}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="mono text-xs text-ink3">{ch.duration}</span>
                  <span className="text-xs text-ink3">·</span>
                  <span className="text-xs text-ink3">{ch.routeLabel}</span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* ── Main content ──────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">

          {/* Chapter title */}
          <div className="px-8 py-5 border-b border-line shrink-0">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mono text-xs text-ink3 uppercase tracking-widest mb-1">
                  Chapter {current + 1} of {CHAPTERS.length}
                </div>
                <h2 className="text-2xl font-semibold text-ink">{chapter.title}</h2>
              </div>
              <Link
                href={chapter.route}
                className="shrink-0 px-4 py-2 bg-fire/10 border border-fire/25 text-fire text-sm font-medium rounded-lg hover:bg-fire/15 transition-colors"
              >
                Open in app: {chapter.routeLabel} →
              </Link>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-8 py-6 flex flex-col gap-6">

            {/* ── Audio player ────────────────────────────────────────── */}
            <div className="bg-panel border border-line rounded-xl overflow-hidden">
              {/* Waveform placeholder + voice info */}
              <div className="px-6 py-5 border-b border-line flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  playing ? 'bg-fire' : 'bg-panel2 border border-line2'
                }`}>
                  {playing ? (
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <rect x="2" y="2" width="3.5" height="10" rx="1" fill="white"/>
                      <rect x="8.5" y="2" width="3.5" height="10" rx="1" fill="white"/>
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M3 2l9 5-9 5V2z" fill="var(--ink-2)"/>
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-ink">Akash — ElevenLabs</div>
                  <div className="text-xs text-ink3">Indian male · warm, articulate · multilingual v2</div>
                </div>
                <div className="mono text-sm text-ink2 tabular-nums">
                  {fmt(elapsed)} / {fmt(duration)}
                </div>
              </div>

              {/* Seek bar */}
              <div
                className="mx-6 my-3 h-2 bg-line rounded-full overflow-hidden cursor-pointer hover:h-3 transition-all"
                onClick={seek}
              >
                <div
                  className="h-full bg-fire rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>

              {/* Controls */}
              <div className="px-6 pb-4 flex items-center gap-3">
                <button
                  onClick={prev}
                  disabled={current === 0}
                  className="p-2 rounded-lg text-ink3 hover:text-ink2 disabled:opacity-30 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M12 3L5 8l7 5V3z" fill="currentColor"/>
                    <rect x="2" y="3" width="2" height="10" rx="1" fill="currentColor"/>
                  </svg>
                </button>

                <button
                  onClick={togglePlay}
                  className="w-10 h-10 rounded-full bg-fire flex items-center justify-center hover:opacity-90 transition-opacity"
                >
                  {playing ? (
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <rect x="2" y="2" width="3.5" height="10" rx="1" fill="white"/>
                      <rect x="8.5" y="2" width="3.5" height="10" rx="1" fill="white"/>
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M3 2l9 5-9 5V2z" fill="white"/>
                    </svg>
                  )}
                </button>

                <button
                  onClick={next}
                  disabled={current === CHAPTERS.length - 1}
                  className="p-2 rounded-lg text-ink3 hover:text-ink2 disabled:opacity-30 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M4 3l7 5-7 5V3z" fill="currentColor"/>
                    <rect x="12" y="3" width="2" height="10" rx="1" fill="currentColor"/>
                  </svg>
                </button>

                <div className="ml-4 flex-1 text-xs text-ink3">
                  {playing ? 'Playing…' : 'Click play or select a chapter'}
                </div>

                {current < CHAPTERS.length - 1 && (
                  <button onClick={next} className="text-xs text-ink3 hover:text-ink2 transition-colors">
                    Next: {CHAPTERS[current + 1].title} →
                  </button>
                )}
              </div>
            </div>

            {/* ── Transcript ──────────────────────────────────────────── */}
            <div>
              <div className="text-xs font-semibold text-ink3 uppercase tracking-widest mb-3">Transcript</div>
              <p className="text-base text-ink2 leading-relaxed bg-panel border border-line rounded-xl px-6 py-5">
                {chapter.transcript}
              </p>
            </div>

            {/* ── Key points ──────────────────────────────────────────── */}
            <div>
              <div className="text-xs font-semibold text-ink3 uppercase tracking-widest mb-3">Key points</div>
              <div className="flex flex-col gap-2">
                {chapter.keyPoints.map((pt, i) => (
                  <div key={i} className="flex items-start gap-3 px-5 py-3 bg-panel border border-line rounded-lg">
                    <div className="w-1.5 h-1.5 rounded-full bg-fire shrink-0 mt-2" />
                    <span className="text-sm text-ink leading-relaxed">{pt}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Team usage context ──────────────────────────────────── */}
            {current === 0 && (
              <div className="bg-fire/[0.04] border border-fire/20 rounded-xl px-6 py-5">
                <div className="text-sm font-semibold text-fire mb-3">Who uses Phoenix and when</div>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { role: 'On-call engineer', when: 'Alert fires', action: 'Paste logs → get root cause in 2 minutes instead of 50' },
                    { role: 'Platform team',    when: 'Post-incident', action: 'Run sandbox to prove fix works before staging deploy' },
                    { role: 'Engineering lead', when: 'Postmortem',   action: 'Share auto-generated report with prevention recommendations' },
                  ].map(({ role, when, action }) => (
                    <div key={role} className="flex flex-col gap-1">
                      <div className="text-sm font-semibold text-ink">{role}</div>
                      <div className="text-xs text-fire mono">{when}</div>
                      <p className="text-sm text-ink2 leading-relaxed">{action}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  )
}
