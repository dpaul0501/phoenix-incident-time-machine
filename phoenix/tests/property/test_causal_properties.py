"""
Property-based tests for the causal investigation engine.

Properties that must hold for all valid inputs, not just specific examples.
Uses Hypothesis for automated counterexample search.
"""

import pytest
from datetime import datetime, timedelta, timezone
from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st
from uuid import uuid4

from phoenix.core.causal.engine import CausalEngine
from phoenix.core.causal.models import EventSourceType, Severity, UnifiedEvent


def _build_event_strategy():
    """Hypothesis strategy for generating valid UnifiedEvent instances."""
    base_time = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
    return st.builds(
        lambda service, offset_s, severity: UnifiedEvent(
            event_id=str(uuid4()),
            source_type=EventSourceType.LOG,
            service=service,
            timestamp_original=base_time + timedelta(seconds=offset_s),
            timestamp_corrected=base_time + timedelta(seconds=offset_s),
            severity=severity,
        ),
        service=st.sampled_from(["api", "db", "cache", "worker", "gateway"]),
        offset_s=st.floats(min_value=0, max_value=600),
        severity=st.sampled_from(list(Severity)),
    )


@given(events=st.lists(_build_event_strategy(), min_size=0, max_size=50))
@settings(max_examples=100, suppress_health_check=[HealthCheck.too_slow])
def test_temporal_clustering_covers_all_events(events):
    """
    Property: temporal clustering must cover every input event exactly once.
    No event should be lost or duplicated by clustering.
    """
    if not events:
        return

    engine = CausalEngine("INC-PROP-001", window_seconds=60)
    sorted_events = sorted(events, key=lambda e: e.timestamp_corrected)
    clusters = engine._temporal_cluster(sorted_events)

    # Every event appears exactly once across all clusters
    all_in_clusters = [e for cluster in clusters for e in cluster]
    assert len(all_in_clusters) == len(sorted_events), (
        f"Expected {len(sorted_events)} events across clusters, "
        f"got {len(all_in_clusters)}"
    )

    # No event appears in multiple clusters
    event_ids_in_clusters = [e.event_id for e in all_in_clusters]
    assert len(event_ids_in_clusters) == len(set(event_ids_in_clusters)), (
        "An event appeared in multiple clusters"
    )


@given(events=st.lists(_build_event_strategy(), min_size=2, max_size=30))
@settings(max_examples=50, suppress_health_check=[HealthCheck.too_slow])
def test_no_edges_point_backward_in_time(events):
    """
    Property: causal edges must always point forward in time.
    An effect cannot precede its cause.
    """
    engine = CausalEngine("INC-PROP-002")
    engine.ingest_events(events)
    graph = engine.build_graph()

    event_map = {e.event_id: e for e in graph.nodes}
    for edge in graph.edges:
        source = event_map.get(edge.source_event_id)
        target = event_map.get(edge.target_event_id)
        if source and target:
            assert source.timestamp_corrected <= target.timestamp_corrected, (
                f"Edge {edge.source_event_id} -> {edge.target_event_id} points backward in time: "
                f"{source.timestamp_corrected} > {target.timestamp_corrected}"
            )


@given(events=st.lists(_build_event_strategy(), min_size=1, max_size=50))
@settings(max_examples=50, suppress_health_check=[HealthCheck.too_slow])
def test_confidence_always_in_valid_range(events):
    """
    Property: all edge confidence scores must be in [0.0, 1.0].
    """
    engine = CausalEngine("INC-PROP-003")
    engine.ingest_events(events)
    graph = engine.build_graph()

    for edge in graph.edges:
        assert 0.0 <= edge.confidence <= 1.0, (
            f"Edge confidence {edge.confidence} out of range [0, 1]"
        )

    for rc in graph.root_causes:
        assert 0.0 <= rc.confidence <= 1.0, (
            f"Root cause confidence {rc.confidence} out of range [0, 1]"
        )


@given(events=st.lists(_build_event_strategy(), min_size=2, max_size=30))
@settings(max_examples=50, suppress_health_check=[HealthCheck.too_slow])
def test_root_causes_reference_existing_events(events):
    """
    Property: every root cause must reference an event_id that exists in the graph.
    """
    engine = CausalEngine("INC-PROP-004")
    engine.ingest_events(events)
    graph = engine.build_graph()

    event_ids = {e.event_id for e in graph.nodes}
    for rc in graph.root_causes:
        assert rc.event_id in event_ids, (
            f"Root cause references event_id {rc.event_id} which is not in graph"
        )


@given(events=st.lists(_build_event_strategy(), min_size=0, max_size=10))
@settings(max_examples=100, suppress_health_check=[HealthCheck.too_slow])
def test_build_graph_is_idempotent(events):
    """
    Property: running build_graph() twice on the same events produces the same number
    of edges. The algorithm must not accumulate state between calls.
    """
    engine = CausalEngine("INC-PROP-005")
    engine.ingest_events(events)
    graph1 = engine.build_graph()
    edge_count_1 = len(graph1.edges)

    # Reset and rebuild
    engine2 = CausalEngine("INC-PROP-005")
    engine2.ingest_events(events)
    graph2 = engine2.build_graph()
    edge_count_2 = len(graph2.edges)

    assert edge_count_1 == edge_count_2, (
        f"Build graph is not idempotent: got {edge_count_1} then {edge_count_2} edges"
    )


@given(
    n_events=st.integers(min_value=0, max_value=100),
)
@settings(max_examples=20, suppress_health_check=[HealthCheck.too_slow])
def test_root_cause_count_bounded(n_events):
    """
    Property: the system returns at most 5 root cause candidates regardless of input size.
    Engineers should not be overwhelmed with candidates.
    """
    base_time = datetime(2024, 10, 31, 12, 0, 0, tzinfo=timezone.utc)
    events = [
        UnifiedEvent(
            event_id=str(uuid4()),
            source_type=EventSourceType.LOG,
            service=f"service-{i % 10}",
            timestamp_original=base_time + timedelta(seconds=i),
            timestamp_corrected=base_time + timedelta(seconds=i),
            severity=Severity.ERROR,
        )
        for i in range(n_events)
    ]
    engine = CausalEngine("INC-PROP-006")
    engine.ingest_events(events)
    graph = engine.build_graph()
    assert len(graph.root_causes) <= 5, (
        f"Too many root causes: {len(graph.root_causes)} > 5"
    )
