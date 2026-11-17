"""Unified timeline endpoints."""
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

router = APIRouter()


@router.get("/{incident_id}")
async def get_unified_timeline(
    incident_id: str,
    zoom: str = Query("1hr", description="1min | 5min | 1hr | 6hr | 24hr"),
    center_time: Optional[datetime] = Query(None),
) -> dict:
    """
    Returns a unified timeline of all events for an incident,
    with clock-skew-corrected timestamps and event type lanes.
    """
    return {
        "incident_id": incident_id,
        "zoom": zoom,
        "center_time": center_time.isoformat() if center_time else None,
        "lanes": [
            {"type": "LOG", "color": "#6b7280", "events": []},
            {"type": "METRIC", "color": "#3b82f6", "events": []},
            {"type": "TRACE", "color": "#8b5cf6", "events": []},
            {"type": "DEPLOY", "color": "#f59e0b", "events": []},
            {"type": "ALERT", "color": "#ef4444", "events": []},
        ],
        "incident_window": None,  # populated when incident time range is known
        "note": "Connect event data sources to populate this timeline.",
    }
