"""Repair candidate endpoints."""
from datetime import datetime
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ...core.repair.engine import PatchSpec, PatchStatus

router = APIRouter()
_patches: dict[str, PatchSpec] = {}


class GeneratePatchRequest(BaseModel):
    incident_id: str
    target_service: str
    target_file: str
    target_function: Optional[str] = None
    root_cause_description: str
    source_code: str
    error_context: str


@router.post("/patches", status_code=201)
async def generate_patches(body: GeneratePatchRequest) -> dict:
    """Generate repair patch candidates. Returns immediately; patches generated async."""
    # Stub patch for demo — real implementation calls RepairEngine
    patch = PatchSpec(
        incident_id=body.incident_id,
        target_service=body.target_service,
        target_file=body.target_file,
        target_function=body.target_function,
        diff=f"# Generated patch for: {body.root_cause_description[:100]}",
        description=f"Auto-generated repair for incident {body.incident_id}",
        root_cause_addressed=body.root_cause_description,
        confidence=0.75,
    )
    _patches[patch.patch_id] = patch
    return {
        "patch_id": patch.patch_id,
        "status": "DRAFT",
        "incident_id": body.incident_id,
        "message": "Patch queued for sandbox validation.",
    }


@router.get("/{incident_id}/patches")
async def list_patches(incident_id: str) -> dict:
    patches = [
        p for p in _patches.values()
        if p.incident_id == incident_id
    ]
    patches.sort(key=lambda p: p.confidence, reverse=True)
    return {
        "incident_id": incident_id,
        "count": len(patches),
        "patches": [p.model_dump() for p in patches],
    }


@router.get("/patches/{patch_id}")
async def get_patch(patch_id: str) -> dict:
    patch = _patches.get(patch_id)
    if not patch:
        raise HTTPException(status_code=404, detail=f"Patch {patch_id} not found")
    return patch.model_dump()


@router.post("/patches/{patch_id}/approve")
async def approve_patch(patch_id: str) -> dict:
    patch = _patches.get(patch_id)
    if not patch:
        raise HTTPException(status_code=404, detail=f"Patch {patch_id} not found")
    patch.status = PatchStatus.APPROVED
    return {"patch_id": patch_id, "status": "APPROVED"}
