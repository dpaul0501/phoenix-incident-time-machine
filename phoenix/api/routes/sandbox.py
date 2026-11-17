"""Sandbox simulation endpoints."""
from datetime import datetime
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()

_snapshots: dict[str, dict] = {}
_runs: dict[str, dict] = {}


class CreateSnapshotRequest(BaseModel):
    incident_id: str
    capture_at: datetime
    services: list[str]


class StartRunRequest(BaseModel):
    snapshot_id: str
    patch_id: Optional[str] = None
    speed: str = "INSTANT"
    stop_on_error_rate: Optional[float] = None


@router.post("/snapshots", status_code=201)
async def create_snapshot(body: CreateSnapshotRequest) -> dict:
    snapshot_id = f"SNAP-{str(uuid4())[:8].upper()}"
    snapshot = {
        "snapshot_id": snapshot_id,
        "incident_id": body.incident_id,
        "captured_at": body.capture_at.isoformat(),
        "services": body.services,
        "status": "CREATED",
        "created_at": datetime.utcnow().isoformat(),
    }
    _snapshots[snapshot_id] = snapshot
    return snapshot


@router.get("/snapshots/{snapshot_id}")
async def get_snapshot(snapshot_id: str) -> dict:
    snap = _snapshots.get(snapshot_id)
    if not snap:
        raise HTTPException(status_code=404, detail=f"Snapshot {snapshot_id} not found")
    return snap


@router.post("/runs", status_code=201)
async def start_simulation(body: StartRunRequest) -> dict:
    if body.snapshot_id not in _snapshots:
        raise HTTPException(status_code=404, detail=f"Snapshot {body.snapshot_id} not found")

    run_id = f"RUN-{str(uuid4())[:8].upper()}"
    run = {
        "run_id": run_id,
        "snapshot_id": body.snapshot_id,
        "patch_id": body.patch_id,
        "status": "PENDING",
        "started_at": datetime.utcnow().isoformat(),
        "outcome": None,
    }
    _runs[run_id] = run
    return run


@router.get("/runs/{run_id}")
async def get_run(run_id: str) -> dict:
    run = _runs.get(run_id)
    if not run:
        raise HTTPException(status_code=404, detail=f"Run {run_id} not found")
    return run


@router.post("/runs/{run_id}/pause")
async def pause_run(run_id: str) -> dict:
    run = _runs.get(run_id)
    if not run:
        raise HTTPException(status_code=404, detail=f"Run {run_id} not found")
    run["status"] = "PAUSED"
    return {"run_id": run_id, "status": "PAUSED"}
