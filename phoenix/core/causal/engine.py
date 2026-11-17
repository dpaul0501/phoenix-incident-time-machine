"""
Causal investigation engine.

Takes a stream of normalized UnifiedEvents and builds an IncidentGraph
using a three-phase algorithm:
1. Temporal clustering — group events by time window
2. Structural causal discovery — PC algorithm skeleton
3. LLM-augmented edge scoring — plausibility weighting
"""

from __future__ import annotations

import logging
from collections import defaultdict
from datetime import datetime, timedelta
from itertools import combinations
from typing import Optional

import networkx as nx

from .clock_skew import SkewCorrector
from .models import (
    CausalAlgorithm,
    CausalEdge,
    IncidentGraph,
    RootCause,
    Severity,
    UnifiedEvent,
)

logger = logging.getLogger(__name__)

# Events within this window are candidates for causal relationships
DEFAULT_WINDOW_SECONDS = 60
# Minimum edge confidence to include in the graph
MIN_CONFIDENCE_THRESHOLD = 0.15
# Weight of LLM score vs. statistical score in final confidence
LLM_WEIGHT = 0.40
STATISTICAL_WEIGHT = 0.60


class CausalEngine:
    """
    Builds and maintains the causal graph for an incident.

    Thread-safety: not thread-safe. Use one instance per incident
    and serialize access if running in async context.
    """

    def __init__(
        self,
        incident_id: str,
        llm_scorer: Optional["LLMEdgeScorer"] = None,
        window_seconds: int = DEFAULT_WINDOW_SECONDS,
        dependency_graph: Optional[dict[str, list[str]]] = None,
    ) -> None:
        self.incident_id = incident_id
        self.llm_scorer = llm_scorer
        self.window_seconds = window_seconds
        # Maps service -> list of downstream services it calls
        self.dependency_graph: dict[str, list[str]] = dependency_graph or {}
        self._graph = IncidentGraph(incident_id=incident_id)

    @property
    def graph(self) -> IncidentGraph:
        return self._graph

    def ingest_events(self, events: list[UnifiedEvent]) -> None:
        """Add events to the graph. Deduplicates by event_id."""
        existing_ids = {n.event_id for n in self._graph.nodes}
        new_events = [e for e in events if e.event_id not in existing_ids]
        self._graph.nodes.extend(new_events)
        self._graph.updated_at = datetime.utcnow()
        logger.info(
            "Ingested %d new events for incident %s (total: %d)",
            len(new_events), self.incident_id, len(self._graph.nodes)
        )

    def build_graph(self) -> IncidentGraph:
        """
        Run the full causal discovery pipeline on ingested events.
        Returns the updated IncidentGraph.
        """
        logger.info("Starting causal graph construction for %s", self.incident_id)
        events = sorted(self._graph.nodes, key=lambda e: e.timestamp_corrected)

        if len(events) < 2:
            logger.warning("Fewer than 2 events — cannot build causal graph")
            return self._graph

        # Phase 1: Temporal clustering
        clusters = self._temporal_cluster(events)
        logger.info("Phase 1: %d temporal clusters from %d events", len(clusters), len(events))

        # Phase 2: Skeleton construction (candidate edges)
        candidate_edges = self._build_skeleton(events, clusters)
        logger.info("Phase 2: %d candidate edges", len(candidate_edges))

        # Phase 3: Score and filter edges
        scored_edges = self._score_edges(candidate_edges, events)
        final_edges = [e for e in scored_edges if e.confidence >= MIN_CONFIDENCE_THRESHOLD]
        logger.info(
            "Phase 3: %d edges after scoring (min confidence %.2f)",
            len(final_edges), MIN_CONFIDENCE_THRESHOLD
        )

        self._graph.edges = final_edges

        # Phase 4: Identify root causes
        self._graph.root_causes = self._identify_root_causes(events, final_edges)
        self._graph.is_complete = True
        self._graph.updated_at = datetime.utcnow()

        logger.info(
            "Graph complete: %d nodes, %d edges, %d root cause candidates",
            len(self._graph.nodes), len(final_edges), len(self._graph.root_causes)
        )
        return self._graph

    def _temporal_cluster(
        self, events: list[UnifiedEvent]
    ) -> list[list[UnifiedEvent]]:
        """
        Group events into sliding time windows.
        Events within window_seconds of each other are in the same cluster.
        """
        if not events:
            return []

        clusters: list[list[UnifiedEvent]] = []
        current_cluster: list[UnifiedEvent] = [events[0]]
        window = timedelta(seconds=self.window_seconds)

        for event in events[1:]:
            cluster_start = current_cluster[0].timestamp_corrected
            if event.timestamp_corrected - cluster_start <= window:
                current_cluster.append(event)
            else:
                clusters.append(current_cluster)
                current_cluster = [event]

        if current_cluster:
            clusters.append(current_cluster)

        return clusters

    def _build_skeleton(
        self,
        events: list[UnifiedEvent],
        clusters: list[list[UnifiedEvent]],
    ) -> list[tuple[UnifiedEvent, UnifiedEvent, float]]:
        """
        Build candidate (source, target, initial_weight) tuples.
        Uses three heuristics to identify candidates:
        1. Shared trace_id (happens-before in a request chain)
        2. Service dependency graph (known call relationships)
        3. Temporal proximity with same severity spike
        """
        candidates: list[tuple[UnifiedEvent, UnifiedEvent, float]] = []
        event_by_id = {e.event_id: e for e in events}

        # Heuristic 1: Shared trace_id — strong causal signal
        trace_groups: dict[str, list[UnifiedEvent]] = defaultdict(list)
        for event in events:
            if event.trace_id:
                trace_groups[event.trace_id].append(event)

        for trace_id, trace_events in trace_groups.items():
            sorted_trace = sorted(trace_events, key=lambda e: e.timestamp_corrected)
            for i, source in enumerate(sorted_trace[:-1]):
                target = sorted_trace[i + 1]
                if source.service != target.service:
                    candidates.append((source, target, 0.75))

        # Heuristic 2: Service dependency graph
        for event in events:
            downstream_services = self.dependency_graph.get(event.service, [])
            for other_event in events:
                if (
                    other_event.service in downstream_services
                    and other_event.timestamp_corrected > event.timestamp_corrected
                    and (other_event.timestamp_corrected - event.timestamp_corrected)
                    <= timedelta(seconds=self.window_seconds)
                    and other_event.severity in (Severity.ERROR, Severity.CRITICAL)
                ):
                    candidates.append((event, other_event, 0.55))

        # Heuristic 3: Temporal proximity of error spikes
        error_events = [
            e for e in events
            if e.severity in (Severity.ERROR, Severity.CRITICAL)
        ]
        for cluster in clusters:
            cluster_errors = [e for e in cluster if e in error_events]
            if len(cluster_errors) >= 2:
                for i, source in enumerate(cluster_errors[:-1]):
                    target = cluster_errors[i + 1]
                    if source.service != target.service:
                        # Lower initial weight — purely temporal, not mechanistic
                        candidates.append((source, target, 0.30))

        return candidates

    def _score_edges(
        self,
        candidates: list[tuple[UnifiedEvent, UnifiedEvent, float]],
        all_events: list[UnifiedEvent],
    ) -> list[CausalEdge]:
        """
        Score candidate edges. Final confidence = weighted average of
        statistical score (from heuristics) and LLM plausibility score.
        Deduplicates candidates by (source_id, target_id), keeping max weight.
        """
        # Deduplicate: for each (source, target) pair, keep the highest initial weight
        best: dict[tuple[str, str], tuple[UnifiedEvent, UnifiedEvent, float]] = {}
        for source, target, weight in candidates:
            key = (source.event_id, target.event_id)
            if key not in best or weight > best[key][2]:
                best[key] = (source, target, weight)

        edges: list[CausalEdge] = []
        for (source_id, target_id), (source, target, stat_score) in best.items():
            lag_ms = (
                target.timestamp_corrected - source.timestamp_corrected
            ).total_seconds() * 1000

            # LLM scoring (if scorer is available, otherwise use statistical only)
            if self.llm_scorer:
                llm_score = self.llm_scorer.score(source, target)
                confidence = LLM_WEIGHT * llm_score + STATISTICAL_WEIGHT * stat_score
                mechanism = self.llm_scorer.explain(source, target)
                algorithm = CausalAlgorithm.LLM_INFERRED
            else:
                confidence = stat_score
                mechanism = self._infer_mechanism(source, target)
                algorithm = CausalAlgorithm.PC

            edges.append(CausalEdge(
                source_event_id=source_id,
                target_event_id=target_id,
                confidence=min(confidence, 1.0),
                causal_mechanism=mechanism,
                evidence=[source_id, target_id],
                algorithm=algorithm,
                lag_ms=lag_ms,
            ))

        return edges

    def _infer_mechanism(self, source: UnifiedEvent, target: UnifiedEvent) -> str:
        """
        Generate a simple causal mechanism description without LLM.
        Used as fallback when no LLM scorer is available.
        """
        lag_s = (
            target.timestamp_corrected - source.timestamp_corrected
        ).total_seconds()
        return (
            f"{source.service} ({source.source_type.value}) preceded "
            f"{target.service} ({target.source_type.value}) by {lag_s:.1f}s. "
            f"Services are {'directly connected' if target.service in self.dependency_graph.get(source.service, []) else 'temporally correlated'}."
        )

    def _identify_root_causes(
        self,
        events: list[UnifiedEvent],
        edges: list[CausalEdge],
    ) -> list[RootCause]:
        """
        Identify root cause candidates using graph centrality.

        Root causes are nodes with:
        - High out-degree (many things happen after them)
        - Low in-degree (few things precede them)
        - High confidence on their outgoing edges
        - Near the beginning of the incident window
        """
        G = nx.DiGraph()
        for event in events:
            G.add_node(event.event_id, event=event)
        for edge in edges:
            G.add_edge(edge.source_event_id, edge.target_event_id,
                       confidence=edge.confidence)

        # Score each node: out_degree_weighted - in_degree_weighted
        candidates: list[tuple[UnifiedEvent, float]] = []
        for event in events:
            if event.event_id not in G:
                continue
            out_weight = sum(
                data.get("confidence", 0.0)
                for _, _, data in G.out_edges(event.event_id, data=True)
            )
            in_weight = sum(
                data.get("confidence", 0.0)
                for _, _, data in G.in_edges(event.event_id, data=True)
            )
            # Prefer ERROR/CRITICAL events
            severity_bonus = 0.2 if event.severity in (Severity.ERROR, Severity.CRITICAL) else 0.0
            score = out_weight - in_weight + severity_bonus
            if score > 0:
                candidates.append((event, score))

        # Normalize scores to [0, 1]
        if not candidates:
            return []

        max_score = max(score for _, score in candidates)
        if max_score == 0:
            return []

        root_causes = []
        for rank, (event, score) in enumerate(
            sorted(candidates, key=lambda x: -x[1])[:5], start=1
        ):
            downstream = list(nx.descendants(G, event.event_id))
            affected_services = list({
                events_by_id[eid].service
                for eid in downstream
                if (events_by_id := {e.event_id: e for e in events}).get(eid)
            })
            root_causes.append(RootCause(
                rank=rank,
                event_id=event.event_id,
                confidence=min(score / max_score, 1.0),
                description=(
                    f"{event.service} {event.source_type.value.lower()} at "
                    f"{event.timestamp_corrected.isoformat()} — "
                    f"{event.payload.get('message', 'no message')[:200]}"
                ),
                causal_chain_length=len(downstream),
                blast_radius=affected_services,
                falsification_evidence=[],
            ))

        return root_causes
