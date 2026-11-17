'use client'

import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import { type GraphNode, type GraphEdge } from '@/lib/demo'

const SEV_COLOR: Record<string, string> = {
  INFO:     '#55556a',
  WARN:     '#d97706',
  ERROR:    '#e83a5a',
  CRITICAL: '#e83a5a',
}

interface Props {
  nodes: GraphNode[]
  edges: GraphEdge[]
  onSelect?: (node: GraphNode | null) => void
}

export function CausalGraph({ nodes, edges, onSelect }: Props) {
  const svgRef  = useRef<SVGSVGElement>(null)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return

    const el     = svgRef.current
    const width  = el.clientWidth  || 760
    const height = el.clientHeight || 440
    const svg    = d3.select(el)

    svg.selectAll('*').remove()

    const defs = svg.append('defs')

    // Arrow marker
    defs.append('marker')
      .attr('id', 'arrow')
      .attr('viewBox', '0 -4 8 8')
      .attr('refX', 22)
      .attr('refY', 0)
      .attr('markerWidth', 5)
      .attr('markerHeight', 5)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-4L8,0L0,4')
      .attr('fill', '#2a2a3a')

    defs.append('marker')
      .attr('id', 'arrow-root')
      .attr('viewBox', '0 -4 8 8')
      .attr('refX', 26)
      .attr('refY', 0)
      .attr('markerWidth', 5)
      .attr('markerHeight', 5)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-4L8,0L0,4')
      .attr('fill', '#e8622a')

    // Glow filter for root cause
    const filter = defs.append('filter').attr('id', 'glow').attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%')
    filter.append('feGaussianBlur').attr('stdDeviation', '4').attr('result', 'blur')
    const feMerge = filter.append('feMerge')
    feMerge.append('feMergeNode').attr('in', 'blur')
    feMerge.append('feMergeNode').attr('in', 'SourceGraphic')

    const g = svg.append('g')

    svg.call(
      d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.3, 3])
        .on('zoom', e => g.attr('transform', e.transform))
    )

    const nodeMap = new Map(nodes.map(n => [n.id, { ...n }]))
    const links = edges
      .filter(e => nodeMap.has(e.source) && nodeMap.has(e.target))
      .map(e => ({ ...e }))

    const sim = d3.forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force('link',      d3.forceLink(links).id((d: any) => d.id).distance(130).strength(0.6))
      .force('charge',    d3.forceManyBody().strength(-500))
      .force('center',    d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide(36))

    const link = g.append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', (d: any) => {
        const sourceNode = nodeMap.get(typeof d.source === 'object' ? d.source.id : d.source)
        return sourceNode?.isRootCause ? '#e8622a' : '#2a2a3a'
      })
      .attr('stroke-width', (d: any) => Math.max(1, d.confidence * 3.5))
      .attr('stroke-opacity', (d: any) => 0.4 + d.confidence * 0.5)
      .attr('marker-end', (d: any) => {
        const sourceNode = nodeMap.get(typeof d.source === 'object' ? d.source.id : d.source)
        return sourceNode?.isRootCause ? 'url(#arrow-root)' : 'url(#arrow)'
      })

    const nodeG = g.append('g')
      .selectAll<SVGGElement, GraphNode>('g')
      .data(nodes)
      .join('g')
      .style('cursor', 'pointer')
      .call(
        d3.drag<SVGGElement, GraphNode>()
          .on('start', (e, d: any) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y })
          .on('drag',  (e, d: any) => { d.fx = e.x; d.fy = e.y })
          .on('end',   (e, d: any) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null })
      )
      .on('click', (_, d) => {
        setSelected(prev => {
          const next = prev === d.id ? null : d.id
          onSelect?.(next ? d : null)
          return next
        })
      })

    // Node ring
    nodeG.append('circle')
      .attr('r',    d => d.isRootCause ? 22 : 13)
      .attr('fill', d => d.isRootCause ? 'rgba(232,98,42,0.1)' : 'var(--surface)')
      .attr('stroke',       d => d.isRootCause ? '#e8622a' : SEV_COLOR[d.severity])
      .attr('stroke-width', d => d.isRootCause ? 2 : 1.5)
      .attr('filter',       d => d.isRootCause ? 'url(#glow)' : null)

    // Icon text
    nodeG.append('text')
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'central')
      .attr('font-size', d => d.isRootCause ? '13px' : '9px')
      .attr('fill',      d => d.isRootCause ? '#e8622a' : SEV_COLOR[d.severity])
      .text(d => {
        if (d.isRootCause) return '◆'
        const icons: Record<string, string> = { LOG: '≡', METRIC: '~', TRACE: '◦', DEPLOY: '▲', ALERT: '!', CODE_CHANGE: '#' }
        return icons[d.sourceType] ?? '·'
      })

    // Service label below
    nodeG.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', d => d.isRootCause ? 32 : 22)
      .attr('font-size', '8.5px')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('fill', '#55556a')
      .text(d => d.service.replace(/-service$/, ''))

    sim.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y)
      nodeG.attr('transform', (d: any) => `translate(${d.x},${d.y})`)
    })

    return () => { sim.stop() }
  }, [nodes, edges, onSelect])

  return (
    <div className="relative w-full h-full bg-bg rounded-lg overflow-hidden">
      {nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-text3 text-sm">
          No causal data
        </div>
      )}
      <svg ref={svgRef} className="w-full h-full" />
      <div className="absolute bottom-3 right-3 flex gap-3 text-[10px] text-text3 mono select-none">
        <span>drag nodes</span>
        <span>scroll to zoom</span>
        <span>click to inspect</span>
      </div>
    </div>
  )
}
