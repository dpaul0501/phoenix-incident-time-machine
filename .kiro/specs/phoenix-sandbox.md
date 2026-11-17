# Spec: PHOENIX Sandbox — Isolated Simulation Environment

## Overview

The sandbox provides a reproducible, isolated environment for replaying incidents and testing repair candidates. It snapshots production-like state, replays event sequences, and measures outcomes without any risk to production systems.

## User Stories

### US-006: Create Incident Snapshot
As a simulation agent, I want to create a snapshot of system state at T-5 minutes before the incident so I have a valid starting point for replay.

**Acceptance Criteria**:
- Snapshot captures: service configurations, database schemas and seed data, environment variables (secrets redacted), network topology
- Snapshot is immutable once created
- Snapshot creation completes in <2 minutes for systems with <10 services
- Snapshot ID is stable and can be referenced in future simulations

### US-007: Replay Incident Events
As a simulator, I want to replay the exact sequence of events that caused an incident so I can observe the failure in a controlled environment.

**Acceptance Criteria**:
- Events replayed in correct causal order (after clock skew correction)
- Replay speed is configurable: 1x (real-time), 10x, 100x, or instant
- Replay can be paused, stepped (one event at a time), or rewound
- System state is inspectable at any point during replay
- Replay terminates if a stop condition is met (e.g., error rate >5%)

### US-008: Apply and Test Repair Candidate
As a repairer agent, I want to apply a patch to a sandbox replica and replay the incident to verify the patch prevents the failure.

**Acceptance Criteria**:
- Patch applied to correct service in sandbox without affecting other services
- Full incident replay runs after patch application
- Output reports: did the original failure occur? what was the error rate? what was the latency change?
- Multiple patches can be tested in parallel (each gets its own sandbox fork)

### US-009: Counterfactual Branching
As an investigator, I want to fork a simulation at any point to explore "what if" scenarios.

**Acceptance Criteria**:
- Fork is created from any snapshot or mid-replay state
- Fork has an independent event stream that can diverge from the original
- Forks can be compared: show diff of outcomes (errors, latencies, affected services)
- Up to 5 concurrent forks per incident

## Sandbox Architecture

```
┌──────────────────────────────────────────────┐
│              Sandbox Controller               │
│  (Python, Docker SDK, manages lifecycle)      │
└─────────────┬────────────────────────────────┘
              │ creates/manages
    ┌─────────▼──────────┐
    │   Sandbox Network  │  (isolated Docker bridge)
    │  ┌──────────────┐  │
    │  │  Service A   │  │  (container per service)
    │  │  Service B   │  │
    │  │  Service C   │  │
    │  │  Postgres    │  │  (data snapshot restored)
    │  │  Redis       │  │
    │  └──────────────┘  │
    └────────────────────┘
              │ observes via
    ┌─────────▼──────────┐
    │   Event Injector   │  (replays events at correct timing)
    └────────────────────┘
              │
    ┌─────────▼──────────┐
    │   Outcome Recorder │  (captures metrics, errors, state)
    └────────────────────┘
```

## Data Models

### SandboxSnapshot
```python
class SandboxSnapshot(BaseModel):
    snapshot_id: str
    incident_id: str
    captured_at: datetime            # T-5min before incident
    services: list[ServiceSnapshot]
    network_config: NetworkConfig
    is_mutable: bool = False         # always False after creation
```

### SimulationRun
```python
class SimulationRun(BaseModel):
    run_id: str
    snapshot_id: str
    patch_applied: Optional[PatchSpec]
    start_time: datetime
    end_time: Optional[datetime]
    status: SimulationStatus         # PENDING | RUNNING | COMPLETED | FAILED
    outcome: Optional[SimulationOutcome]
    events_replayed: int
    stop_condition_met: Optional[str]
```

### SimulationOutcome
```python
class SimulationOutcome(BaseModel):
    original_failure_reproduced: bool
    error_rate_baseline: float       # % during replay without patch
    error_rate_patched: float        # % during replay with patch
    latency_p99_baseline_ms: float
    latency_p99_patched_ms: float
    new_failures_introduced: list[str]
    summary: str                     # LLM-generated plain English
```

## API Endpoints

```
POST /api/v1/sandbox/snapshots                           # Create snapshot
GET  /api/v1/sandbox/snapshots/{snapshot_id}             # Get snapshot details
POST /api/v1/sandbox/runs                                # Start simulation run
GET  /api/v1/sandbox/runs/{run_id}                       # Get run status/outcome
POST /api/v1/sandbox/runs/{run_id}/pause                 # Pause replay
POST /api/v1/sandbox/runs/{run_id}/step                  # Step one event
DELETE /api/v1/sandbox/snapshots/{snapshot_id}           # Clean up snapshot
```

## Safety Constraints

- Sandbox containers have no outbound internet access
- Sandbox containers cannot access production databases or secrets
- Maximum sandbox lifetime: 4 hours (auto-cleanup)
- Maximum concurrent sandboxes per incident: 5
- CPU/memory limits enforced per container (configurable, default: 2 CPU / 4GB RAM)
