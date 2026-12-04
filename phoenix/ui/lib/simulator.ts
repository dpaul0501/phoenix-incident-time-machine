import { DEMO_PATCHES } from './demo'
import type { SimScenario } from './bundle'

export interface SimulationConfig {
  snapshotOffset: '5min' | '10min' | 'first_anomaly'
  patchId: string | null
  speed: '1x' | '10x' | '100x' | 'instant'
}

export interface SimulationEvent {
  timestamp: string
  service: string
  type: 'request' | 'error' | 'timeout' | 'recovery' | 'deploy' | 'info'
  message: string
  errorRate?: number
  connections?: number
}

export interface SimulationResult {
  passed: boolean
  eventsReplayed: number
  errorRateBefore: number
  errorRateAfter: number
  explanation: string
  events: SimulationEvent[]
}

/** Delay between events (ms) for each speed setting at 10x base interval */
const SPEED_MS: Record<SimulationConfig['speed'], number> = {
  '1x':      800,
  '10x':     200,
  '100x':     50,
  'instant':   0,
}

const BASE_TIME = new Date('2024-10-31T23:40:00Z').getTime()

function iso(offsetSec: number): string {
  return new Date(BASE_TIME + offsetSec * 1000).toISOString()
}

/** Generate the full event stream for a given patch (or null = baseline) */
function buildEvents(patchId: string | null): SimulationEvent[] {
  const patch = patchId ? DEMO_PATCHES.find(p => p.id === patchId) ?? null : null

  // Baseline events (no patch) — the incident unfolds
  const baseline: SimulationEvent[] = [
    { timestamp: iso(0),   service: 'inventory-service', type: 'deploy',  message: 'Snapshot restored at T-5min.  State: 50 idle DB connections.', connections: 50, errorRate: 0.1 },
    { timestamp: iso(63),  service: 'inventory-service', type: 'deploy',  message: 'v2.14.1 deployed — bulk lock strategy activated.', connections: 50, errorRate: 0.1 },
    { timestamp: iso(270), service: 'inventory-service', type: 'info',    message: 'First batch lock acquired. lock_wait=87ms (baseline 12ms).', connections: 48, errorRate: 0.2 },
    { timestamp: iso(355), service: 'inventory-service', type: 'timeout', message: 'Lock timeout 503ms for SKU batch [10042..10289] (248 items).', connections: 44, errorRate: 1.4 },
    { timestamp: iso(362), service: 'inventory-service', type: 'error',   message: 'DB connection pool exhausted: 50/50 connections in use.', connections: 50, errorRate: 8.2 },
    { timestamp: iso(374), service: 'payment-service',   type: 'timeout', message: 'Inventory reservation timed out after 3 retries.', connections: 50, errorRate: 12.1 },
    { timestamp: iso(390), service: 'payment-service',   type: 'error',   message: 'Error rate >5% — SLO breach imminent.', connections: 50, errorRate: 18.7 },
    { timestamp: iso(405), service: 'api-gateway',       type: 'error',   message: '5xx rate at 18.7% (SLO threshold 1%).', connections: 50, errorRate: 18.7 },
    { timestamp: iso(421), service: 'cart-service',      type: 'error',   message: 'Checkout failed: PaymentServiceUnavailable.', connections: 50, errorRate: 18.7 },
  ]

  if (!patch) return baseline

  // With patch RC-A1B2-01 (batch timeout) — incident prevented
  if (patch.id === 'RC-A1B2-01') {
    return [
      { timestamp: iso(0),   service: 'inventory-service', type: 'deploy',   message: 'Snapshot restored at T-5min.  State: 50 idle DB connections.', connections: 50, errorRate: 0.1 },
      { timestamp: iso(63),  service: 'inventory-service', type: 'deploy',   message: 'v2.14.1 + RC-A1B2-01 deployed — batch-level lock timeout activated.', connections: 50, errorRate: 0.1 },
      { timestamp: iso(270), service: 'inventory-service', type: 'info',     message: 'Batch lock acquired. lock_wait=89ms (batch budget 500ms, 248 items).', connections: 46, errorRate: 0.1 },
      { timestamp: iso(355), service: 'inventory-service', type: 'info',     message: 'Batch lock completed within 500ms budget. No timeout.', connections: 42, errorRate: 0.1 },
      { timestamp: iso(380), service: 'inventory-service', type: 'recovery', message: 'Connection pool stable: 38/50 connections active.', connections: 38, errorRate: 0.1 },
      { timestamp: iso(410), service: 'payment-service',   type: 'info',     message: 'Inventory reservation succeeded normally.', connections: 35, errorRate: 0.1 },
      { timestamp: iso(440), service: 'api-gateway',       type: 'info',     message: '5xx rate nominal at 0.1%.', connections: 30, errorRate: 0.1 },
      { timestamp: iso(470), service: 'cart-service',      type: 'recovery', message: 'Checkout completing normally. No failures.', connections: 28, errorRate: 0.1 },
    ]
  }

  // With patch RC-A1B2-02 (2000ms timeout) — partial improvement
  if (patch.id === 'RC-A1B2-02') {
    return [
      { timestamp: iso(0),   service: 'inventory-service', type: 'deploy',   message: 'Snapshot restored.  State: 50 idle DB connections.', connections: 50, errorRate: 0.1 },
      { timestamp: iso(63),  service: 'inventory-service', type: 'deploy',   message: 'v2.14.1 + RC-A1B2-02 deployed — per-item timeout increased to 2000ms.', connections: 50, errorRate: 0.1 },
      { timestamp: iso(270), service: 'inventory-service', type: 'info',     message: 'Lock wait 1.2s per item — slow but not timing out.', connections: 48, errorRate: 0.3 },
      { timestamp: iso(355), service: 'inventory-service', type: 'timeout',  message: 'Some SKUs exceeded 2000ms. Pool pressure rising.', connections: 46, errorRate: 1.8 },
      { timestamp: iso(390), service: 'inventory-service', type: 'error',    message: 'Pool at 42/50. Degraded but not exhausted.', connections: 42, errorRate: 2.3 },
      { timestamp: iso(430), service: 'payment-service',   type: 'info',     message: 'Latency elevated (3.2s) but requests completing.', connections: 40, errorRate: 2.3 },
      { timestamp: iso(480), service: 'api-gateway',       type: 'info',     message: 'Error rate 2.3% — above SLO but no cascade.', connections: 38, errorRate: 2.3 },
    ]
  }

  // With patch RC-A1B2-03 (revert to optimistic) — fails
  return [
    { timestamp: iso(0),   service: 'inventory-service', type: 'deploy',   message: 'Snapshot restored.  State: 50 idle DB connections.', connections: 50, errorRate: 0.1 },
    { timestamp: iso(63),  service: 'inventory-service', type: 'deploy',   message: 'RC-A1B2-03 applied — reverted to optimistic locking.', connections: 50, errorRate: 0.1 },
    { timestamp: iso(270), service: 'inventory-service', type: 'error',    message: 'Optimistic lock conflict: version mismatch on SKU-10042.', connections: 48, errorRate: 4.1 },
    { timestamp: iso(300), service: 'inventory-service', type: 'error',    message: 'High conflict rate under flash-sale load — 68% retry rate.', connections: 50, errorRate: 11.2 },
    { timestamp: iso(355), service: 'inventory-service', type: 'error',    message: 'Retry storm exhausting DB connections via conflict churn.', connections: 50, errorRate: 18.7 },
    { timestamp: iso(380), service: 'payment-service',   type: 'error',    message: 'Inventory calls failing. Same failure mode as baseline.', connections: 50, errorRate: 18.7 },
  ]
}

/** The demo incident's replay for a patch (or null = baseline), as plain data. */
export function demoScenario(patchId: string | null): SimScenario {
  const patch  = patchId ? DEMO_PATCHES.find(p => p.id === patchId) ?? null : null
  const events = buildEvents(patchId)
  const passed = patch ? patch.status === 'SANDBOX_PASS' : false
  const errorRateBefore = 18.7
  const errorRateAfter  = patch ? patch.errorRateAfter : 18.7

  let explanation: string
  if (!patch) {
    explanation =
      'Baseline replay confirms the original failure. The DB connection pool exhausts at T+6min, ' +
      'causing a cascade into payment-service. Error rate reaches 18.7%.'
  } else if (patch.id === 'RC-A1B2-01') {
    explanation =
      'Applying a batch-level 500ms timeout budget prevents the connection pool from exhausting. ' +
      'The lock acquisition completes within budget across all 248 SKUs, keeping connections free. ' +
      'Error rate stays at 0.1% — the incident does not occur.'
  } else if (patch.id === 'RC-A1B2-02') {
    explanation =
      'Increasing the per-item timeout to 2000ms reduces (but does not eliminate) pool pressure. ' +
      'The system degrades to 2.3% error rate — above SLO but no cascade. Not a complete fix.'
  } else {
    explanation =
      'Reverting to optimistic locking causes high conflict rates under flash-sale load. ' +
      'Retry storms produce a different path to the same connection exhaustion. The patch fails.'
  }

  return { events, passed, errorRateBefore, errorRateAfter, explanation }
}

/**
 * Replay a scenario, streaming events via onEvent at the configured speed.
 * Returns the final SimulationResult when complete.
 */
export async function runSimulation(
  config: SimulationConfig,
  scenario: SimScenario,
  onEvent: (event: SimulationEvent, index: number, total: number) => void,
): Promise<SimulationResult> {
  const { events } = scenario
  const delay = SPEED_MS[config.speed]

  for (let i = 0; i < events.length; i++) {
    if (delay > 0) await tick(delay)
    onEvent(events[i], i, events.length)
  }

  return {
    passed:          scenario.passed,
    eventsReplayed:  events.length,
    errorRateBefore: scenario.errorRateBefore,
    errorRateAfter:  scenario.errorRateAfter,
    explanation:     scenario.explanation,
    events,
  }
}

function tick(ms: number) {
  return new Promise<void>(resolve => setTimeout(resolve, ms))
}
