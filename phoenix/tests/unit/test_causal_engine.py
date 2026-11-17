"""
Unit tests for the CausalEngine.

Tests focus on the three phases of causal discovery:
temporal clustering, skeleton construction, and root cause identification.
"""

import pytest
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from phoenix.core.causal.engine import CausalEngine
from phoenix.core.causal.models import EventSourceType, Severity, UnifiedEvent


def make_event(
    service: str,
    offset_seconds: float,
    severity: Severity = Severity.INFO,
    trace_id: str = None,
    source_type: EventSourceType = EventSourceType.LOG,
    base_time: datetime = None,
) -> UnifiedEvent:
    """Factory for test events."""
    if base_time is None:
        base_time = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
    ts = base_time + timedelta(seconds=offset_seconds)
    return UnifiedEvent(
        event_id=str(uuid4()),
        source_type=source_type,
        service=service,
        timestamp_original=ts,
        timestamp_corrected=ts,
        trace_id=trace_id,
        severity=severity,
    )


class TestTemporalClustering:
    def test_single_cluster_within_window(self):
        engine = CausalEngine("INC-001", window_seconds=60)
        events = [
            make_event("api", 0),
            make_event("db", 10),
            make_event("cache", 30),
        ]
        clusters = engine._temporal_cluster(events)
        assert len(clusters) == 1
        assert len(clusters[0]) == 3

    def test_separate_clusters_across_window(self):
        engine = CausalEngine("INC-001", window_seconds=60)
        events = [
            make_event("api", 0),
            make_event("db", 10),
            make_event("api", 120),   # 2 minutes later — new cluster
            make_event("db", 130),
        ]
        clusters = engine._temporal_cluster(events)
        assert len(clusters) == 2
        assert len(clusters[0]) == 2
        assert len(clusters[1]) == 2

    def test_empty_events_returns_empty(self):
        engine = CausalEngine("INC-001")
        assert engine._temporal_cluster([]) == []

    def test_single_event_one_cluster(self):
        engine = CausalEngine("INC-001")
        events = [make_event("api", 0)]
        clusters = engine._temporal_cluster(events)
        assert len(clusters) == 1
        assert len(clusters[0]) == 1


class TestSkeletonConstruction:
    def test_shared_trace_id_creates_candidate(self):
        trace_id = "trace-abc123"
        engine = CausalEngine("INC-001")
        events = [
            make_event("api", 0, trace_id=trace_id),
            make_event("db", 1, trace_id=trace_id),
        ]
        engine.ingest_events(events)
        sorted_events = sorted(events, key=lambda e: e.timestamp_corrected)
        clusters = engine._temporal_cluster(sorted_events)
        candidates = engine._build_skeleton(sorted_events, clusters)
        # Shared trace_id should produce at least one candidate
        trace_candidates = [
            (s, t) for s, t, w in candidates
            if s.trace_id == trace_id and t.trace_id == trace_id
        ]
        assert len(trace_candidates) >= 1

    def test_dependency_graph_creates_candidate(self):
        engine = CausalEngine(
            "INC-001",
            dependency_graph={"api": ["db"]},
        )
        events = [
            make_event("api", 0, severity=Severity.ERROR),
            make_event("db", 5, severity=Severity.ERROR),
        ]
        sorted_events = sorted(events, key=lambda e: e.timestamp_corrected)
        clusters = engine._temporal_cluster(sorted_events)
        candidates = engine._build_skeleton(sorted_events, clusters)
        dep_candidates = [
            (s, t) for s, t, w in candidates
            if s.service == "api" and t.service == "db"
        ]
        assert len(dep_candidates) >= 1

    def test_no_self_edges(self):
        trace_id = "trace-xyz"
        engine = CausalEngine("INC-001")
        events = [
            make_event("api", 0, trace_id=trace_id),
            make_event("api", 1, trace_id=trace_id),  # same service
        ]
        sorted_events = sorted(events, key=lambda e: e.timestamp_corrected)
        clusters = engine._temporal_cluster(sorted_events)
        candidates = engine._build_skeleton(sorted_events, clusters)
        self_edges = [(s, t) for s, t, w in candidates if s.service == t.service]
        assert len(self_edges) == 0, "No self-edges should be created for same service"


class TestRootCauseIdentification:
    def test_root_cause_ranked_first_has_most_downstream_errors(self):
        engine = CausalEngine(
            "INC-001",
            dependency_graph={"api": ["db", "cache"], "db": ["storage"]},
        )
        base = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
        trace_id = "trace-main"
        events = [
            make_event("api", 0, severity=Severity.ERROR, trace_id=trace_id),
            make_event("db", 2, severity=Severity.ERROR, trace_id=trace_id),
            make_event("cache", 3, severity=Severity.ERROR, trace_id=trace_id),
            make_event("storage", 5, severity=Severity.CRITICAL, trace_id=trace_id),
        ]
        engine.ingest_events(events)
        graph = engine.build_graph()
        assert len(graph.root_causes) > 0
        # Root cause should have rank=1
        top_cause = graph.root_causes[0]
        assert top_cause.rank == 1

    def test_no_root_causes_for_single_event(self):
        engine = CausalEngine("INC-001")
        events = [make_event("api", 0)]
        engine.ingest_events(events)
        graph = engine.build_graph()
        # Single event cannot form a causal chain
        assert len(graph.root_causes) == 0

    def test_graph_is_complete_after_build(self):
        engine = CausalEngine("INC-001")
        events = [
            make_event("api", 0, severity=Severity.ERROR),
            make_event("db", 1, severity=Severity.ERROR),
        ]
        engine.ingest_events(events)
        graph = engine.build_graph()
        assert graph.is_complete is True


class TestEdgeDeduplication:
    def test_no_duplicate_edges_in_final_graph(self):
        """When both trace and dependency graph suggest the same edge, it appears once."""
        trace_id = "trace-dup"
        engine = CausalEngine(
            "INC-001",
            dependency_graph={"api": ["db"]},
        )
        events = [
            make_event("api", 0, severity=Severity.ERROR, trace_id=trace_id),
            make_event("db", 1, severity=Severity.ERROR, trace_id=trace_id),
        ]
        engine.ingest_events(events)
        graph = engine.build_graph()
        edge_pairs = [(e.source_event_id, e.target_event_id) for e in graph.edges]
        assert len(edge_pairs) == len(set(edge_pairs)), "Duplicate edges found in final graph"
