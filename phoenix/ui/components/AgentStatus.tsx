'use client'

type State = 'done' | 'running' | 'waiting' | 'idle'

interface Agent { name: string; task: string; state: State }

const AGENTS: Agent[] = [
  { name: 'Investigator', task: 'Analysed 9 events across 4 services',              state: 'done'    },
  { name: 'Simulator',    task: 'Counterfactual fork confirmed root cause',           state: 'done'    },
  { name: 'Repairer',     task: 'Generated 3 patch candidates',                      state: 'done'    },
  { name: 'Verifier',     task: 'Running property tests on RC-A1B2-01…',             state: 'running' },
]

const DOT: Record<State, string> = {
  done:    'bg-teal',
  running: 'bg-fire animate-pulse-slow',
  waiting: 'bg-amber',
  idle:    'bg-line2',
}

const LABEL_COLOR: Record<State, string> = {
  done:    'text-teal',
  running: 'text-fire',
  waiting: 'text-amber',
  idle:    'text-ink3',
}

export function AgentStatus() {
  return (
    <div className="p-4 flex flex-col gap-2">
      <div className="text-2xs text-ink3 uppercase tracking-widest mb-2">Agent activity</div>
      {AGENTS.map(a => (
        <div key={a.name} className="flex items-start gap-3 p-3 rounded border border-line bg-panel2">
          <span className={`w-1.5 h-1.5 rounded-full mt-1 shrink-0 ${DOT[a.state]}`} />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-ink leading-none">{a.name}</div>
            <div className="text-2xs text-ink3 mt-1 leading-snug truncate">{a.task}</div>
          </div>
          <span className={`mono text-2xs shrink-0 mt-0.5 ${LABEL_COLOR[a.state]}`}>{a.state}</span>
        </div>
      ))}
    </div>
  )
}
