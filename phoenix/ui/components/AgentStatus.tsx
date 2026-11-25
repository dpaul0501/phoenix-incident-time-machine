'use client'

type State = 'done' | 'running' | 'waiting' | 'idle'

interface Agent {
  name:  string
  role:  string
  task:  string
  state: State
  tools: string[]
}

const AGENTS: Agent[] = [
  {
    name:  'Investigator',
    role:  'Hypothesis formation',
    state: 'done',
    task:  'Analysed 9 events across 4 services. Identified 2 candidate root causes.',
    tools: ['query_logs', 'query_traces', 'get_deployment_history'],
  },
  {
    name:  'Simulator',
    role:  'Counterfactual replay',
    state: 'done',
    task:  'Forked timeline at T-5min. Removing inventory-service v2.14.1 deploy prevents all downstream failures.',
    tools: ['create_snapshot', 'fork_timeline', 'compare_timelines'],
  },
  {
    name:  'Repairer',
    role:  'Patch generation',
    state: 'done',
    task:  'Generated 3 patch candidates. RC-A1B2-01 scored highest at 94% confidence.',
    tools: ['get_source_code', 'generate_patch', 'apply_patch_to_sandbox'],
  },
  {
    name:  'Verifier',
    role:  'Contract verification',
    state: 'running',
    task:  'Running property-based tests for LockManager.acquire_bulk contract…',
    tools: ['load_contracts', 'run_property_tests'],
  },
]

const STATE_RING: Record<State, string> = {
  done:    'bg-teal',
  running: 'bg-fire animate-pulse-slow',
  waiting: 'bg-amber',
  idle:    'bg-line2',
}

const STATE_LABEL_COLOR: Record<State, string> = {
  done:    'text-teal',
  running: 'text-fire',
  waiting: 'text-amber',
  idle:    'text-ink3',
}

export function AgentStatus() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink2 leading-relaxed mb-1">
        Four specialist agents ran in parallel. Each agent reasons, gathers evidence, and reports back to the PhoenixOrchestrator.
      </p>
      {AGENTS.map(agent => (
        <div
          key={agent.name}
          className={`rounded-xl border p-4 ${
            agent.state === 'running' ? 'border-fire/25 bg-fire/[0.04]' : 'border-line bg-panel2'
          }`}
        >
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex items-center gap-3">
              <div className={`w-2.5 h-2.5 rounded-full shrink-0 mt-0.5 ${STATE_RING[agent.state]}`} />
              <div>
                <div className="text-base font-semibold text-ink">{agent.name}</div>
                <div className="text-xs text-ink3">{agent.role}</div>
              </div>
            </div>
            <span className={`mono text-xs font-medium ${STATE_LABEL_COLOR[agent.state]}`}>
              {agent.state}
            </span>
          </div>

          <p className="text-sm text-ink2 leading-relaxed mb-3 ml-5">{agent.task}</p>

          <div className="flex flex-wrap gap-1.5 ml-5">
            {agent.tools.map(t => (
              <span key={t} className="mono text-xs px-2 py-0.5 rounded border border-line2 text-ink3">
                {t}()
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
