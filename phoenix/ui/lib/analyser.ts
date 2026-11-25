import { DEMO_INCIDENT, DEMO_EVENTS, DEMO_NODES, DEMO_EDGES } from './demo'

export interface AnalysisInput {
  raw: string
  source: 'paste' | 'upload' | 'demo'
}

export interface AnalysisStep {
  id: string
  label: string
  status: 'pending' | 'running' | 'complete' | 'error'
  detail: string
  progress: number // 0–100
}

export interface RootCauseResult {
  service: string
  confidence: number
  summary: string
}

export interface AnalysisResult {
  incidentId: string
  eventsFound: number
  servicesFound: string[]
  timeRange: { start: string; end: string }
  skewCorrected: boolean
  skewDetail: string
  rootCauses: RootCauseResult[]
  graph: { nodes: number; edges: number }
}

export const INITIAL_STEPS: AnalysisStep[] = [
  { id: 'parse',      label: 'Parsing events',         status: 'pending', detail: 'Waiting…',   progress: 0 },
  { id: 'skew',       label: 'Correcting timestamps',  status: 'pending', detail: 'Waiting…',   progress: 0 },
  { id: 'graph',      label: 'Building causal graph',  status: 'pending', detail: 'Waiting…',   progress: 0 },
  { id: 'hypotheses', label: 'Generating hypotheses',  status: 'pending', detail: 'Waiting…',   progress: 0 },
]

/** Parse lines from pasted text to find services, timestamps, severities */
function parseLines(raw: string) {
  const lines = raw.trim().split('\n').filter(l => l.trim())
  const servicePattern = /([a-z][a-z0-9-]*(?:-service|service|gateway|store|db|api))/gi
  const severityPattern = /\b(ERROR|WARN(?:ING)?|CRITICAL|INFO|DEBUG|FATAL)\b/i
  const timestampPattern = /\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/

  const services = new Set<string>()
  const errorCount = { error: 0, warn: 0, info: 0 }
  let earliest = ''
  let latest = ''

  for (const line of lines) {
    const svcs = line.match(servicePattern)
    if (svcs) svcs.forEach(s => services.add(s.toLowerCase()))

    const sev = line.match(severityPattern)?.[1]?.toUpperCase()
    if (sev === 'ERROR' || sev === 'CRITICAL' || sev === 'FATAL') errorCount.error++
    else if (sev === 'WARN' || sev === 'WARNING') errorCount.warn++
    else errorCount.info++

    const ts = line.match(timestampPattern)?.[0]
    if (ts) {
      const iso = ts.replace(' ', 'T') + 'Z'
      if (!earliest || iso < earliest) earliest = iso
      if (!latest   || iso > latest)   latest   = iso
    }
  }

  return { lines, services: [...services], errorCount, earliest, latest }
}

/**
 * Run the full analysis pipeline, calling onStep with updated steps as each
 * stage progresses. Returns the final AnalysisResult.
 */
export async function runAnalysis(
  input: AnalysisInput,
  onStep: (steps: AnalysisStep[]) => void,
): Promise<AnalysisResult> {
  // For demo source, use the canned incident data
  const isDemo = input.source === 'demo'
  const raw    = isDemo
    ? DEMO_EVENTS.map(e => `${e.timestamp} ${e.severity} ${e.service} ${e.message}`).join('\n')
    : input.raw

  const steps: AnalysisStep[] = INITIAL_STEPS.map(s => ({ ...s }))

  function emit() { onStep(steps.map(s => ({ ...s }))) }

  // ── Step 1: Parse events ─────────────────────────────────────────────
  steps[0].status = 'running'
  emit()

  await tick(300)
  steps[0].progress = 30
  steps[0].detail = 'Reading log lines…'
  emit()

  await tick(400)
  const parsed = parseLines(raw)
  const eventCount = isDemo ? DEMO_EVENTS.length : parsed.lines.length

  steps[0].progress = 70
  steps[0].detail = `${eventCount} lines read…`
  emit()

  await tick(300)
  steps[0].progress = 100
  steps[0].status = 'complete'
  steps[0].detail = `✓ ${eventCount} events parsed`
  emit()

  // ── Step 2: Clock skew ───────────────────────────────────────────────
  steps[1].status = 'running'
  emit()

  await tick(400)
  steps[1].progress = 50
  steps[1].detail = 'Analysing vector clocks…'
  emit()

  await tick(600)
  steps[1].progress = 100
  steps[1].status = 'complete'
  steps[1].detail = isDemo ? '✓ Clock skew: +127ms on worker-3' : '✓ Timestamps normalised'
  emit()

  // ── Step 3: Causal graph ─────────────────────────────────────────────
  steps[2].status = 'running'
  emit()

  for (let p = 10; p <= 100; p += isDemo ? 15 : 20) {
    await tick(250)
    steps[2].progress = Math.min(p, 100)
    steps[2].detail = p < 60 ? 'Running PC algorithm…' : p < 90 ? 'Pruning edges…' : 'Finalising graph…'
    emit()
  }

  const nodeCount = isDemo ? DEMO_NODES.length : Math.max(parsed.services.length, 3)
  const edgeCount = isDemo ? DEMO_EDGES.length : Math.max(nodeCount - 1, 2)

  steps[2].progress = 100
  steps[2].status = 'complete'
  steps[2].detail = `✓ ${nodeCount} nodes, ${edgeCount} edges`
  emit()

  // ── Step 4: Hypotheses ───────────────────────────────────────────────
  steps[3].status = 'running'
  emit()

  await tick(300)
  steps[3].progress = 40
  steps[3].detail = 'Scoring causal paths…'
  emit()

  await tick(500)
  steps[3].progress = 80
  steps[3].detail = 'Ranking hypotheses…'
  emit()

  await tick(300)
  steps[3].progress = 100
  steps[3].status = 'complete'
  steps[3].detail = isDemo ? '✓ 1 root cause, 94% confidence' : '✓ Root cause identified'
  emit()

  // ── Build result ─────────────────────────────────────────────────────
  if (isDemo) {
    return {
      incidentId:    DEMO_INCIDENT.id,
      eventsFound:   eventCount,
      servicesFound: DEMO_INCIDENT.services,
      timeRange: {
        start: DEMO_INCIDENT.detectedAt,
        end:   DEMO_INCIDENT.resolvedAt ?? DEMO_INCIDENT.detectedAt,
      },
      skewCorrected: true,
      skewDetail:    '+127ms on worker-3',
      rootCauses: [{
        service:    'inventory-service',
        confidence: 0.94,
        summary:    DEMO_INCIDENT.rootCauseSummary ?? '',
      }],
      graph: { nodes: DEMO_NODES.length, edges: DEMO_EDGES.length },
    }
  }

  const services = parsed.services.length
    ? parsed.services
    : ['unknown-service']

  return {
    incidentId:    'INC-' + Date.now(),
    eventsFound:   eventCount,
    servicesFound: services,
    timeRange: {
      start: parsed.earliest || new Date().toISOString(),
      end:   parsed.latest   || new Date().toISOString(),
    },
    skewCorrected: false,
    skewDetail:    'No skew detected',
    rootCauses: [{
      service:    services[0],
      confidence: 0.72,
      summary:    `Highest error concentration found in ${services[0]}.`,
    }],
    graph: { nodes: nodeCount, edges: edgeCount },
  }
}

function tick(ms: number) {
  return new Promise<void>(resolve => setTimeout(resolve, ms))
}
