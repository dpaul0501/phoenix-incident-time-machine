# PHOENIX: Incident Time Machine — Steering Document

## Project Identity

PHOENIX is an AI-powered production incident reconstruction system. It ingests fragmented evidence — logs, traces, code diffs, deployment records, dependency graphs — and reconstructs causal chains, replays incident timelines, simulates fixes in a sandbox, and verifies behavioral contracts before recommending remediation.

## Architecture Principles

1. **Causal over correlational**: The system must distinguish causation from coincidence. Prefer Granger causality, structural causal models, and temporal ordering over raw correlation.
2. **Sandboxed-first**: No suggested fix is ever applied to production data. All simulation runs in an isolated, reproducible environment.
3. **Contract-verified**: Every repair candidate must pass behavioral contracts (pre/post conditions, invariants) before being surfaced to the engineer.
4. **Explainability over accuracy**: A 90% accurate explanation the engineer can reason about beats a 99% accurate black box.
5. **Temporal integrity**: The timeline is sacred. Event ordering must be respected; clock skew must be corrected before causal analysis.

## Tech Stack

- **Backend**: Python 3.11+, FastAPI, Celery, Redis
- **AI/ML**: LangChain, OpenAI GPT-4o, scikit-learn, networkx (causal graphs)
- **Frontend**: Next.js 14, TypeScript, Tailwind CSS, D3.js (timeline viz)
- **Sandbox**: Docker SDK for Python, isolated network namespaces
- **Storage**: PostgreSQL (incident records), ClickHouse (time-series events), Redis (task queue)
- **Testing**: pytest, Hypothesis (property-based), testcontainers

## Module Responsibilities

### `core/causal/` — Causal Investigation Engine
Builds directed acyclic graphs (DAGs) from event streams. Applies PC algorithm and do-calculus to identify root causes. Outputs ranked causal chains with confidence scores.

### `core/replay/` — Historical Replay Engine  
Reconstructs the exact system state at any point in time. Replays event sequences with configurable speed. Supports branching (counterfactual: "what if deploy X hadn't happened?").

### `core/repair/` — Automated Repair Engine
Generates patch candidates using LLM + AST analysis. Ranks patches by predicted impact. Applies patches to sandboxed replicas for validation.

### `core/timeline/` — Timeline Correlator
Normalizes timestamps across sources, corrects clock skew, merges event streams into a unified causal timeline.

### `agents/` — Specialist AI Agents
- **InvestigatorAgent**: Queries logs/traces, forms hypotheses, asks clarifying questions
- **RepairerAgent**: Generates and validates code fixes
- **SimulatorAgent**: Runs counterfactual simulations
- **VerifierAgent**: Checks behavioral contracts

### `contracts/` — Behavioral Contracts
Pydantic-based pre/post condition specifications. Every service endpoint and repair candidate is verified against registered contracts.

### `sandbox/` — Isolated Simulation Environment
Docker-based isolation. Deterministic replay. Network partitioning. Fault injection.

## Code Style

- All Python: type-annotated, docstrings on public functions, no `any` types
- All TypeScript: strict mode, no implicit any
- Tests: every core module has unit + property-based tests
- Errors: explicit error types, never swallow exceptions silently
- Logging: structured JSON logs, always include `incident_id`, `trace_id`, `timestamp`

## Naming Conventions

- Incidents: `INC-{YYYY}{MM}{DD}-{sequence}` e.g. `INC-20241031-0042`
- Causal nodes: `{service}#{event_type}#{timestamp_ms}`
- Repair candidates: `RC-{incident_id}-{rank}` e.g. `RC-INC-20241031-0042-01`
- Contracts: `{service}.{method}.{pre|post|invariant}`

## What Kiro Should NOT Do

- Do not add unrequested features or refactor working code
- Do not remove structured logging even if it looks verbose
- Do not simplify causal algorithms to "just correlation" — the distinction is fundamental
- Do not expose sandbox internals through the public API
