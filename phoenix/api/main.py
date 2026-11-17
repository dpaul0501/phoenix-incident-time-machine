"""
PHOENIX API — FastAPI application.

Entry point for all HTTP endpoints. Mounts routers for:
- Incidents: CRUD and investigation management
- Events: ingestion and querying
- Graph: causal graph operations
- Sandbox: snapshot and simulation management
- Repair: patch generation and tracking
- Timeline: unified event timeline

All endpoints return structured JSON. All errors follow RFC 7807 (Problem Details).
"""

from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .routes import events, graph, incidents, repair, sandbox, timeline

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    logger.info("PHOENIX API starting")
    yield
    logger.info("PHOENIX API shutting down")


app = FastAPI(
    title="PHOENIX: Incident Time Machine",
    description=(
        "AI-powered incident reconstruction. Connects fragmented evidence from logs, "
        "traces, code changes, and deployments to identify root causes, simulate fixes, "
        "and verify behavioral contracts before remediation."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_request_timing(request: Request, call_next) -> Response:
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Response-Time-Ms"] = f"{elapsed_ms:.1f}"
    logger.info(
        "%s %s %d %.1fms",
        request.method, request.url.path, response.status_code, elapsed_ms
    )
    return response


@app.exception_handler(ValueError)
async def value_error_handler(request: Request, exc: ValueError) -> JSONResponse:
    return JSONResponse(
        status_code=400,
        content={
            "type": "https://phoenix.dev/errors/invalid-input",
            "title": "Invalid Input",
            "detail": str(exc),
            "instance": str(request.url),
        },
    )


@app.exception_handler(KeyError)
async def key_error_handler(request: Request, exc: KeyError) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={
            "type": "https://phoenix.dev/errors/not-found",
            "title": "Not Found",
            "detail": f"Resource not found: {exc}",
            "instance": str(request.url),
        },
    )


@app.get("/health", tags=["meta"])
async def health() -> dict:
    return {"status": "ok", "service": "phoenix-api", "version": "1.0.0"}


@app.get("/", tags=["meta"])
async def root() -> dict:
    return {
        "name": "PHOENIX: Incident Time Machine",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
    }


# Mount routers
app.include_router(incidents.router, prefix="/api/v1/incidents", tags=["incidents"])
app.include_router(events.router, prefix="/api/v1/events", tags=["events"])
app.include_router(graph.router, prefix="/api/v1/graph", tags=["causal-graph"])
app.include_router(sandbox.router, prefix="/api/v1/sandbox", tags=["sandbox"])
app.include_router(repair.router, prefix="/api/v1/repair", tags=["repair"])
app.include_router(timeline.router, prefix="/api/v1/timeline", tags=["timeline"])
