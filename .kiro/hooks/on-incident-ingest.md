# Hook: on-incident-ingest

## Trigger
After any file is saved to `phoenix/data/fixtures/` or when a new incident event batch arrives via API.

## Action
When new incident data is ingested, automatically:
1. Remind Kiro to validate the event schema against `UnifiedEvent` before processing
2. Check for clock skew indicators (gaps >5 minutes between events from the same trace)
3. Suggest running the causal graph builder if >100 events are present

## Prompt
"New incident data was saved. Validate that all events conform to the UnifiedEvent schema defined in core/causal/models.py. Check for clock skew (timestamp gaps >5min on same trace_id). If validation passes and event count >100, remind the user to trigger causal graph construction."
