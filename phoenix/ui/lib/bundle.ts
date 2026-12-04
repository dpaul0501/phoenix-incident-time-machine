/**
 * An IncidentBundle is everything the incident workspace pages render.
 * The demo incident is one bundle; analysing your own logs with an LLM key
 * produces another, stored in this browser and served at /incidents/custom.
 */
import {
  DEMO_INCIDENT, DEMO_EVENTS, DEMO_NODES, DEMO_EDGES, DEMO_PATCHES,
  type Incident, type TimelineEvent, type GraphNode, type GraphEdge, type PatchCandidate,
} from './demo'
import { demoScenario, type SimulationEvent } from './simulator'

export const CUSTOM_ROUTE_ID = 'custom'
export const CUSTOM_BUNDLE_KEY = 'phoenix_custom_bundle'

export interface RootCauseCard {
  service: string
  confidence: number          // 0–1
  summary: string
}

export interface SimScenario {
  events: SimulationEvent[]
  errorRateBefore: number
  errorRateAfter: number
  passed: boolean
  explanation: string
}

export type AgentState = 'done' | 'running' | 'waiting' | 'idle'

export interface AgentNote {
  name: string
  role: string
  task: string
  state: AgentState
  tools: string[]
}

export interface IncidentBundle {
  source: 'demo' | 'llm'
  /** Provider/model that produced an llm bundle, e.g. "Claude · claude-opus-5-5" */
  producedBy?: string
  routeId: string
  incident: Incident
  events: TimelineEvent[]
  nodes: GraphNode[]
  edges: GraphEdge[]
  rootCauses: RootCauseCard[]
  patches: PatchCandidate[]
  skew: { corrected: boolean; detail: string }
  simulation: {
    /** Saturating resource shown as a live gauge, e.g. "DB connections" (null: no gauge) */
    resourceLabel: string | null
    resourceCapacity: number | null
    baseline: SimScenario
    byPatch: Record<string, SimScenario>
  }
  report: {
    summary: string
    rootCauseLabel: string
    timeline: { time: string; text: string }[]
    impact: { label: string; value: string }[]
    remediation: { title: string; text: string }
    prevention: string[]
  }
  agents: AgentNote[]
}

export const DEMO_BUNDLE: IncidentBundle = {
  source: 'demo',
  routeId: DEMO_INCIDENT.id,
  incident: DEMO_INCIDENT,
  events: DEMO_EVENTS,
  nodes: DEMO_NODES,
  edges: DEMO_EDGES,
  rootCauses: [
    {
      service: 'inventory-service',
      confidence: 0.94,
      summary: 'v2.14.1 applies a 500 ms lock timeout per item. At 248 items per batch, the cumulative wait exhausts all 50 DB connections and cascades to payment-service.',
    },
    {
      service: 'payment-service',
      confidence: 0.34,
      summary: 'Retry storms on upstream timeout amplified pool pressure — a contributing factor, not the root cause.',
    },
  ],
  patches: DEMO_PATCHES,
  skew: { corrected: true, detail: '+127ms on worker-3' },
  simulation: {
    resourceLabel: 'DB connections',
    resourceCapacity: 50,
    baseline: demoScenario(null),
    byPatch: Object.fromEntries(DEMO_PATCHES.map(p => [p.id, demoScenario(p.id)])),
  },
  report: {
    summary:
      'Starting 31 Oct 2024 at 23:47 UTC, payment error rates spiked from 0.1% to 34% over 8 minutes, ' +
      'affecting approximately 127,000 checkout attempts. The cascade originated in inventory-service ' +
      '6 minutes after a deployment.',
    rootCauseLabel: 'inventory-service v2.14.1',
    timeline: [
      { time: '23:41:03', text: 'inventory-service v2.14.1 deployed — bulk lock feature' },
      { time: '23:44:30', text: 'Lock wait duration rises from 12 ms baseline to 87 ms' },
      { time: '23:46:55', text: 'First lock timeout: 503 ms per item on batch of 248 SKUs' },
      { time: '23:47:02', text: 'DB connection pool exhausted — 50/50 connections active' },
      { time: '23:47:14', text: 'payment-service reports inventory upstream timeout' },
      { time: '23:47:30', text: 'PagerDuty fires: payment error rate >5% sustained 1 min' },
      { time: '23:47:45', text: 'api-gateway 5xx rate reaches 18.7% (SLO threshold 1%)' },
      { time: '23:48:01', text: 'cart-service checkout failure rate peaks' },
      { time: '00:38:44', text: 'RC-A1B2-01 deployed — error rate returns to baseline 0.1%' },
    ],
    impact: [
      { label: 'Duration',         value: '51 min 32 s' },
      { label: 'Failed checkouts', value: '~127,000' },
      { label: 'Services down',    value: '4' },
    ],
    remediation: {
      title: 'RC-A1B2-01 · deployed 00:38 UTC',
      text:
        'Changed bulk lock acquisition to apply the 500 ms timeout to the entire batch, not each item. ' +
        'Error rate dropped from 18.7% to 0.1% in sandbox replay and confirmed in production.',
    },
    prevention: [
      'Add a bulk-lock load test to the pre-deploy checklist for inventory-service.',
      'Alert at 80% DB connection pool saturation — currently no alert fires below 100%.',
      'Add lock timeout semantics to the inventory-service behavioral contract and enforce with property-based tests.',
    ],
  },
  agents: [
    {
      name: 'Investigator', role: 'Hypothesis formation', state: 'done',
      task: 'Analysed 9 events across 4 services. Identified 2 candidate root causes.',
      tools: ['query_logs', 'query_traces', 'get_deployment_history'],
    },
    {
      name: 'Simulator', role: 'Counterfactual replay', state: 'done',
      task: 'Forked timeline at T-5min. Removing inventory-service v2.14.1 deploy prevents all downstream failures.',
      tools: ['create_snapshot', 'fork_timeline', 'compare_timelines'],
    },
    {
      name: 'Repairer', role: 'Patch generation', state: 'done',
      task: 'Generated 3 patch candidates. RC-A1B2-01 scored highest at 94% confidence.',
      tools: ['get_source_code', 'generate_patch', 'apply_patch_to_sandbox'],
    },
    {
      name: 'Verifier', role: 'Contract verification', state: 'running',
      task: 'Running property-based tests for LockManager.acquire_bulk contract…',
      tools: ['load_contracts', 'run_property_tests'],
    },
  ],
}

export function loadCustomBundle(): IncidentBundle | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(CUSTOM_BUNDLE_KEY)
    return raw ? (JSON.parse(raw) as IncidentBundle) : null
  } catch {
    return null
  }
}

export function saveCustomBundle(bundle: IncidentBundle) {
  localStorage.setItem(CUSTOM_BUNDLE_KEY, JSON.stringify(bundle))
}
