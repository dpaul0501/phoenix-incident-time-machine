# Hook: on-simulation-complete

## Trigger
When a simulation run status changes to COMPLETED or FAILED.

## Action
Automatically analyze the simulation outcome:
1. Compare error rates before and after patch
2. Check for new failures introduced by the patch
3. Update the causal graph with simulation evidence
4. Generate a brief outcome summary

## Prompt
"A sandbox simulation just completed. Read the SimulationOutcome. If original_failure_reproduced is True and a patch was applied, that is a failed fix — explain why it failed based on the simulation trace. If original_failure_reproduced is False, calculate the error rate improvement and check for new_failures_introduced. Update the causal graph confidence scores based on simulation evidence. Generate a one-paragraph outcome summary for the incident report."
