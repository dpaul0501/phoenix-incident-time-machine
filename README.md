# 🔥 PHOENIX: Incident Time Machine

> **AI-powered incident reconstruction.** Connect fragmented evidence from logs, traces, code changes, and deployments. Build a causal chain. Replay what happened. Simulate a fix. Verify it works. Ship the fix.

[![Kiroween 2026](https://img.shields.io/badge/Kiroween-2026-orange)](https://kiroween.devpost.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11+-blue)](https://python.org)
[![Next.js 14](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org)

---

## The Problem

Production incidents are time-boxed disasters. Evidence is fragmented across a dozen systems — Datadog, Jaeger, GitHub, PagerDuty, Slack threads. The root cause is hidden inside a causal chain spanning five services, two deploys, and three clock-skewed log streams. By the time you've correlated everything, 45 minutes are gone.

Then someone fixes it, pushes to production, and it comes back — because they fixed a symptom, not the cause.

**PHOENIX solves this.** It reconstructs what happened, identifies the root cause, simulates the fix in an isolated sandbox, verifies behavioral contracts, and gives you a production-ready patch with evidence.

---

## How It Works

```
Evidence Sources                PHOENIX Core                    Output
──────────────────              ───────────────────────         ──────────────────
Application logs    ──┐
Distributed traces  ──┤
Deployment records  ──┤──→  Timeline Correlator  ──→  Clock-corrected timeline
Prometheus metrics  ──┤          │
Code diffs (Git)    ──┤          ▼
Dependency graph    ──┘    Causal Engine (PC algo + LLM)  ──→  Ranked root causes
                                 │
                                 ▼
                          Historical Replay  ──→  Counterfactual simulations
                                 │
                                 ▼
                          Sandbox Simulation  ──→  "Does removing this deploy
                                 │                  prevent the incident?"
                                 ▼
                          Automated Repair  ──→  Patch candidates (#1, #2, #3)
                                 │
                                 ▼
                          Contract Verifier  ──→  "Does the patch satisfy
                                 │                  all behavioral contracts?"
                                 ▼
                    IncidentResolutionPlan  ──→  Engineer approves, deploys
```

---

## Architecture

```
phoenix/
├── core/
│   ├── causal/         Causal discovery engine (PC algorithm + LLM scoring)
│   │   ├── engine.py     Three-phase: cluster → skeleton → score → root cause
│   │   ├── clock_skew.py NTP + Lamport + statistical skew correction
│   │   └── models.py     UnifiedEvent, CausalEdge, IncidentGraph, RootCause
│   ├── replay/         Historical replay engine
│   │   └── engine.py     Async generator, variable speed, pause/step/branch
│   └── repair/         Automated repair engine
│       └── engine.py     LLM patch generation + AST safety checks + sandbox validation
├── contracts/          Behavioral contract verification
│   └── verifier.py     Pre/postconditions, invariants, Hypothesis integration
├── agents/             AI specialist agents (PhoenixOrchestrator coordinates all)
├── api/                FastAPI REST API
│   ├── main.py           Application entry point
│   └── routes/           incidents, events, graph, sandbox, repair, timeline
├── cli/                Click CLI
│   └── main.py           phoenix investigate | replay | patches | report
├── ui/                 Next.js frontend
│   ├── components/       CausalGraph.tsx, TimelineViewer.tsx
│   └── app/              Pages: incidents, workspace, simulation, repair, postmortem
├── data/fixtures/      Demo incident data (Halloween payment cascade)
└── tests/
    ├── unit/             Unit tests: causal engine, clock skew
    └── property/         Property-based tests: Hypothesis strategies
```

---

## Quick Start

### 1. Install Python dependencies

```bash
cd phoenix
pip install -e ".[dev]"
```

### 2. Start the API

```bash
uvicorn phoenix.api.main:app --reload
```

API docs available at http://localhost:8000/docs

### 3. Load the demo incident

```bash
phoenix load-fixtures phoenix/data/fixtures/demo_incident.json
```

The demo is a real-world incident shape: a Halloween traffic spike triggered a cascade failure caused by a per-item vs. per-batch lock timeout bug deployed 6 minutes before impact.

### 4. Investigate it

```bash
phoenix investigate INC-20241031-0042
```

### 5. Start the UI

```bash
cd phoenix/ui
npm install
npm run dev
```

Open http://localhost:3000

### 6. Run the tests

```bash
# Unit tests
pytest phoenix/tests/unit/ -v

# Property-based tests (Hypothesis)
pytest phoenix/tests/property/ -v

# Full suite with coverage
pytest --cov=phoenix --cov-report=term-missing
```

---

## Demo Incident: Halloween Payment Cascade

**Incident ID**: `INC-20241031-0042`  
**Impact**: 127,000 failed checkout attempts, 51-minute MTTR  
**Root Cause**: `inventory-service` v2.14.1 applies 500ms lock timeout *per-item* instead of *per-batch*

**What PHOENIX reconstructs**:
1. Deploy at 23:41 UTC — `inventory-service` v2.14.1 ships new bulk lock logic
2. At 23:46 UTC — lock timeouts start (503ms per item × 248 items in a Black Friday batch)
3. At 23:47 UTC — DB connection pool exhausts (50/50 connections held by lock wait threads)
4. At 23:47 UTC — `payment-service` starts seeing upstream timeouts, error rate spikes to 12.3%
5. At 23:48 UTC — `api-gateway` 5xx rate reaches 18.7%, PagerDuty fires

**Root cause confidence**: 94% (after counterfactual simulation confirms: removing the v2.14.1 deploy prevents all downstream failures)

**Recommended fix**: Change `acquire_lock(item, timeout=500ms)` to `acquire_lock(batch, timeout=500ms)`

---

## Kiro Usage

### Spec-Driven Development
Three full specs guided implementation: `phoenix-core.md`, `phoenix-sandbox.md`, `phoenix-ui.md`. Each has user stories with acceptance criteria, data models, API contracts, and non-functional requirements. The specs served as executable requirements — Kiro implemented from them directly, reducing back-and-forth.

### Steering Documents
Three steering documents give Kiro persistent domain knowledge:
- `domain.md` — causal vs. correlational reasoning, clock skew, evidence trust levels, blast radius
- `project.md` — architecture principles, tech stack, module responsibilities, naming conventions, what NOT to do
- `agents.md` — agent communication protocol, tool inventories, coordination pattern

This meant Kiro never needed re-explaining why statistical correlation isn't causation, or why sandbox containers must have no outbound internet access.

### Custom Agents
`PhoenixOrchestrator` agent (`agents/phoenix-orchestrator.md`) orchestrates all four specialist agents in a dependency-aware flow: Investigator and Simulator run in parallel first, Repairer only dispatches if a code defect is confirmed, Verifier runs in parallel with the sandbox validation.

### Hooks
Three workflow hooks automate validation at key transitions:
- `on-incident-ingest.md` — schema validation + clock skew detection + graph build suggestion
- `on-patch-generated.md` — automatic contract check + property test run on every new patch
- `on-simulation-complete.md` — confidence score update + outcome summary generation

### Property-Based Testing
Hypothesis tests in `tests/property/` check six invariants across all valid event streams: temporal clustering covers all events, no edges point backward in time, confidence scores are always in [0,1], root causes reference existing events, graph building is idempotent, and root cause count is bounded at 5.

---

## Category

**Frankenstein** — stitches together causal discovery (PC algorithm), LLM reasoning, historical event replay, Docker sandboxing, behavioral contracts, and property-based testing into one coherent incident investigation system. Each component is a mature technique from a different domain; combined they produce something none of them could do alone.

---

## License

MIT — see [LICENSE](LICENSE)
