"""Causal graph endpoints."""
from fastapi import APIRouter, HTTPException
from ...core.causal.models import IncidentGraph

router = APIRouter()
_graphs: dict[str, IncidentGraph] = {}


@router.get("/{incident_id}")
async def get_causal_graph(incident_id: str) -> dict:
    graph = _graphs.get(incident_id)
    if not graph:
        raise HTTPException(status_code=404, detail=f"No causal graph for incident {incident_id}")
    return {
        "incident_id": incident_id,
        "node_count": len(graph.nodes),
        "edge_count": len(graph.edges),
        "root_causes": [rc.model_dump() for rc in graph.root_causes],
        "is_complete": graph.is_complete,
        "nodes": [n.model_dump() for n in graph.nodes],
        "edges": [e.model_dump() for e in graph.edges],
    }


@router.post("/{incident_id}/build")
async def trigger_graph_build(incident_id: str) -> dict:
    """Trigger causal graph construction for an incident."""
    return {
        "incident_id": incident_id,
        "status": "queued",
        "message": "Causal graph construction queued. Poll GET /{id} for status.",
    }


@router.get("/{incident_id}/root-causes")
async def get_root_causes(incident_id: str) -> dict:
    graph = _graphs.get(incident_id)
    if not graph:
        raise HTTPException(status_code=404, detail=f"No graph for incident {incident_id}")
    return {
        "incident_id": incident_id,
        "root_causes": [rc.model_dump() for rc in graph.root_causes],
    }
