# Domain Knowledge: Production Incident Investigation

## Key Concepts Kiro Must Know

### Causal vs. Correlational Events
In a production incident, dozens of metrics spike simultaneously. Most are downstream effects, not causes. The system must use temporal precedence (Granger causality) and structural models to distinguish:
- **Root cause**: The originating failure that, if removed counterfactually, would have prevented the incident
- **Contributing factor**: An event that amplified or accelerated the incident but did not originate it
- **Red herring**: A correlated event causally unrelated to the incident

### Clock Skew in Distributed Systems
Different services log timestamps from different clocks. A 200ms skew can completely invert apparent causality. PHOENIX corrects for this using:
1. Network Time Protocol (NTP) offset records from each host
2. Happens-before relationships (Lamport clocks) derived from request traces
3. Statistical reconciliation when neither is available

### The Incident Lifecycle
```
Detection → Triage → Investigation → Root Cause ID → Repair → Verification → Deployment → Postmortem
```
PHOENIX covers Investigation → Root Cause ID → Repair → Verification.

### Evidence Types and Trust Levels
| Evidence Type | Trust | Tamper Risk | Latency |
|---|---|---|---|
| Distributed traces (Jaeger/Zipkin) | High | Low | Real-time |
| Structured application logs | Medium | Medium | Near real-time |
| Metrics (Prometheus) | High | Low | 15s scrape interval |
| Deployment records (CI/CD) | High | Very low | On-event |
| Code diffs (Git) | High | Very low | On-commit |
| Unstructured logs | Low | Medium | Variable |
| Human reports | Low | High | Variable |

### Behavioral Contracts
A behavioral contract specifies what a system component guarantees:
- **Precondition**: What must be true when the method is called
- **Postcondition**: What must be true when the method returns
- **Invariant**: What must always be true about the component's state

Contracts are expressed in Python using Pydantic validators and hypothesis strategies.

### Sandboxed Simulation
When testing a repair candidate:
1. Snapshot the production system state at T-5min before incident
2. Restore into isolated Docker containers
3. Apply the patch
4. Replay the exact event sequence that caused the incident
5. Observe whether the incident still occurs
6. Measure performance delta, error rate, latency impact

This is the difference between "we think this will fix it" and "we know this fixes it."

## Domain Vocabulary
- **Blast radius**: The set of services and users affected by a failure
- **Fault domain**: A group of components that share a failure mode
- **MTTR**: Mean Time To Repair — the primary metric PHOENIX optimizes
- **SLO**: Service Level Objective — the contract between a service and its users
- **Error budget**: How much SLO violation is tolerable in a time window
- **Canary analysis**: Comparing a small traffic slice on new code vs. old code
- **Chaos engineering**: Deliberately injecting failures to find weaknesses
- **Postmortem**: The retrospective analysis after an incident is resolved
