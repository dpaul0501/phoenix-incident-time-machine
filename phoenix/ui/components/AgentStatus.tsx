'use client'

type AgentState = 'idle' | 'running' | 'done' | 'waiting'

interface Agent {
  name:  string
  role:  string
  state: AgentState
  task:  string
}

const AGENTS: Agent[] = [
  { name: 'Investigator', role: 'Hypothesis formation', state: 'done',    task: 'Analysed 9 events across 4 services' },
  { name: 'Simulator',    role: 'Counterfactual replay', state: 'done',    task: 'Confirmed root cause via counterfactual fork' },
  { name: 'Repairer',     role: 'Patch generation',      state: 'done',    task: 'Generated 3 patch candidates' },
  { name: 'Verifier',     role: 'Contract verification', state: 'running', task: 'Running property tests on RC-A1B2-01…' },
]

const STATE_STYLES: Record<AgentState, { dot: string; label: string }> = {
  idle:    { dot: 'bg-text3',    label: 'idle'    },
  waiting: { dot: 'bg-amber',    label: 'waiting' },
  running: { dot: 'bg-fire animate-pulse-dot', label: 'running' },
  done:    { dot: 'bg-teal',     label: 'done'    },
}

export function AgentStatus() {
  return (
    <div className="flex flex-col gap-1">
      {AGENTS.map(agent => {
        const s = STATE_STYLES[agent.state]
        return (
          <div key={agent.name} className="flex items-start gap-3 px-3 py-2.5 rounded bg-surface2 border border-border">
            <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${s.dot}`} />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-medium">{agent.name}</span>
                <span className="text-text3 text-[10px]">{agent.role}</span>
              </div>
              <div className="text-text3 text-xs mt-0.5 truncate">{agent.task}</div>
            </div>
            <span className={`text-[9px] mono uppercase tracking-widest mt-0.5 shrink-0 ${agent.state === 'running' ? 'text-fire' : agent.state === 'done' ? 'text-teal' : 'text-text3'}`}>
              {s.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}
