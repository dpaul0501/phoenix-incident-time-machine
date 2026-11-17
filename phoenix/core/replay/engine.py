"""
Historical Replay Engine.

Reconstructs the exact system state at any point in time and replays
the event sequence that led to an incident. Supports:
- Variable speed replay (1x, 10x, 100x, instant)
- Pause/step/rewind
- Branching for counterfactual analysis
- State inspection at any point
"""

from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from enum import Enum
from typing import AsyncIterator, Callable, Optional

from ..causal.models import IncidentGraph, UnifiedEvent

logger = logging.getLogger(__name__)


class ReplaySpeed(float, Enum):
    REALTIME = 1.0
    FAST = 10.0
    VERY_FAST = 100.0
    INSTANT = float("inf")


class ReplayState(str, Enum):
    IDLE = "IDLE"
    RUNNING = "RUNNING"
    PAUSED = "PAUSED"
    COMPLETED = "COMPLETED"
    STOPPED = "STOPPED"


@dataclass
class ReplayCheckpoint:
    """A named point in the replay that can be branched from."""
    checkpoint_id: str
    incident_id: str
    created_at: datetime
    replay_time: datetime           # the simulated time at this checkpoint
    events_replayed: int
    system_state: dict              # snapshot of observable system state
    parent_checkpoint_id: Optional[str] = None


@dataclass
class StopCondition:
    """
    Specifies when a replay should automatically halt.
    Useful for stopping when an incident reproduces.
    """
    description: str
    check: Callable[[UnifiedEvent, dict], bool]  # (event, current_state) -> should_stop

    @classmethod
    def error_rate_exceeds(cls, threshold: float) -> "StopCondition":
        """Stop when error rate in a 60-second window exceeds threshold."""
        error_window: list[datetime] = []
        total_window: list[datetime] = []

        def check(event: UnifiedEvent, state: dict) -> bool:
            from ..causal.models import Severity
            now = event.timestamp_corrected
            cutoff = now - timedelta(seconds=60)
            if event.severity in (Severity.ERROR, Severity.CRITICAL):
                error_window.append(now)
            total_window.append(now)
            # Prune old entries
            while error_window and error_window[0] < cutoff:
                error_window.pop(0)
            while total_window and total_window[0] < cutoff:
                total_window.pop(0)
            if len(total_window) == 0:
                return False
            rate = len(error_window) / len(total_window)
            return rate > threshold

        return cls(
            description=f"Error rate > {threshold:.0%} in 60s window",
            check=check,
        )

    @classmethod
    def service_unavailable(cls, service: str) -> "StopCondition":
        def check(event: UnifiedEvent, state: dict) -> bool:
            from ..causal.models import Severity
            return (
                event.service == service
                and event.severity == Severity.CRITICAL
                and "unavailable" in event.payload.get("message", "").lower()
            )
        return cls(
            description=f"Service '{service}' becomes unavailable",
            check=check,
        )


class ReplayEngine:
    """
    Replays incident event sequences with configurable speed and control.

    Async-first: use `replay()` as an async generator to consume events.
    Each emitted item is an (event, current_state) tuple.
    """

    def __init__(
        self,
        incident_id: str,
        graph: IncidentGraph,
        speed: ReplaySpeed = ReplaySpeed.REALTIME,
        stop_conditions: Optional[list[StopCondition]] = None,
    ) -> None:
        self.incident_id = incident_id
        self.graph = graph
        self.speed = speed
        self.stop_conditions = stop_conditions or []
        self._state = ReplayState.IDLE
        self._current_index = 0
        self._system_state: dict = {}
        self._checkpoints: list[ReplayCheckpoint] = []
        self._events = sorted(
            graph.nodes, key=lambda e: e.timestamp_corrected
        )
        self._pause_event = asyncio.Event()
        self._pause_event.set()   # not paused initially

    @property
    def state(self) -> ReplayState:
        return self._state

    @property
    def current_time(self) -> Optional[datetime]:
        if self._current_index < len(self._events):
            return self._events[self._current_index].timestamp_corrected
        return None

    @property
    def progress(self) -> float:
        """Fraction of events replayed: 0.0–1.0."""
        if not self._events:
            return 0.0
        return self._current_index / len(self._events)

    def pause(self) -> None:
        self._state = ReplayState.PAUSED
        self._pause_event.clear()
        logger.info("Replay paused at index %d / %d", self._current_index, len(self._events))

    def resume(self) -> None:
        self._state = ReplayState.RUNNING
        self._pause_event.set()
        logger.info("Replay resumed at index %d / %d", self._current_index, len(self._events))

    def stop(self) -> None:
        self._state = ReplayState.STOPPED
        self._pause_event.set()   # unblock any waiting coroutine

    def save_checkpoint(self, checkpoint_id: str) -> ReplayCheckpoint:
        """Create a named checkpoint at the current replay position."""
        cp = ReplayCheckpoint(
            checkpoint_id=checkpoint_id,
            incident_id=self.incident_id,
            created_at=datetime.utcnow(),
            replay_time=self.current_time or datetime.utcnow(),
            events_replayed=self._current_index,
            system_state=self._system_state.copy(),
            parent_checkpoint_id=self._checkpoints[-1].checkpoint_id if self._checkpoints else None,
        )
        self._checkpoints.append(cp)
        logger.info("Checkpoint saved: %s at event %d", checkpoint_id, self._current_index)
        return cp

    def restore_checkpoint(self, checkpoint_id: str) -> None:
        """Rewind replay to a saved checkpoint position."""
        cp = next((c for c in self._checkpoints if c.checkpoint_id == checkpoint_id), None)
        if not cp:
            raise ValueError(f"Checkpoint '{checkpoint_id}' not found")
        self._current_index = cp.events_replayed
        self._system_state = cp.system_state.copy()
        self._state = ReplayState.PAUSED
        logger.info(
            "Restored checkpoint %s: rewound to event %d", checkpoint_id, self._current_index
        )

    def branch(self, checkpoint_id: str, label: str) -> "ReplayEngine":
        """
        Create an independent fork of this replay from a checkpoint.
        The fork can diverge (different events, different interventions).
        """
        cp = next((c for c in self._checkpoints if c.checkpoint_id == checkpoint_id), None)
        if not cp:
            raise ValueError(f"Checkpoint '{checkpoint_id}' not found")

        # Build a new graph containing only events from the checkpoint forward
        remaining_events = self._events[cp.events_replayed:]
        fork_graph = IncidentGraph(
            incident_id=f"{self.incident_id}-fork-{label}",
            nodes=remaining_events,
            edges=self.graph.edges,
        )
        fork = ReplayEngine(
            incident_id=fork_graph.incident_id,
            graph=fork_graph,
            speed=self.speed,
            stop_conditions=self.stop_conditions.copy(),
        )
        fork._system_state = cp.system_state.copy()
        logger.info("Fork '%s' created from checkpoint %s", label, checkpoint_id)
        return fork

    def inject_intervention(self, remove_event_ids: set[str]) -> None:
        """
        Remove specific events from the replay (counterfactual: they didn't happen).
        Must be called before or during replay; takes effect immediately.
        """
        before_count = len(self._events)
        self._events = [e for e in self._events if e.event_id not in remove_event_ids]
        removed = before_count - len(self._events)
        logger.info(
            "Intervention applied: removed %d events. Replay will simulate without them.",
            removed
        )

    async def replay(self) -> AsyncIterator[tuple[UnifiedEvent, dict]]:
        """
        Async generator that yields (event, system_state) tuples at the
        configured speed.

        Usage:
            async for event, state in engine.replay():
                render(event, state)
        """
        self._state = ReplayState.RUNNING
        logger.info(
            "Starting replay of %d events at speed %.0fx for incident %s",
            len(self._events), self.speed.value, self.incident_id
        )

        for i in range(self._current_index, len(self._events)):
            # Check if stopped
            if self._state == ReplayState.STOPPED:
                logger.info("Replay stopped at index %d", i)
                return

            # Wait while paused
            await self._pause_event.wait()
            self._current_index = i

            event = self._events[i]
            self._update_system_state(event)

            yield event, self._system_state.copy()

            # Check stop conditions
            stop_reason = self._check_stop_conditions(event)
            if stop_reason:
                logger.info("Stop condition met: %s", stop_reason)
                self._state = ReplayState.COMPLETED
                return

            # Timing: wait appropriate duration before next event
            if i + 1 < len(self._events) and self.speed != ReplaySpeed.INSTANT:
                next_event = self._events[i + 1]
                real_gap = (
                    next_event.timestamp_corrected - event.timestamp_corrected
                ).total_seconds()
                sleep_time = real_gap / self.speed.value
                if sleep_time > 0:
                    await asyncio.sleep(sleep_time)

        self._state = ReplayState.COMPLETED
        self._current_index = len(self._events)
        logger.info("Replay completed: %d events processed", len(self._events))

    def _update_system_state(self, event: UnifiedEvent) -> None:
        """Update the in-memory system state model based on the latest event."""
        service_state = self._system_state.setdefault(event.service, {
            "error_count": 0,
            "event_count": 0,
            "last_seen": None,
            "severity_counts": {},
        })
        service_state["event_count"] += 1
        service_state["last_seen"] = event.timestamp_corrected.isoformat()

        if event.severity:
            sc = service_state["severity_counts"]
            sc[event.severity.value] = sc.get(event.severity.value, 0) + 1

        from ..causal.models import Severity
        if event.severity in (Severity.ERROR, Severity.CRITICAL):
            service_state["error_count"] += 1

        self._system_state["_last_event_time"] = event.timestamp_corrected.isoformat()
        self._system_state["_total_events"] = self._current_index + 1

    def _check_stop_conditions(self, event: UnifiedEvent) -> Optional[str]:
        for condition in self.stop_conditions:
            if condition.check(event, self._system_state):
                return condition.description
        return None
