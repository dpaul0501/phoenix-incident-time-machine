'use client'

/**
 * /demo/video — Self-playing narrated demo.
 *
 * Open this page, hit the big Play button, then screen-record it.
 * Akash narrates each chapter while the matching app screen is shown
 * in an iframe below. Auto-advances through all 9 chapters.
 *
 * For the submission video:
 *   1. Open this page fullscreen (F11 or presentation mode)
 *   2. QuickTime → New Screen Recording
 *   3. Click Play
 *   4. It runs ~6 min total — trim to your best 3 min for submission
 */

import { useEffect, useRef, useState, useCallback } from 'react'

interface Chapter {
  id:        string
  title:     string
  route:     string
  audio:     string
  caption:   string   // shown as subtitle on the frame
  duration:  number   // approx seconds, for progress display
}

const CHAPTERS: Chapter[] = [
  {
    id: 'intro',
    title: 'What is Phoenix?',
    route: '/',
    audio: '/audio/segment_01_intro.mp3',
    caption: 'Phoenix — the incident time machine',
    duration: 35,
  },
  {
    id: 'problem',
    title: 'The incident',
    route: '/incidents',
    audio: '/audio/segment_02_problem.mp3',
    caption: 'Halloween night — 127,000 checkout failures',
    duration: 40,
  },
  {
    id: 'ingest',
    title: 'Paste your logs',
    route: '/',
    audio: '/audio/segment_03_ingest.mp3',
    caption: 'Any log format — paste, upload, or use demo data',
    duration: 38,
  },
  {
    id: 'analysis',
    title: 'Analysis pipeline',
    route: '/analyse',
    audio: '/audio/segment_04_analysis.mp3',
    caption: '847 events parsed · clock skew corrected · causal graph built',
    duration: 52,
  },
  {
    id: 'graph',
    title: 'Causal graph',
    route: '/incidents/INC-20241031-0042',
    audio: '/audio/segment_05_graph.mp3',
    caption: 'Directed causal chain — not correlation. Click nodes to inspect.',
    duration: 65,
  },
  {
    id: 'simulator',
    title: 'Sandbox simulator',
    route: '/incidents/INC-20241031-0042/simulation',
    audio: '/audio/segment_06_simulator.mp3',
    caption: 'Replay the incident · apply patch · watch error rate live',
    duration: 62,
  },
  {
    id: 'repair',
    title: 'Repair workbench',
    route: '/incidents/INC-20241031-0042/repair',
    audio: '/audio/segment_07_repair.mp3',
    caption: 'Three patches ranked · diff viewer · sandbox-verified',
    duration: 50,
  },
  {
    id: 'postmortem',
    title: 'Postmortem',
    route: '/incidents/INC-20241031-0042/report',
    audio: '/audio/segment_08_postmortem.mp3',
    caption: 'Auto-drafted report with prevention recommendations',
    duration: 43,
  },
  {
    id: 'summary',
    title: 'Team impact',
    route: '/',
    audio: '/audio/segment_09_summary.mp3',
    caption: '51 min MTTR → under 3 min to root cause',
    duration: 38,
  },
]

type State = 'idle' | 'playing' | 'paused' | 'done'

export default function VideoDemo() {
  const [state,    setState]    = useState<State>('idle')
  const [chapter,  setChapter]  = useState(0)
  const [progress, setProgress] = useState(0)   // 0–100 within chapter
  const [elapsed,  setElapsed]  = useState(0)
  const [duration, setDuration] = useState(0)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  const ch = CHAPTERS[chapter]
  const totalChapters = CHAPTERS.length

  // Load audio when chapter changes
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    el.pause()
    el.src = ch.audio
    el.load()
    setProgress(0)
    setElapsed(0)
    setDuration(0)
    if (state === 'playing') {
      el.play().catch(() => setState('paused'))
    }
  }, [chapter]) // eslint-disable-line

  // Audio event wiring
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    const onTime  = () => {
      setElapsed(el.currentTime)
      setProgress(el.duration ? (el.currentTime / el.duration) * 100 : 0)
    }
    const onMeta  = () => setDuration(el.duration)
    const onEnded = () => {
      if (chapter < CHAPTERS.length - 1) {
        setChapter(c => c + 1)
        // state stays 'playing', useEffect above will auto-play
      } else {
        setState('done')
      }
    }
    el.addEventListener('timeupdate',     onTime)
    el.addEventListener('loadedmetadata', onMeta)
    el.addEventListener('ended',          onEnded)
    return () => {
      el.removeEventListener('timeupdate',     onTime)
      el.removeEventListener('loadedmetadata', onMeta)
      el.removeEventListener('ended',          onEnded)
    }
  }, [chapter])

  const play = useCallback(() => {
    setState('playing')
    audioRef.current?.play().catch(() => setState('paused'))
  }, [])

  const pause = useCallback(() => {
    setState('paused')
    audioRef.current?.pause()
  }, [])

  const restart = useCallback(() => {
    setChapter(0)
    setProgress(0)
    setState('playing')
  }, [])

  function fmt(s: number) {
    if (!s || isNaN(s)) return '0:00'
    return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`
  }

  // Total elapsed across chapters (rough)
  const totalElapsedSec = CHAPTERS.slice(0, chapter).reduce((a, c) => a + c.duration, 0) + elapsed
  const totalDurationSec = CHAPTERS.reduce((a, c) => a + c.duration, 0)
  const totalPct = (totalElapsedSec / totalDurationSec) * 100

  return (
    <div className="fixed inset-0 bg-bg flex flex-col overflow-hidden" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
      <audio ref={audioRef} preload="metadata" />

      {/* ── Chapter indicator strip ──────────────────────────────────── */}
      <div className="flex gap-0.5 px-4 pt-3 pb-0 shrink-0">
        {CHAPTERS.map((c, i) => (
          <div
            key={c.id}
            className="flex-1 h-0.5 rounded-full transition-all duration-500"
            style={{
              background: i < chapter ? 'var(--teal)' :
                          i === chapter ? 'var(--fire)' :
                          'var(--line-2)',
            }}
          />
        ))}
      </div>

      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <div className="flex items-center px-5 py-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M9 0.5C6 3.5 2 5.5 2 9.5a7 7 0 0 0 14 0C16 5.5 12 3.5 9 0.5Z" fill="var(--fire)" />
            <path d="M9 6.5c-1.5 2-2.5 3.5-2.5 5a2.5 2.5 0 0 0 5 0c0-1.5-1-3-2.5-5Z" fill="var(--bg)" fillOpacity=".6" />
          </svg>
          <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>Phoenix</span>
          <span style={{ fontSize: 12, color: 'var(--ink-3)', marginLeft: 4 }}>
            Chapter {chapter + 1}/{totalChapters} — {ch.title}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-4">
          <span style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'JetBrains Mono, monospace' }}>
            {fmt(totalElapsedSec)} / {fmt(totalDurationSec)}
          </span>
          {state === 'idle' && (
            <button
              onClick={play}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '8px 20px', background: 'var(--fire)',
                border: 'none', borderRadius: 8, cursor: 'pointer',
                color: 'white', fontWeight: 700, fontSize: 14,
              }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2 1.5l9 4.5-9 4.5V1.5z" fill="white"/>
              </svg>
              Play demo
            </button>
          )}
          {state === 'playing' && (
            <button onClick={pause} style={{ padding: '8px 16px', background: 'var(--panel-2)', border: '1px solid var(--line-2)', borderRadius: 8, cursor: 'pointer', color: 'var(--ink-2)', fontSize: 13 }}>
              ⏸ Pause
            </button>
          )}
          {state === 'paused' && (
            <button onClick={play} style={{ padding: '8px 16px', background: 'var(--fire)', border: 'none', borderRadius: 8, cursor: 'pointer', color: 'white', fontWeight: 600, fontSize: 13 }}>
              ▶ Resume
            </button>
          )}
          {state === 'done' && (
            <button onClick={restart} style={{ padding: '8px 16px', background: 'var(--panel-2)', border: '1px solid var(--line-2)', borderRadius: 8, cursor: 'pointer', color: 'var(--ink-2)', fontSize: 13 }}>
              ↺ Replay
            </button>
          )}
        </div>
      </div>

      {/* ── Overall progress bar ─────────────────────────────────────── */}
      <div style={{ height: 2, background: 'var(--line)', margin: '0 20px', borderRadius: 2 }}>
        <div style={{ height: '100%', background: 'var(--fire)', borderRadius: 2, width: `${totalPct}%`, transition: 'width 0.3s' }} />
      </div>

      {/* ── App iframe ───────────────────────────────────────────────── */}
      <div className="flex-1 relative mx-4 mt-2 mb-0 rounded-xl overflow-hidden border border-line">
        <iframe
          ref={iframeRef}
          key={ch.route}  // force reload on route change
          src={`http://localhost:3000${ch.route}`}
          className="w-full h-full"
          style={{ border: 'none', display: 'block' }}
          title={ch.title}
        />

        {/* Idle overlay */}
        {state === 'idle' && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center"
            style={{ background: 'rgba(9,9,15,0.75)', backdropFilter: 'blur(4px)' }}
          >
            <svg width="52" height="52" viewBox="0 0 52 52" fill="none" style={{ marginBottom: 20 }}>
              <path d="M26 2C18 10 8 14 8 26a18 18 0 0 0 36 0C44 14 34 10 26 2Z" fill="var(--fire)" />
              <path d="M26 18c-3 4.5-6 7.5-6 12a6 6 0 0 0 12 0c0-4.5-3-7.5-6-12Z" fill="var(--bg)" fillOpacity=".6" />
            </svg>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }}>
              Phoenix — Incident Time Machine
            </div>
            <div style={{ fontSize: 14, color: 'var(--ink-2)', marginBottom: 28, textAlign: 'center', maxWidth: 480, lineHeight: 1.6 }}>
              A narrated walkthrough of how engineering teams go from alert to verified fix in minutes.
              Narrated by Akash · 9 chapters · ~6 minutes
            </div>
            <button
              onClick={play}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '14px 36px', background: 'var(--fire)',
                border: 'none', borderRadius: 10, cursor: 'pointer',
                color: 'white', fontWeight: 700, fontSize: 16,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M3 2l11 6-11 6V2z" fill="white"/>
              </svg>
              Play walkthrough
            </button>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 16, fontFamily: 'JetBrains Mono, monospace' }}>
              Screen-record this window for your demo video
            </div>
          </div>
        )}

        {/* Done overlay */}
        {state === 'done' && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center"
            style={{ background: 'rgba(9,9,15,0.8)', backdropFilter: 'blur(4px)' }}
          >
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }}>Walkthrough complete</div>
            <div style={{ fontSize: 14, color: 'var(--ink-2)', marginBottom: 24 }}>
              Built for Kiroween 2026 · github.com/dpaul0501/phoenix-incident-time-machine
            </div>
            <button onClick={restart} style={{ padding: '10px 24px', background: 'var(--panel-2)', border: '1px solid var(--line-2)', borderRadius: 8, cursor: 'pointer', color: 'var(--ink-2)', fontSize: 14 }}>
              ↺ Watch again
            </button>
          </div>
        )}
      </div>

      {/* ── Caption / subtitle bar ───────────────────────────────────── */}
      <div
        style={{
          height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center',
          gap: 12, padding: '0 20px', background: 'var(--panel)',
          borderTop: '1px solid var(--line)',
        }}
      >
        {/* Audio progress */}
        {(state === 'playing' || state === 'paused') && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 100 }}>
            <div style={{ width: 60, height: 2, background: 'var(--line-2)', borderRadius: 2 }}>
              <div style={{ height: '100%', background: 'var(--fire)', borderRadius: 2, width: `${progress}%`, transition: 'width 0.5s' }} />
            </div>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--ink-3)' }}>
              {fmt(elapsed)}
            </span>
          </div>
        )}

        {/* Caption */}
        <div style={{ flex: 1, textAlign: 'center', fontSize: 13, color: 'var(--ink-2)' }}>
          {state !== 'idle' && state !== 'done' ? ch.caption : 'Phoenix · Kiroween 2026 · github.com/dpaul0501/phoenix-incident-time-machine'}
        </div>

        {/* Chapter nav dots */}
        <div style={{ display: 'flex', gap: 5, minWidth: 100, justifyContent: 'flex-end' }}>
          {CHAPTERS.map((c, i) => (
            <button
              key={c.id}
              onClick={() => { setChapter(i); if (state === 'playing') setTimeout(() => audioRef.current?.play(), 100) }}
              style={{
                width: i === chapter ? 20 : 6,
                height: 6,
                borderRadius: 3,
                border: 'none',
                cursor: 'pointer',
                transition: 'all 0.3s',
                background: i === chapter ? 'var(--fire)' : i < chapter ? 'var(--teal)' : 'var(--line-2)',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
