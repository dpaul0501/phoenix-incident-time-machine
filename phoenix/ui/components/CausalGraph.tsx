/**
 * CausalGraph — Interactive D3.js force-directed causal graph.
 *
 * Shows events as nodes and causal relationships as directed edges.
 * Root cause nodes are highlighted with the phoenix flame icon.
 * Supports:
 * - Click node: show event detail
 * - Ctrl+click node: toggle counterfactual removal
 * - Zoom/pan
 * - Animated edge traversal during replay
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'

interface GraphNode {
  id: string
  service: string
  sourceType: string
  timestamp: string
  severity: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL'
  isRootCause: boolean
  confidence?: number
  payload?: Record<string, unknown>
}

interface GraphEdge {
  id: string
  source: string
  target: string
  confidence: number
  mechanism: string
  lagMs?: number
}

interface CausalGraphProps {
  nodes: GraphNode[]
  edges: GraphEdge[]
  onNodeSelect?: (node: GraphNode | null) => void
  onCounterfactualToggle?: (nodeId: string, removed: boolean) => void
  replayTimestamp?: string | null
}

const SEVERITY_COLORS: Record<string, string> = {
  INFO: '#6b7280',
  WARN: '#f59e0b',
  ERROR: '#ff3366',
  CRITICAL: '#ff3366',
}

const SOURCE_TYPE_SHAPES: Record<string, string> = {
  LOG: 'circle',
  METRIC: 'rect',
  TRACE: 'diamond',
  DEPLOY: 'triangle',
  ALERT: 'star',
}

export function CausalGraph({
  nodes,
  edges,
  onNodeSelect,
  onCounterfactualToggle,
}: CausalGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [removedNodes, setRemovedNodes] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const width = svgRef.current.clientWidth || 800
    const height = svgRef.current.clientHeight || 500

    // Zoom/pan container
    const g = svg
      .append('g')
      .attr('class', 'graph-container')

    svg.call(
      d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.2, 4])
        .on('zoom', (event) => {
          g.attr('transform', event.transform)
        })
    )

    // Arrow marker for directed edges
    svg.append('defs')
      .selectAll('marker')
      .data(['default', 'root-cause'])
      .join('marker')
      .attr('id', d => `arrow-${d}`)
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 20)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('fill', (d) => d === 'root-cause' ? '#ff6b2b' : '#4b5563')
      .attr('d', 'M0,-5L10,0L0,5')

    // Build D3 link/node arrays
    const nodeMap = new Map(nodes.map(n => [n.id, n]))
    const links = edges
      .filter(e => nodeMap.has(e.source) && nodeMap.has(e.target))
      .map(e => ({
        ...e,
        source: e.source,
        target: e.target,
      }))

    // Force simulation
    const simulation = d3.forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force('link', d3.forceLink(links).id((d: any) => d.id).distance(120).strength(0.5))
      .force('charge', d3.forceManyBody().strength(-400))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide(40))

    // Draw edges
    const link = g.append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('class', 'causal-edge')
      .attr('stroke', (d) => {
        const opacity = Math.round(d.confidence * 255).toString(16).padStart(2, '0')
        return `#4b5563${opacity}`
      })
      .attr('stroke-width', (d) => Math.max(1, d.confidence * 4))
      .attr('marker-end', 'url(#arrow-default)')
      .style('cursor', 'pointer')
      .on('click', (_, d) => {
        // Show edge detail (mechanism)
      })

    // Edge confidence labels
    const edgeLabels = g.append('g')
      .selectAll('text')
      .data(links)
      .join('text')
      .attr('class', 'edge-label mono text-xs fill-gray-500')
      .attr('text-anchor', 'middle')
      .attr('font-size', '9px')
      .attr('fill', '#6b7280')
      .text(d => `${Math.round(d.confidence * 100)}%`)

    // Draw nodes
    const nodeGroup = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .attr('class', 'causal-node')
      .style('cursor', 'pointer')
      .call(
        d3.drag<SVGGElement, GraphNode>()
          .on('start', (event, d: any) => {
            if (!event.active) simulation.alphaTarget(0.3).restart()
            d.fx = d.x
            d.fy = d.y
          })
          .on('drag', (event, d: any) => {
            d.fx = event.x
            d.fy = event.y
          })
          .on('end', (event, d: any) => {
            if (!event.active) simulation.alphaTarget(0)
            d.fx = null
            d.fy = null
          })
      )
      .on('click', (event, d) => {
        if (event.ctrlKey || event.metaKey) {
          // Counterfactual toggle
          const newRemoved = new Set(removedNodes)
          if (newRemoved.has(d.id)) {
            newRemoved.delete(d.id)
            onCounterfactualToggle?.(d.id, false)
          } else {
            newRemoved.add(d.id)
            onCounterfactualToggle?.(d.id, true)
          }
          setRemovedNodes(newRemoved)
        } else {
          setSelectedNodeId(d.id === selectedNodeId ? null : d.id)
          onNodeSelect?.(d.id === selectedNodeId ? null : d)
        }
      })

    // Node circles
    nodeGroup.append('circle')
      .attr('r', (d) => d.isRootCause ? 20 : 12)
      .attr('fill', (d) => {
        if (removedNodes.has(d.id)) return '#2a2a3a'
        if (d.isRootCause) return '#ff6b2b22'
        return '#12121a'
      })
      .attr('stroke', (d) => {
        if (removedNodes.has(d.id)) return '#4b5563'
        if (d.isRootCause) return '#ff6b2b'
        return SEVERITY_COLORS[d.severity] || '#6b7280'
      })
      .attr('stroke-width', (d) => d.isRootCause ? 2.5 : 1.5)
      .attr('filter', (d) => d.isRootCause ? 'url(#fire-glow)' : null)

    // Root cause flame icon
    nodeGroup.filter(d => d.isRootCause)
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'central')
      .attr('font-size', '14px')
      .text('🔥')

    // Service label
    nodeGroup.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', (d) => (d.isRootCause ? 28 : 20))
      .attr('font-size', '9px')
      .attr('fill', '#9ca3af')
      .attr('font-family', 'JetBrains Mono, monospace')
      .text(d => d.service.substring(0, 14))

    // Severity dot
    nodeGroup.filter(d => !d.isRootCause)
      .append('circle')
      .attr('r', 3)
      .attr('fill', d => SEVERITY_COLORS[d.severity] || '#6b7280')

    // Simulation tick updates
    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y)

      edgeLabels
        .attr('x', (d: any) => (d.source.x + d.target.x) / 2)
        .attr('y', (d: any) => (d.source.y + d.target.y) / 2 - 6)

      nodeGroup.attr('transform', (d: any) => `translate(${d.x},${d.y})`)
    })

    return () => {
      simulation.stop()
    }
  }, [nodes, edges, selectedNodeId, removedNodes, onNodeSelect, onCounterfactualToggle])

  return (
    <div className="relative w-full h-full bg-phoenix-bg rounded-lg overflow-hidden border border-phoenix-border">
      {nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-phoenix-muted">
          <div className="text-center">
            <div className="text-4xl mb-3">🔥</div>
            <div className="text-sm">No causal graph yet.</div>
            <div className="text-xs mt-1">Ingest events and trigger graph construction.</div>
          </div>
        </div>
      )}
      <svg
        ref={svgRef}
        className="w-full h-full"
        style={{ minHeight: '400px' }}
      />
      <div className="absolute bottom-3 right-3 text-xs text-phoenix-muted font-mono">
        <span className="mr-3">Click: select</span>
        <span className="mr-3">⌘+Click: counterfactual</span>
        <span>Scroll: zoom</span>
      </div>
    </div>
  )
}
