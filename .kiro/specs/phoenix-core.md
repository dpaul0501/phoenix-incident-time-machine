# Spec: PHOENIX Core — Causal Investigation Engine

## Overview

The causal investigation engine takes a stream of heterogeneous events (logs, metrics, traces, deployments) and outputs a directed acyclic graph (DAG) representing causal relationships, with root cause nodes ranked by confidence.

## User Stories

### US-001: Ingest Multi-Source Events
As an incident responder, I want to upload or connect event sources (log files, Prometheus exports, Jaeger traces, GitHub commits) so the system has raw material to work with.

**Acceptance Criteria**:
- System accepts JSON, CSV, and native API formats from each source type
- Each event is normalized to `UnifiedEvent` schema with corrected timestamps
- Ingestion reports show event counts per source, time range covered, and any parsing errors
- Clock skew detection triggers a warning when events from the same causal chain differ by >100ms

### US-002: Build Causal Graph
As an incident responder, I want to see a causal graph of the incident so I can understand what triggered what.

**Acceptance Criteria**:
- Graph shows nodes (events) and directed edges (causal relationships)
- Each edge has a confidence score (0.0–1.0) and the evidence that supports it
- Root cause nodes are visually distinguished (highlighted, ranked list in sidebar)
- Graph is interactive: clicking a node shows raw evidence; clicking an edge shows causal reasoning
- Graph can be exported as JSON for external tools

### US-003: Temporal Ordering and Clock Skew Correction
As a backend service, I need to reconcile timestamps from services with known or unknown clock drift so causal ordering is reliable.

**Acceptance Criteria**:
- NTP offset correction applied when host NTP records are available
- Lamport clock ordering used for causally-linked request chains (via trace IDs)
- When neither is available, probabilistic ordering with uncertainty bounds is computed
- All corrections are logged and reversible; original timestamps are preserved

### US-004: Counterfactual Hypothesis Testing
As an incident responder, I want to test "what if deploy X had not happened?" so I can confirm whether a specific change caused the incident.

**Acceptance Criteria**:
- User can mark any event in the causal graph as a hypothetical intervention
- System replays all downstream effects with that event removed
- Output shows which downstream failures would or would not have occurred
- Confidence score is updated based on simulation result

### US-005: Root Cause Report
As an incident commander, I want a plain-English summary of the root cause so I can communicate it to stakeholders without reading the full graph.

**Acceptance Criteria**:
- Report generated in <30 seconds after graph is complete
- Includes: root cause description, confidence, timeline of events, blast radius, contributing factors
- Report is editable by engineer before sharing
- Report links back to supporting evidence for every claim

## Data Models

### UnifiedEvent
```python
class UnifiedEvent(BaseModel):
    event_id: str                    # UUID
    source_type: EventSourceType     # LOG | METRIC | TRACE | DEPLOY | CODE_CHANGE
    service: str                     # service name
    timestamp_original: datetime     # as received
    timestamp_corrected: datetime    # after clock skew correction
    skew_correction_ms: float        # applied correction
    payload: dict                    # source-specific data
    trace_id: Optional[str]          # links to distributed trace
    incident_id: Optional[str]       # associated incident if known
    severity: Optional[Severity]     # INFO | WARN | ERROR | CRITICAL
```

### CausalEdge
```python
class CausalEdge(BaseModel):
    source_event_id: str
    target_event_id: str
    confidence: float                # 0.0–1.0
    causal_mechanism: str            # human-readable explanation
    evidence: list[str]              # event_ids supporting this edge
    algorithm: CausalAlgorithm      # PC | GRANGER | MANUAL | LLM_INFERRED
```

### IncidentGraph
```python
class IncidentGraph(BaseModel):
    incident_id: str
    nodes: list[UnifiedEvent]
    edges: list[CausalEdge]
    root_causes: list[RootCause]     # ranked by confidence
    created_at: datetime
    algorithm_version: str
```

## Algorithms

### Phase 1: Temporal Clustering
Group events within a 60-second sliding window. Events in the same window are candidates for causal analysis. Window size is configurable per incident.

### Phase 2: Structural Causal Discovery
Apply the PC algorithm (Peter-Clark) to identify conditional independence relationships. This produces a skeleton graph. Direct edges using temporal ordering.

### Phase 3: LLM-Augmented Edge Scoring
For each edge in the skeleton, ask the LLM to score the causal plausibility given the event payloads and service dependency context. LLM scores are combined with statistical scores using a weighted average (configurable, default: 40% LLM, 60% statistical).

### Phase 4: Root Cause Identification
Apply do-calculus to identify nodes whose removal (counterfactual intervention) would have broken the longest causal chain. Rank by: (chain_length × confidence × blast_radius_size).

## API Endpoints

```
POST /api/v1/incidents/{incident_id}/events          # Ingest events
GET  /api/v1/incidents/{incident_id}/graph           # Get causal graph
POST /api/v1/incidents/{incident_id}/hypotheses      # Submit counterfactual
GET  /api/v1/incidents/{incident_id}/report          # Get root cause report
GET  /api/v1/incidents/{incident_id}/timeline        # Get unified timeline
```

## Non-Functional Requirements

- Causal graph for 10,000 events must complete in <60 seconds
- API p99 latency <500ms for all GET endpoints
- System must handle events arriving out of order (up to 5 minutes late)
- All incident data encrypted at rest (AES-256) and in transit (TLS 1.3)
