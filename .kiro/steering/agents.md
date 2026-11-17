# Agent Design Guidelines

## Agent Architecture

All PHOENIX agents follow the ReAct pattern (Reason + Act) with structured tool use. Each agent:
1. Receives an `IncidentContext` object
2. Forms a hypothesis
3. Uses tools to gather evidence
4. Updates its hypothesis
5. Repeats until confidence threshold met or max iterations reached
6. Returns a structured `AgentReport`

## Agent Communication Protocol

Agents communicate via `AgentMessage` objects stored in Redis. Each message has:
- `sender_id`: Agent identifier
- `recipient_id`: Target agent (or "broadcast")
- `message_type`: hypothesis | evidence | request | report | question
- `payload`: Typed Pydantic object
- `confidence`: 0.0–1.0
- `trace_id`: For distributed tracing across agent calls

## InvestigatorAgent

**Role**: Primary investigator. Forms and tests hypotheses about root cause.

**Tools available**:
- `query_logs(service, time_range, filter)` → structured log entries
- `query_traces(trace_id)` → distributed trace spans  
- `get_deployment_history(service, time_range)` → deployment records
- `get_metrics(service, metric_name, time_range)` → time series data
- `get_code_diff(commit_sha)` → git diff
- `query_dependency_graph(service)` → upstream/downstream dependencies

**Output**: `InvestigationReport` with ranked hypotheses, evidence chains, confidence scores

## RepairerAgent

**Role**: Generates code repair candidates for root-cause code defects.

**Tools available**:
- `get_source_code(service, file_path, commit_sha)` → source file
- `generate_patch(context, error_description)` → LLM-generated patch
- `apply_patch_to_sandbox(patch, snapshot_id)` → sandbox run result
- `run_tests(sandbox_id)` → test results

**Output**: `RepairReport` with ranked patches, test results, confidence scores

## SimulatorAgent

**Role**: Runs counterfactual simulations to validate hypotheses and repair candidates.

**Tools available**:
- `create_snapshot(incident_id, timestamp)` → sandbox snapshot
- `replay_events(snapshot_id, events, stop_condition)` → simulation result
- `fork_timeline(snapshot_id, intervention)` → counterfactual branch
- `compare_timelines(baseline_id, fork_id)` → diff of outcomes

**Output**: `SimulationReport` with counterfactual outcomes, confidence delta

## VerifierAgent

**Role**: Checks that repair candidates satisfy behavioral contracts.

**Tools available**:
- `load_contracts(service)` → list of registered contracts
- `run_contract_check(patch, contracts, snapshot_id)` → verification result
- `generate_property_tests(contract)` → Hypothesis strategies
- `run_property_tests(patch, strategies)` → property test results

**Output**: `VerificationReport` with pass/fail per contract, counterexamples if any

## Kiro Custom Agent: PhoenixOrchestrator

The PhoenixOrchestrator Kiro agent coordinates all four specialist agents:
1. Dispatches InvestigatorAgent on new incident
2. Passes top hypotheses to SimulatorAgent for validation
3. If code defect confirmed, dispatches RepairerAgent
4. Passes repair candidates to VerifierAgent
5. Aggregates all reports into final `IncidentResolutionPlan`
6. Presents plan to engineer with full reasoning chain

Agents run in parallel where dependencies allow. The orchestrator tracks the dependency graph of agent tasks.
