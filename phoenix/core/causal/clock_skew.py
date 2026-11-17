"""
Clock skew correction for distributed system events.

Different services log timestamps from different clocks. A 200ms skew
can completely invert apparent causality. This module corrects for it
using three strategies in priority order:

1. NTP offset records from each host
2. Happens-before ordering from distributed traces (Lamport clocks)
3. Statistical reconciliation when neither is available
"""

from __future__ import annotations

import logging
import statistics
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Optional

from .models import UnifiedEvent

logger = logging.getLogger(__name__)


@dataclass
class NTPRecord:
    """NTP offset recorded for a host at a given time."""
    host: str
    recorded_at: datetime
    offset_ms: float            # positive = host clock is ahead of NTP
    stratum: int = 2            # NTP stratum; lower = more accurate


@dataclass
class TraceSpan:
    """A span from a distributed trace, used for Lamport ordering."""
    trace_id: str
    span_id: str
    parent_span_id: Optional[str]
    service: str
    start_time: datetime
    end_time: datetime

    def happens_before(self, other: "TraceSpan") -> bool:
        """
        A parent span starts before its children in a causal chain.
        This gives us ground truth for ordering within a trace.
        """
        return self.end_time <= other.start_time


@dataclass
class SkewCorrector:
    """
    Applies clock skew corrections to a stream of UnifiedEvents.

    Usage:
        corrector = SkewCorrector()
        corrector.load_ntp_records(records)
        corrector.load_trace_spans(spans)
        corrected = corrector.correct_events(events)
    """
    ntp_records: list[NTPRecord] = field(default_factory=list)
    trace_spans: dict[str, list[TraceSpan]] = field(default_factory=lambda: defaultdict(list))

    # Maximum skew we'll accept from NTP without warning
    MAX_SKEW_WARNING_MS: float = 100.0
    # Maximum skew we'll accept from NTP without error
    MAX_SKEW_ERROR_MS: float = 300_000.0

    def load_ntp_records(self, records: list[NTPRecord]) -> None:
        self.ntp_records = sorted(records, key=lambda r: r.recorded_at)
        logger.info("Loaded %d NTP records for %d hosts", len(records),
                    len({r.host for r in records}))

    def load_trace_spans(self, spans: list[TraceSpan]) -> None:
        for span in spans:
            self.trace_spans[span.trace_id].append(span)
        logger.info("Loaded trace spans for %d traces", len(self.trace_spans))

    def get_ntp_offset_ms(self, host: str, at_time: datetime) -> Optional[float]:
        """
        Return the most recent NTP offset for a host at a given time.
        Returns None if no NTP record is within 1 hour of at_time.
        """
        candidates = [
            r for r in self.ntp_records
            if r.host == host and abs((r.recorded_at - at_time).total_seconds()) < 3600
        ]
        if not candidates:
            return None
        # Use the closest-in-time record
        best = min(candidates, key=lambda r: abs((r.recorded_at - at_time).total_seconds()))
        return best.offset_ms

    def get_lamport_offset_ms(self, event: UnifiedEvent) -> Optional[float]:
        """
        Use trace spans to infer clock skew via happens-before ordering.

        If we have a span for this event's trace_id, and that span has a parent
        span from a different service, we can compute the offset needed to make
        the child start *after* the parent ends (Lamport constraint).
        """
        if not event.trace_id or not event.span_id:
            return None

        spans_for_trace = self.trace_spans.get(event.trace_id, [])
        event_span = next((s for s in spans_for_trace if s.span_id == event.span_id), None)
        if not event_span or not event_span.parent_span_id:
            return None

        parent_span = next(
            (s for s in spans_for_trace if s.span_id == event_span.parent_span_id), None
        )
        if not parent_span or parent_span.service == event.service:
            return None

        # The event_span must start at or after parent_span ends
        # If it doesn't, compute the correction
        gap_ms = (event_span.start_time - parent_span.end_time).total_seconds() * 1000
        if gap_ms < 0:
            # Child appears to start before parent ends — clock skew
            correction = -gap_ms + 1.0  # +1ms to make it strictly after
            logger.debug(
                "Lamport correction for %s/%s: +%.1fms (gap was %.1fms)",
                event.service, event.span_id, correction, gap_ms
            )
            return correction
        return 0.0

    def infer_statistical_offset_ms(
        self, service: str, events: list[UnifiedEvent]
    ) -> float:
        """
        When neither NTP nor trace data is available, estimate offset
        by looking at the median timestamp gap between this service's events
        and other services' events that are part of the same trace.

        This is a last resort. Confidence is low; we apply only half the
        inferred correction and log a warning.
        """
        same_trace_events = [
            e for e in events
            if e.trace_id is not None and e.service != service
        ]
        if not same_trace_events:
            return 0.0

        this_service_events = [
            e for e in events
            if e.service == service and e.trace_id is not None
        ]
        if not this_service_events:
            return 0.0

        # For each event in this service that shares a trace with another service,
        # compute the timestamp difference and take the median
        deltas = []
        for ev in this_service_events:
            peers = [e for e in same_trace_events if e.trace_id == ev.trace_id]
            for peer in peers:
                delta = (ev.timestamp_original - peer.timestamp_original).total_seconds() * 1000
                deltas.append(delta)

        if not deltas:
            return 0.0

        median_delta = statistics.median(deltas)
        # Apply half the correction as a conservative estimate
        correction = -median_delta / 2.0
        logger.warning(
            "Statistical clock skew inference for service '%s': "
            "applying %.1fms correction (inferred from %d cross-service pairs). "
            "Low confidence — verify NTP records.",
            service, correction, len(deltas)
        )
        return correction

    def correct_events(self, events: list[UnifiedEvent]) -> list[UnifiedEvent]:
        """
        Apply clock skew corrections to all events.
        Returns a new list with timestamp_corrected and skew_correction_ms set.
        Strategy priority: NTP > Lamport > Statistical > No correction.
        """
        corrected = []
        services_without_ntp: set[str] = set()

        for event in events:
            offset_ms: float = 0.0
            strategy_used = "none"

            # Strategy 1: NTP
            if event.host:
                ntp_offset = self.get_ntp_offset_ms(event.host, event.timestamp_original)
                if ntp_offset is not None:
                    offset_ms = -ntp_offset  # host is ahead by offset_ms, subtract it
                    strategy_used = "ntp"
                    if abs(ntp_offset) > self.MAX_SKEW_WARNING_MS:
                        logger.warning(
                            "Large NTP skew for host %s: %.1fms", event.host, ntp_offset
                        )

            # Strategy 2: Lamport (use to refine or replace NTP)
            if strategy_used == "none":
                lamport_offset = self.get_lamport_offset_ms(event)
                if lamport_offset is not None and lamport_offset != 0.0:
                    offset_ms = lamport_offset
                    strategy_used = "lamport"

            # Strategy 3: Statistical (last resort)
            if strategy_used == "none" and event.service not in services_without_ntp:
                services_without_ntp.add(event.service)
                stat_offset = self.infer_statistical_offset_ms(event.service, events)
                if stat_offset != 0.0:
                    offset_ms = stat_offset
                    strategy_used = "statistical"

            corrected_ts = event.timestamp_original + timedelta(milliseconds=offset_ms)
            corrected_event = event.model_copy(update={
                "timestamp_corrected": corrected_ts,
                "skew_correction_ms": offset_ms,
            })
            corrected.append(corrected_event)

        logger.info(
            "Clock skew correction complete for %d events. "
            "Services without NTP records: %s",
            len(events), services_without_ntp or "none"
        )
        return corrected
