"""
Event ingestion and querying endpoints.

Events are the raw material of the investigation — log entries, metrics,
traces, deployments, code changes, alerts. This router handles bulk ingestion
and querying.
"""

from __future__ import annotations

import logging
from datetime import datetime
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from ...core.causal.models import EventSourceType, Severity, UnifiedEvent

logger = logging.getLogger(__name__)
router = APIRouter()

# In-memory store: incident_id -> list[UnifiedEvent]
_events: dict[str, list[UnifiedEvent]] = {}


class IngestEventRequest(BaseModel):
    """
    Wire format for event ingestion.
    Timestamps are accepted as ISO 8601 strings; clock skew correction applied server-side.
    """
    source_type: EventSourceType
    service: str
    timestamp: datetime           # original timestamp from source
    payload: dict = Field(default_factory=dict)
    trace_id: Optional[str] = None
    span_id: Optional[str] = None
    severity: Optional[Severity] = None
    host: Optional[str] = None
    tags: dict[str, str] = Field(default_factory=dict)


class IngestBatchRequest(BaseModel):
    incident_id: str
    events: list[IngestEventRequest]


class IngestBatchResponse(BaseModel):
    incident_id: str
    ingested: int
    skipped: int
    errors: list[str]


@router.post("/ingest", response_model=IngestBatchResponse)
async def ingest_events(body: IngestBatchRequest) -> IngestBatchResponse:
    """
    Ingest a batch of events for an incident.
    Events are stored with original timestamps; clock skew correction
    runs asynchronously as part of causal graph construction.
    """
    if body.incident_id not in _events:
        _events[body.incident_id] = []

    existing_traces = {
        (e.trace_id, e.span_id, e.service, e.timestamp_original.isoformat())
        for e in _events[body.incident_id]
    }

    ingested = 0
    skipped = 0
    errors: list[str] = []

    for req in body.events:
        try:
            dedup_key = (req.trace_id, req.span_id, req.service, req.timestamp.isoformat())
            if dedup_key in existing_traces:
                skipped += 1
                continue

            event = UnifiedEvent(
                event_id=str(uuid4()),
                source_type=req.source_type,
                service=req.service,
                timestamp_original=req.timestamp,
                timestamp_corrected=req.timestamp,  # corrected later
                payload=req.payload,
                trace_id=req.trace_id,
                span_id=req.span_id,
                incident_id=body.incident_id,
                severity=req.severity,
                host=req.host,
                tags=req.tags,
            )
            _events[body.incident_id].append(event)
            existing_traces.add(dedup_key)
            ingested += 1
        except Exception as e:
            errors.append(str(e))

    logger.info(
        "Ingested %d events for incident %s (skipped: %d, errors: %d)",
        ingested, body.incident_id, skipped, len(errors)
    )
    return IngestBatchResponse(
        incident_id=body.incident_id,
        ingested=ingested,
        skipped=skipped,
        errors=errors,
    )


@router.get("/{incident_id}")
async def get_events(
    incident_id: str,
    source_type: Optional[EventSourceType] = Query(None),
    service: Optional[str] = Query(None),
    severity: Optional[Severity] = Query(None),
    from_time: Optional[datetime] = Query(None),
    to_time: Optional[datetime] = Query(None),
    limit: int = Query(500, le=5000),
    offset: int = Query(0),
) -> dict:
    events = _events.get(incident_id, [])

    if source_type:
        events = [e for e in events if e.source_type == source_type]
    if service:
        events = [e for e in events if e.service == service]
    if severity:
        events = [e for e in events if e.severity == severity]
    if from_time:
        events = [e for e in events if e.timestamp_corrected >= from_time]
    if to_time:
        events = [e for e in events if e.timestamp_corrected <= to_time]

    events = sorted(events, key=lambda e: e.timestamp_corrected)
    total = len(events)
    page = events[offset:offset + limit]

    return {
        "incident_id": incident_id,
        "total": total,
        "offset": offset,
        "limit": limit,
        "events": [e.model_dump() for e in page],
    }


@router.get("/{incident_id}/stats")
async def get_event_stats(incident_id: str) -> dict:
    """Summary statistics for an incident's events."""
    events = _events.get(incident_id, [])
    if not events:
        return {"incident_id": incident_id, "total": 0}

    by_service: dict[str, int] = {}
    by_type: dict[str, int] = {}
    by_severity: dict[str, int] = {}

    for e in events:
        by_service[e.service] = by_service.get(e.service, 0) + 1
        by_type[e.source_type.value] = by_type.get(e.source_type.value, 0) + 1
        if e.severity:
            by_severity[e.severity.value] = by_severity.get(e.severity.value, 0) + 1

    timestamps = sorted(e.timestamp_corrected for e in events)

    return {
        "incident_id": incident_id,
        "total": len(events),
        "time_range": {
            "start": timestamps[0].isoformat(),
            "end": timestamps[-1].isoformat(),
            "span_minutes": (timestamps[-1] - timestamps[0]).total_seconds() / 60,
        },
        "by_service": by_service,
        "by_source_type": by_type,
        "by_severity": by_severity,
        "services_affected": len(by_service),
    }
