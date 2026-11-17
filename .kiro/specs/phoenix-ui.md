# Spec: PHOENIX UI — Incident Time Machine Interface

## Overview

The PHOENIX UI is a Next.js application that gives incident responders a visual workspace for incident reconstruction. It features an interactive causal graph, a time-scrubbing timeline, a simulation control panel, and a repair workbench.

## Pages

### /incidents — Incident Dashboard
Lists all incidents with status, severity, MTTR estimate, and current investigation stage.

### /incidents/[id] — Incident Workspace (primary view)
The main investigation interface. Split into four panels:
1. **Timeline Panel** (top): Horizontal timeline showing all events, color-coded by source type. Scrub to any point in time.
2. **Causal Graph Panel** (center-left): Interactive D3.js force-directed graph. Nodes are events, edges are causal relationships.
3. **Evidence Panel** (center-right): Details for the selected node or edge. Shows raw log entries, metrics charts, code diffs.
4. **Hypothesis Panel** (bottom): Active hypotheses with confidence scores. Each has "Test in Sandbox" and "Generate Fix" actions.

### /incidents/[id]/simulation — Simulation Control Room
Shows active sandbox runs. Play/pause/step controls. Side-by-side outcome comparison for multiple patch candidates.

### /incidents/[id]/repair — Repair Workbench
Shows ranked patch candidates with diffs. Contract verification status for each. "Deploy to Staging" action.

### /incidents/[id]/report — Postmortem Generator
Editable incident report. AI-drafted sections. Timeline of events embedded. Export to Markdown, PDF, or Notion.

## Key UI Components

### TimelineViewer
- Horizontal scrubber with event markers
- Zoom levels: 1min, 5min, 1hr, 6hr, 24hr
- Event types shown as color-coded lanes (logs, metrics, deploys, traces)
- "Incident window" highlighted in red
- Clock skew indicators shown as fuzzy event boundaries

### CausalGraph
- D3.js force-directed layout
- Node size proportional to blast radius impact
- Edge thickness proportional to confidence
- Root cause nodes highlighted with phoenix flame icon 🔥
- Click node: show event detail in Evidence Panel
- Click edge: show causal reasoning chain
- "What if?" mode: Ctrl+click any node to toggle counterfactual removal

### PatchDiff
- Side-by-side diff view
- Lines changed highlighted with risk annotation (green = safe, yellow = caution, red = high risk)
- Contract status badge per patch
- Simulation outcome summary (error rate before/after)

### AgentStatus
- Shows all four agents (Investigator, Repairer, Simulator, Verifier) as animated cards
- Current task description per agent
- Progress indicator
- Communication log between agents (expandable)

## Design System

- **Theme**: Dark-first. Background: `#0a0a0f` (near black). Surface: `#12121a`.
- **Accent**: Electric orange `#ff6b2b` (phoenix fire) for primary actions and root cause highlights
- **Secondary accent**: Deep teal `#00d4aa` for safe/verified states
- **Error**: `#ff3366` for active failures
- **Typography**: JetBrains Mono for all code/timestamps, Inter for prose
- **Motion**: Smooth transitions (200ms ease-out). Graph nodes animate on data updates.

## Interaction Patterns

- Timeline scrubbing updates the causal graph in real-time (shows graph state at that moment)
- Selecting a root cause node auto-scrolls the timeline to its timestamp
- "Replay" button plays back events in the graph with animated edge activations
- Keyboard shortcuts: `Space` = play/pause replay, `←/→` = step events, `R` = reset view, `H` = toggle hypothesis panel
