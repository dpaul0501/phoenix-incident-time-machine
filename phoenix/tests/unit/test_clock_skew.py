"""
Unit tests for clock skew correction.

Clock skew in distributed systems can invert causal ordering.
These tests verify that corrections are applied correctly and in the right priority order.
"""

import pytest
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from phoenix.core.causal.clock_skew import NTPRecord, SkewCorrector, TraceSpan
from phoenix.core.causal.models import EventSourceType, UnifiedEvent


def make_event(
    service: str,
    ts: datetime,
    host: str = None,
    trace_id: str = None,
    span_id: str = None,
) -> UnifiedEvent:
    return UnifiedEvent(
        event_id=str(uuid4()),
        source_type=EventSourceType.LOG,
        service=service,
        timestamp_original=ts,
        timestamp_corrected=ts,
        host=host,
        trace_id=trace_id,
        span_id=span_id,
    )


class TestNTPCorrection:
    def test_ntp_correction_subtracts_host_offset(self):
        """If the host clock is 500ms ahead of NTP, subtract 500ms from timestamps."""
        base_time = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
        corrector = SkewCorrector()
        corrector.load_ntp_records([
            NTPRecord(host="host-a", recorded_at=base_time, offset_ms=500.0)
        ])
        event = make_event("api", base_time + timedelta(seconds=10), host="host-a")
        corrected = corrector.correct_events([event])
        # Clock was 500ms ahead, so corrected time should be 500ms earlier
        expected_corrected = event.timestamp_original - timedelta(milliseconds=500)
        assert corrected[0].timestamp_corrected == expected_corrected
        assert corrected[0].skew_correction_ms == -500.0

    def test_ntp_no_record_means_zero_correction(self):
        corrector = SkewCorrector()
        base_time = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
        event = make_event("api", base_time, host="unknown-host")
        corrected = corrector.correct_events([event])
        assert corrected[0].skew_correction_ms == 0.0
        assert corrected[0].timestamp_corrected == base_time

    def test_ntp_record_too_old_not_used(self):
        """NTP records more than 1 hour from event time are not applied."""
        base_time = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
        corrector = SkewCorrector()
        corrector.load_ntp_records([
            NTPRecord(
                host="host-a",
                recorded_at=base_time - timedelta(hours=2),
                offset_ms=999.0
            )
        ])
        event = make_event("api", base_time, host="host-a")
        corrected = corrector.correct_events([event])
        # Record is too old — no correction applied
        assert corrected[0].skew_correction_ms == 0.0


class TestLamportCorrection:
    def test_lamport_corrects_inverted_child_start(self):
        """
        If a child span starts 200ms before its parent ends (impossible in real execution),
        Lamport correction should add enough time to make it valid.
        """
        base_time = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
        corrector = SkewCorrector()
        parent_span = TraceSpan(
            trace_id="t1",
            span_id="span-parent",
            parent_span_id=None,
            service="api",
            start_time=base_time,
            end_time=base_time + timedelta(seconds=1),
        )
        child_span = TraceSpan(
            trace_id="t1",
            span_id="span-child",
            parent_span_id="span-parent",
            service="db",
            start_time=base_time + timedelta(milliseconds=800),  # 200ms before parent ends
            end_time=base_time + timedelta(seconds=2),
        )
        corrector.load_trace_spans([parent_span, child_span])

        event = make_event(
            "db",
            base_time + timedelta(milliseconds=800),
            trace_id="t1",
            span_id="span-child",
        )
        offset = corrector.get_lamport_offset_ms(event)
        assert offset is not None
        assert offset > 0, "Should add time to push child after parent end"

    def test_lamport_no_correction_needed_when_valid(self):
        """If child already starts after parent ends, no correction needed."""
        base_time = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
        corrector = SkewCorrector()
        parent_span = TraceSpan(
            trace_id="t2",
            span_id="span-p",
            parent_span_id=None,
            service="api",
            start_time=base_time,
            end_time=base_time + timedelta(seconds=1),
        )
        child_span = TraceSpan(
            trace_id="t2",
            span_id="span-c",
            parent_span_id="span-p",
            service="db",
            start_time=base_time + timedelta(seconds=2),  # well after parent ends
            end_time=base_time + timedelta(seconds=3),
        )
        corrector.load_trace_spans([parent_span, child_span])
        event = make_event("db", base_time + timedelta(seconds=2), trace_id="t2", span_id="span-c")
        offset = corrector.get_lamport_offset_ms(event)
        assert offset == 0.0


class TestSkewBounds:
    def test_skew_beyond_5min_raises(self):
        """Skew corrections > 5 minutes are rejected as likely data errors."""
        base_time = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
        with pytest.raises(Exception):
            UnifiedEvent(
                event_id=str(uuid4()),
                source_type=EventSourceType.LOG,
                service="api",
                timestamp_original=base_time,
                timestamp_corrected=base_time,
                skew_correction_ms=400_000.0,  # 6.67 minutes — should fail
            )
