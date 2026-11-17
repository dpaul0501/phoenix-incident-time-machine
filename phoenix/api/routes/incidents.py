"""
Incident management endpoints.

CRUD for incidents + investigation lifecycle management.
Incidents are the top-level resource; everything else is scoped under them.
"""

from __future__ import annotations

import logging
from datetime import datetime
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query
from pydantic import BaseModel, Field

from ...core.causal.models import Incident, Severity

logger = logging.getLogger(__name__)
router = APIRouter()

# In-memory store for demo — replace with PostgreSQL in production
_incidents: dict[str, Incident] = {}


class CreateIncidentRequest(BaseModel):
    title: str
    description: str
    severity: Severity
    detected_at: datetime
    affected_services: list[str] = Field(default_factory=list)
    tags: dict[str, str] = Field(default_factory=dict)


class IncidentSummary(BaseModel):
    incident_id: str
    title: str
    severity: Severity
    status: str
    detected_at: datetime
    resolved_at: Optional[datetime]
    affected_services: list[str]
    root_cause_count: int
    mttr_minutes: Optional[float]


@router.post("/", response_model=Incident, status_code=201)
async def create_incident(body: CreateIncidentRequest) -> Incident:
    incident = Incident(
        title=body.title,
        description=body.description,
        severity=body.severity,
        detected_at=body.detected_at,
        affected_services=body.affected_services,
        tags=body.tags,
    )
    _incidents[incident.incident_id] = incident
    logger.info("Created incident %s: %s", incident.incident_id, incident.title)
    return incident


@router.get("/", response_model=list[IncidentSummary])
async def list_incidents(
    status: Optional[str] = Query(None),
    severity: Optional[Severity] = Query(None),
    limit: int = Query(20, le=100),
    offset: int = Query(0, ge=0),
) -> list[IncidentSummary]:
    results = list(_incidents.values())
    if status:
        results = [i for i in results if i.status == status]
    if severity:
        results = [i for i in results if i.severity == severity]
    results.sort(key=lambda i: i.detected_at, reverse=True)
    results = results[offset:offset + limit]

    summaries = []
    for inc in results:
        mttr = None
        if inc.resolved_at:
            mttr = (inc.resolved_at - inc.detected_at).total_seconds() / 60.0
        summaries.append(IncidentSummary(
            incident_id=inc.incident_id,
            title=inc.title,
            severity=inc.severity,
            status=inc.status,
            detected_at=inc.detected_at,
            resolved_at=inc.resolved_at,
            affected_services=inc.affected_services,
            root_cause_count=len(inc.graph.root_causes) if inc.graph else 0,
            mttr_minutes=mttr,
        ))
    return summaries


@router.get("/{incident_id}", response_model=Incident)
async def get_incident(incident_id: str) -> Incident:
    incident = _incidents.get(incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")
    return incident


@router.patch("/{incident_id}/status")
async def update_incident_status(incident_id: str, status: str) -> dict:
    incident = _incidents.get(incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")
    valid_statuses = {"INVESTIGATING", "IDENTIFIED", "MITIGATED", "RESOLVED", "POSTMORTEM"}
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    incident.status = status
    if status == "RESOLVED":
        incident.resolved_at = datetime.utcnow()
    logger.info("Incident %s status → %s", incident_id, status)
    return {"incident_id": incident_id, "status": status}


@router.post("/{incident_id}/investigate")
async def trigger_investigation(
    incident_id: str,
    background_tasks: BackgroundTasks,
) -> dict:
    """Trigger the PhoenixOrchestrator agent to begin investigation."""
    incident = _incidents.get(incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")

    # In production, this dispatches to Celery + PhoenixOrchestrator agent
    # For demo, we update status synchronously
    incident.status = "INVESTIGATING"
    logger.info("Investigation triggered for incident %s", incident_id)

    return {
        "incident_id": incident_id,
        "status": "investigation_started",
        "message": "PhoenixOrchestrator agent dispatched. Check /api/v1/incidents/{id} for updates.",
    }


@router.get("/{incident_id}/report")
async def get_incident_report(incident_id: str) -> dict:
    """Generate a postmortem-ready incident report."""
    incident = _incidents.get(incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")

    root_causes = []
    if incident.graph:
        root_causes = [
            {
                "rank": rc.rank,
                "description": rc.description,
                "confidence": rc.confidence,
                "blast_radius": rc.blast_radius,
                "counterfactual_confirmed": rc.counterfactual_confirmed,
            }
            for rc in incident.graph.root_causes
        ]

    return {
        "incident_id": incident_id,
        "title": incident.title,
        "severity": incident.severity,
        "timeline": {
            "detected_at": incident.detected_at.isoformat(),
            "resolved_at": incident.resolved_at.isoformat() if incident.resolved_at else None,
            "mttr_minutes": (
                (incident.resolved_at - incident.detected_at).total_seconds() / 60.0
                if incident.resolved_at else None
            ),
        },
        "affected_services": incident.affected_services,
        "root_causes": root_causes,
        "status": incident.status,
    }
