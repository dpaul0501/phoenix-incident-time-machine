/**
 * Analyse the user's own logs with their own Claude or OpenAI key, in the browser.
 * The model returns a structured incident reconstruction; toBundle() validates it
 * and turns it into the IncidentBundle the workspace pages render.
 */
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { CUSTOM_ROUTE_ID, type IncidentBundle, type SimScenario } from './bundle'
import { PROVIDER_LABEL, type Provider } from './keys'
import type { GraphEdge, GraphNode, PatchCandidate, TimelineEvent } from './demo'

/** Larger inputs are rejected rather than silently truncated. */
export const MAX_LOG_CHARS = 400_000

// ── Output schema ────────────────────────────────────────────────────────────

const Severity   = z.enum(['INFO', 'WARN', 'ERROR', 'CRITICAL'])
const SourceType = z.enum(['LOG', 'METRIC', 'TRACE', 'DEPLOY', 'ALERT', 'CODE_CHANGE'])

const ReplayEvent = z.object({
  offsetSeconds: z.number().describe('Seconds since the start of the replay'),
  service: z.string(),
  type: z.enum(['request', 'error', 'timeout', 'recovery', 'deploy', 'info']),
  message: z.string(),
  errorRate: z.number().describe('Error rate in percent at this point'),
  resourceUsage: z.number().nullable().describe('Usage of the saturating resource, or null if none was named'),
})

const Replay = z.object({
  events: z.array(ReplayEvent).describe('4 to 10 events'),
  errorRateAfter: z.number().describe('Error rate in percent at the end of this replay'),
  incidentPrevented: z.boolean(),
  explanation: z.string().describe('Two or three sentences on what happens and why'),
})

export const AnalysisSchema = z.object({
  title: z.string().describe('Short incident title, e.g. "Payment cascade after inventory deploy"'),
  severity: Severity,
  status: z.enum(['INVESTIGATING', 'IDENTIFIED', 'MITIGATED', 'RESOLVED']),
  durationMinutes: z.number().nullable().describe('Incident duration if the evidence shows it, else null'),
  skew: z.object({
    corrected: z.boolean(),
    detail: z.string().describe('What clock skew was found and how events were reordered, or "No skew detected"'),
  }),
  events: z.array(z.object({
    id: z.string().describe('Short unique id such as e1, e2'),
    service: z.string(),
    sourceType: SourceType,
    timestamp: z.string().describe('ISO 8601 UTC, e.g. 2024-10-31T23:41:03Z'),
    severity: Severity,
    message: z.string().describe('Close to the original log wording'),
  })).describe('Incident-relevant events in time order, at most 40'),
  graphNodes: z.array(z.object({
    eventId: z.string().describe('id of the event this node represents'),
    isRootCause: z.boolean(),
    confidence: z.number().describe('0 to 1: confidence this event is part of the causal chain'),
    impactScore: z.number().describe('0 to 1: how much downstream damage it caused'),
    affectedServices: z.array(z.string()),
    affectedUsers: z.number().nullable().describe('Only if the evidence states it, else null'),
    causalChain: z.string().describe('One sentence: what this caused'),
    whatItMeans: z.string().describe('One sentence in plain English'),
  })).describe('The causal chain, at most 12 nodes'),
  graphEdges: z.array(z.object({
    sourceEventId: z.string(),
    targetEventId: z.string(),
    confidence: z.number().describe('0 to 1'),
    mechanism: z.string().describe('Why the source caused the target'),
  })),
  rootCauses: z.array(z.object({
    service: z.string(),
    confidence: z.number().describe('0 to 1'),
    summary: z.string(),
  })).describe('Ranked, most likely first, at most 3; later entries may be contributing factors'),
  rootCauseLabel: z.string().describe('The root cause in a few words, e.g. "inventory-service v2.14.1"'),
  patches: z.array(z.object({
    description: z.string(),
    service: z.string(),
    file: z.string().describe('Best-guess path of the file to change'),
    confidence: z.number().describe('0 to 1: likelihood this prevents recurrence'),
    diff: z.string().describe('Minimal unified diff'),
    replay: Replay,
  })).describe('1 to 3 candidate fixes, best first'),
  replay: z.object({
    resourceLabel: z.string().nullable().describe('Saturating resource, e.g. "DB connections", or null'),
    resourceCapacity: z.number().nullable(),
    errorRateBefore: z.number().describe('Error rate in percent before the incident'),
    baseline: Replay,
  }),
  report: z.object({
    summary: z.string().describe('Two or three sentences for a postmortem'),
    timeline: z.array(z.object({ time: z.string().describe('HH:MM:SS UTC'), text: z.string() })),
    impact: z.array(z.object({ label: z.string(), value: z.string() })).describe('Exactly 3 items; use "unknown" when the evidence lacks a figure'),
    prevention: z.array(z.string()).describe('2 to 4 concrete prevention steps'),
  }),
})

export type Analysis = z.infer<typeof AnalysisSchema>

const SYSTEM = `You are Phoenix, an incident investigator. You receive raw operational evidence (logs, traces, deploy records, metric exports) from a production incident. Reconstruct what happened and return the structured result.

Ground rules:
- Use only what the evidence shows. Every event must correspond to one or more input lines; keep messages close to the original wording. Do not invent services, versions or numbers. When the evidence lacks a figure, use null where the schema allows it, or "unknown" in report text.
- A causal edge means the source event directly contributed to the target. A cause never comes after its effect. Prefer mechanistic links (shared request, service dependency, resource exhaustion) over coincidence in time, and give purely temporal links lower confidence.
- If timestamps across services look skewed (an effect logged before its cause, for example), say so in skew.detail and order events by your best estimate of real time.
- You have not seen the source code. Write each patch as a minimal, plausible unified diff against the file the evidence points to, and say in its description what a reviewer would need to check.
- Replays are your projection of how the incident unfolds from shortly before it started: once without a fix (baseline), and once per patch. If one resource saturates (connection pool, memory, threads, queue depth), name it with its capacity and report its usage per event; otherwise use null.
- If the input does not look like operational evidence from an incident, still return the structure, with a title that says so and empty events.`

function userMessage(logs: string) {
  return `Here is the evidence from the incident:\n\n<evidence>\n${logs}\n</evidence>`
}

// ── Provider calls ───────────────────────────────────────────────────────────

export class AnalysisError extends Error {}

/** Models that accept the server-side refusal fallback chain with `fallbacks: "default"`. */
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-fable-5-1'])

async function callClaude(apiKey: string, model: string, logs: string): Promise<Analysis> {
  // The key is the user's own, typed into their own browser; it is sent only to api.anthropic.com.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })
  try {
    const response = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      system: SYSTEM,
      messages: [{ role: 'user', content: userMessage(logs) }],
      output_config: { effort: 'medium', format: betaZodOutputFormat(AnalysisSchema) },
      ...(FALLBACK_MODELS.has(model)
        ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
        : {}),
    })
    if (response.stop_reason === 'refusal') {
      throw new AnalysisError('Claude declined to analyse this input.')
    }
    if (response.stop_reason === 'max_tokens') {
      throw new AnalysisError('The analysis ran out of output space. Try a smaller slice of logs around the incident.')
    }
    if (!response.parsed_output) {
      throw new AnalysisError('Claude returned a result that could not be read. Try again.')
    }
    return response.parsed_output
  } catch (err) {
    if (err instanceof AnalysisError) throw err
    if (err instanceof Anthropic.AuthenticationError) throw new AnalysisError('That Claude API key was rejected. Check it and try again.')
    if (err instanceof Anthropic.PermissionDeniedError) throw new AnalysisError(`This key cannot use ${model}.`)
    if (err instanceof Anthropic.NotFoundError) throw new AnalysisError(`Model "${model}" was not found. Check the model name.`)
    if (err instanceof Anthropic.RateLimitError) throw new AnalysisError('Claude rate limit reached. Wait a minute and try again.')
    if (err instanceof Anthropic.BadRequestError) throw new AnalysisError(`Claude rejected the request: ${err.message}`)
    if (err instanceof Anthropic.APIConnectionError) throw new AnalysisError('Could not reach api.anthropic.com. Check your connection.')
    if (err instanceof Anthropic.APIError) throw new AnalysisError(`Claude API error ${err.status ?? ''}: ${err.message}`)
    throw err
  }
}

async function callOpenAI(apiKey: string, model: string, logs: string): Promise<Analysis> {
  const schema = JSON.stringify(z.toJSONSchema(AnalysisSchema))
  let res: Response
  try {
    res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: `${SYSTEM}\n\nRespond with one JSON object that matches this JSON Schema:\n${schema}` },
          { role: 'user', content: userMessage(logs) },
        ],
      }),
    })
  } catch {
    // OpenAI omits CORS headers on some error responses (e.g. 401), so the browser
    // reports them as network failures and the real status is not readable here.
    throw new AnalysisError('OpenAI did not accept the request. Check that the API key is correct and active, then your connection.')
  }
  const body = await res.json().catch(() => null) as
    { error?: { message?: string }; choices?: { message?: { content?: string } }[] } | null
  if (res.status === 401) throw new AnalysisError('That OpenAI API key was rejected. Check it and try again.')
  if (res.status === 404) throw new AnalysisError(`Model "${model}" was not found for this key.`)
  if (res.status === 429) throw new AnalysisError('OpenAI rate limit or quota reached. Try again later.')
  if (!res.ok) throw new AnalysisError(`OpenAI API error ${res.status}: ${body?.error?.message ?? 'unknown error'}`)

  const text = body?.choices?.[0]?.message?.content
  if (!text) throw new AnalysisError('OpenAI returned an empty response. Try again.')
  let json: unknown
  try { json = JSON.parse(text) } catch { throw new AnalysisError('OpenAI returned malformed JSON. Try again.') }
  const parsed = AnalysisSchema.safeParse(json)
  if (!parsed.success) throw new AnalysisError('OpenAI returned a result in an unexpected shape. Try again or use a stronger model.')
  return parsed.data
}

export async function analyseLogs(provider: Provider, apiKey: string, model: string, logs: string): Promise<IncidentBundle> {
  if (!apiKey) throw new AnalysisError(`Add your ${PROVIDER_LABEL[provider]} API key first.`)
  if (!logs.trim()) throw new AnalysisError('There are no logs to analyse.')
  if (logs.length > MAX_LOG_CHARS) {
    throw new AnalysisError(
      `These logs are ${Math.round(logs.length / 1000)}k characters; the limit is ${MAX_LOG_CHARS / 1000}k. ` +
      'Trim them to the window around the incident.')
  }
  const analysis = provider === 'anthropic'
    ? await callClaude(apiKey, model, logs)
    : await callOpenAI(apiKey, model, logs)
  return toBundle(analysis, `${PROVIDER_LABEL[provider]} · ${model}`)
}

// ── Validation + mapping ─────────────────────────────────────────────────────

const clamp01 = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0))
const ms = (iso: string) => { const t = Date.parse(iso); return Number.isFinite(t) ? t : NaN }

export function toBundle(a: Analysis, producedBy: string): IncidentBundle {
  const events: TimelineEvent[] = a.events
    .filter(e => Number.isFinite(ms(e.timestamp)))
    .map(e => ({ ...e, timestamp: new Date(ms(e.timestamp)).toISOString() }))
    .sort((x, y) => ms(x.timestamp) - ms(y.timestamp))
  if (!events.length) {
    throw new AnalysisError(`No timestamped incident events were found. ${a.title ? `(${a.title})` : ''}`.trim())
  }
  const byId = new Map(events.map(e => [e.id, e]))

  const nodes: GraphNode[] = []
  for (const n of a.graphNodes) {
    const ev = byId.get(n.eventId)
    if (!ev || nodes.some(x => x.id === ev.id)) continue
    nodes.push({
      id: ev.id, service: ev.service, sourceType: ev.sourceType, timestamp: ev.timestamp,
      severity: ev.severity, message: ev.message, isRootCause: n.isRootCause,
      confidence: clamp01(n.confidence), impactScore: clamp01(n.impactScore),
      affectedServices: n.affectedServices, affectedUsers: n.affectedUsers ?? undefined,
      causalChain: n.causalChain, whatItMeans: n.whatItMeans,
    })
  }
  if (nodes.length && !nodes.some(n => n.isRootCause)) {
    nodes.reduce((best, n) => (n.impactScore > best.impactScore ? n : best)).isRootCause = true
  }

  // Keep only edges between graph nodes that point forward in time.
  const nodeIds = new Set(nodes.map(n => n.id))
  const edges: GraphEdge[] = a.graphEdges
    .filter(e => nodeIds.has(e.sourceEventId) && nodeIds.has(e.targetEventId) && e.sourceEventId !== e.targetEventId)
    .filter(e => ms(byId.get(e.targetEventId)!.timestamp) >= ms(byId.get(e.sourceEventId)!.timestamp))
    .map((e, i) => ({
      id: `edge-${i + 1}`, source: e.sourceEventId, target: e.targetEventId,
      confidence: clamp01(e.confidence), mechanism: e.mechanism,
      lagMs: ms(byId.get(e.targetEventId)!.timestamp) - ms(byId.get(e.sourceEventId)!.timestamp),
    }))

  const start = ms(events[0].timestamp)
  const end = ms(events[events.length - 1].timestamp)
  const stamp = new Date(start).toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-')
  const services = [...new Set(events.map(e => e.service))]
  const rootCauses = a.rootCauses.slice(0, 3).map(r => ({ ...r, confidence: clamp01(r.confidence) }))
  const before = a.replay.errorRateBefore

  const replayStart = start - 60_000
  const toScenario = (r: Analysis['replay']['baseline'], isBaseline: boolean): SimScenario => ({
    events: r.events.map(ev => ({
      timestamp: new Date(replayStart + ev.offsetSeconds * 1000).toISOString(),
      service: ev.service, type: ev.type, message: ev.message, errorRate: ev.errorRate,
      connections: ev.resourceUsage ?? undefined,
    })),
    errorRateBefore: isBaseline ? before : a.replay.baseline.errorRateAfter,
    errorRateAfter: r.errorRateAfter,
    passed: !isBaseline && r.incidentPrevented,
    explanation: r.explanation,
  })

  const patches: PatchCandidate[] = a.patches.slice(0, 3).map((p, i) => ({
    id: `PATCH-${i + 1}`, rank: i + 1, service: p.service, file: p.file,
    description: p.description, confidence: clamp01(p.confidence),
    status: 'DRAFT',   // never sandbox-verified: written without the source code
    errorRateBefore: a.replay.baseline.errorRateAfter, errorRateAfter: p.replay.errorRateAfter,
    diff: p.diff,
  }))
  const top = patches[0]

  return {
    source: 'llm',
    producedBy,
    routeId: CUSTOM_ROUTE_ID,
    incident: {
      id: `INC-${stamp}`,
      title: a.title,
      severity: a.severity,
      status: a.status,
      detectedAt: new Date(start).toISOString(),
      resolvedAt: a.status === 'RESOLVED' ? new Date(end).toISOString() : undefined,
      services,
      mttr: a.durationMinutes ?? undefined,
      rootCauseConfidence: rootCauses[0]?.confidence,
      rootCauseSummary: rootCauses[0]?.summary,
    },
    events, nodes, edges, rootCauses, patches,
    skew: a.skew,
    simulation: {
      resourceLabel: a.replay.resourceLabel,
      resourceCapacity: a.replay.resourceCapacity,
      baseline: toScenario(a.replay.baseline, true),
      byPatch: Object.fromEntries(a.patches.slice(0, 3).map((p, i) => [`PATCH-${i + 1}`, toScenario(p.replay, false)])),
    },
    report: {
      summary: a.report.summary,
      rootCauseLabel: a.rootCauseLabel,
      timeline: a.report.timeline,
      impact: a.report.impact.slice(0, 3),
      remediation: top
        ? { title: `${top.id} · proposed, not yet applied`, text: top.description }
        : { title: 'No fix proposed', text: 'The evidence was not enough to propose a fix.' },
      prevention: a.report.prevention,
    },
    agents: [
      { name: 'Investigator', role: 'Hypothesis formation', state: 'done',
        task: `Analysed ${events.length} events across ${services.length} services. Identified ${rootCauses.length} candidate root cause${rootCauses.length === 1 ? '' : 's'}.`,
        tools: [producedBy] },
      { name: 'Simulator', role: 'Projected replay', state: 'done',
        task: `Projected the baseline and ${patches.length} patched replay${patches.length === 1 ? '' : 's'} from the evidence. Not executed in a sandbox.`,
        tools: [producedBy] },
      { name: 'Repairer', role: 'Patch drafting', state: 'done',
        task: top ? `Drafted ${patches.length} patch candidate${patches.length === 1 ? '' : 's'} without source access. ${top.id} ranked first at ${Math.round(top.confidence * 100)}%.` : 'No patch drafted.',
        tools: [producedBy] },
      { name: 'Verifier', role: 'Contract verification', state: 'idle',
        task: 'Not run: needs your source code and a sandbox runner.',
        tools: ['load_contracts', 'run_property_tests'] },
    ],
  }
}
