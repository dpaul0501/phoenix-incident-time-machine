"""
Core data models for the PHOENIX causal investigation engine.
All incident events are normalized to these schemas before analysis.
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional
from uuid import uuid4

from pydantic import BaseModel, Field, field_validator


class EventSourceType(str, Enum):
    LOG = "LOG"
    METRIC = "METRIC"
    TRACE = "TRACE"
    DEPLOY = "DEPLOY"
    CODE_CHANGE = "CODE_CHANGE"
    ALERT = "ALERT"
    HUMAN_REPORT = "HUMAN_REPORT"


class Severity(str, Enum):
    INFO = "INFO"
    WARN = "WARN"
    ERROR = "ERROR"
    CRITICAL = "CRITICAL"


class CausalAlgorithm(str, Enum):
    PC = "PC"                    # Peter-Clark constraint-based
    GRANGER = "GRANGER"          # Granger causality (time series)
    MANUAL = "MANUAL"            # Engineer-specified
    LLM_INFERRED = "LLM_INFERRED"


class SimulationStatus(str, Enum):
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class UnifiedEvent(BaseModel):
    """
    A single event from any source, normalized to a common schema.
    Timestamps are corrected for clock skew before causal analysis.
    """
    event_id: str = Field(default_factory=lambda: str(uuid4()))
    source_type: EventSourceType
    service: str
    timestamp_original: datetime
    timestamp_corrected: datetime
    skew_correction_ms: float = 0.0
    payload: dict = Field(default_factory=dict)
    trace_id: Optional[str] = None
    span_id: Optional[str] = None
    incident_id: Optional[str] = None
    severity: Optional[Severity] = None
    host: Optional[str] = None
    tags: dict[str, str] = Field(default_factory=dict)

    @field_validator("skew_correction_ms")
    @classmethod
    def skew_within_bounds(cls, v: float) -> float:
        """Corrections beyond ±5 minutes are suspicious and warrant manual review."""
        if abs(v) > 300_000:
            raise ValueError(
                f"Clock skew correction of {v}ms exceeds 5 minutes — verify NTP records"
            )
        return v

    @property
    def causal_key(self) -> str:
        """Stable string key for use as a graph node identifier."""
        ts_ms = int(self.timestamp_corrected.timestamp() * 1000)
        return f"{self.service}#{self.source_type.value}#{ts_ms}#{self.event_id[:8]}"


class CausalEdge(BaseModel):
    """
    A directed causal relationship between two events.
    source causes (or contributes to) target.
    """
    edge_id: str = Field(default_factory=lambda: str(uuid4()))
    source_event_id: str
    target_event_id: str
    confidence: float = Field(ge=0.0, le=1.0)
    causal_mechanism: str           # human-readable explanation
    evidence: list[str] = Field(default_factory=list)   # event_ids
    algorithm: CausalAlgorithm = CausalAlgorithm.LLM_INFERRED
    lag_ms: Optional[float] = None  # typical time between cause and effect


class RootCause(BaseModel):
    """
    A ranked root cause candidate identified by the causal engine.
    """
    rank: int
    event_id: str
    confidence: float = Field(ge=0.0, le=1.0)
    description: str                # LLM-generated plain English
    causal_chain_length: int        # how many downstream events this caused
    blast_radius: list[str]         # affected services
    falsification_evidence: list[str]  # what evidence would disprove this
    counterfactual_tested: bool = False
    counterfactual_confirmed: Optional[bool] = None


class IncidentGraph(BaseModel):
    """
    The complete causal graph for an incident.
    Built progressively as evidence arrives; updated as simulations run.
    """
    incident_id: str
    nodes: list[UnifiedEvent] = Field(default_factory=list)
    edges: list[CausalEdge] = Field(default_factory=list)
    root_causes: list[RootCause] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    algorithm_version: str = "1.0.0"
    is_complete: bool = False        # True when analysis is done

    def get_node(self, event_id: str) -> Optional[UnifiedEvent]:
        return next((n for n in self.nodes if n.event_id == event_id), None)

    def get_downstream(self, event_id: str) -> list[str]:
        """Return all event IDs that this event causally influences."""
        return [e.target_event_id for e in self.edges if e.source_event_id == event_id]

    def get_upstream(self, event_id: str) -> list[str]:
        """Return all event IDs that causally influence this event."""
        return [e.source_event_id for e in self.edges if e.target_event_id == event_id]

    def blast_radius(self, event_id: str) -> set[str]:
        """BFS to find all services affected downstream of an event."""
        visited: set[str] = set()
        queue = [event_id]
        while queue:
            current = queue.pop(0)
            if current in visited:
                continue
            visited.add(current)
            node = self.get_node(current)
            if node:
                queue.extend(self.get_downstream(current))
        services = set()
        for eid in visited:
            node = self.get_node(eid)
            if node:
                services.add(node.service)
        return services


class Incident(BaseModel):
    """Top-level incident record."""
    incident_id: str = Field(default_factory=lambda: f"INC-{datetime.utcnow().strftime('%Y%m%d')}-{str(uuid4())[:4].upper()}")
    title: str
    description: str
    severity: Severity
    detected_at: datetime
    resolved_at: Optional[datetime] = None
    affected_services: list[str] = Field(default_factory=list)
    status: str = "INVESTIGATING"
    graph: Optional[IncidentGraph] = None
    created_by: str = "system"
    tags: dict[str, str] = Field(default_factory=dict)
