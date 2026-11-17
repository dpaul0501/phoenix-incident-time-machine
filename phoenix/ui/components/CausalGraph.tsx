'use client'

import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import { type GraphNode, type GraphEdge } from '@/lib/demo'

const SEV: Record<string, string> = {
  INFO:     '#44445a',
  WARN:     '#c97d1a',
  ERROR:    '#e8395a',
  CRITICAL: '#e8395a',
}

const SRC_ICON: Record<string, string> = {
  LOG:         '≡',
  METRIC:      '∿',
  TRACE:       '◎',
  DEPLOY:      '▲',
  ALERT:       '◉',
  CODE_CHANGE: '{}',
}

interface Props {
  nodes: GraphNode[]
  edges: GraphEdge[]
  onSelect?: (n: GraphNode | null) => void
}

export function CausalGraph({ nodes, edges, onSelect }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [selId, setSelId] = useState<string | null>(null)

  useEffect(() => {
    if (!svgRef.current || !nodes.length) return

    const el = svgRef.current
    const W  = el.clientWidth  || 700
    const H  = el.clientHeight || 440
    const svg = d3.select(el)
    svg.selectAll('*').remove()

    const defs = svg.append('defs')

    // Arrow for normal edges
    defs.append('marker').attr('id', 'arr').attr('viewBox', '0 -3 6 6')
      .attr('refX', 20).attr('markerWidth', 4).attr('markerHeight', 4).attr('orient', 'auto')
      .append('path').attr('d', 'M0,-3L6,0L0,3').attr('fill', 'var(--line-2)')

    // Arrow for root-cause edges
    defs.append('marker').attr('id', 'arr-root').attr('viewBox', '0 -3 6 6')
      .attr('refX', 25).attr('markerWidth', 4).attr('markerHeight', 4).attr('orient', 'auto')
      .append('path').attr('d', 'M0,-3L6,0L0,3').attr('fill', 'var(--fire)')

    // Glow filter
    const f = defs.append('filter').attr('id', 'glow').attr('x', '-60%').attr('y', '-60%').attr('width', '220%').attr('height', '220%')
    f.append('feGaussianBlur').attr('stdDeviation', '5').attr('result', 'blur')
    const m = f.append('feMerge')
    m.append('feMergeNode').attr('in', 'blur')
    m.append('feMergeNode').attr('in', 'SourceGraphic')

    const g = svg.append('g')
    svg.call(
      d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.25, 4])
        .on('zoom', e => g.attr('transform', e.transform))
    )

    const nodeMap = new Map(nodes.map(n => [n.id, { ...n }]))
    const links   = edges
      .filter(e => nodeMap.has(e.source) && nodeMap.has(e.target))
      .map(e => ({ ...e }))

    const sim = d3.forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force('link',   d3.forceLink(links).id((d: any) => d.id).distance(140).strength(0.5))
      .force('charge', d3.forceManyBody().strength(-600))
      .force('center', d3.forceCenter(W / 2, H / 2))
      .force('coll',   d3.forceCollide(42))

    // Edges
    const link = g.append('g').selectAll('line').data(links).join('line')
      .attr('stroke', (d: any) => {
        const src = typeof d.source === 'object' ? d.source.id : d.source
        return nodeMap.get(src)?.isRootCause ? 'var(--fire)' : 'var(--line-2)'
      })
      .attr('stroke-width', (d: any) => Math.max(1, d.confidence * 3))
      .attr('stroke-opacity', (d: any) => 0.35 + d.confidence * 0.5)
      .attr('marker-end', (d: any) => {
        const src = typeof d.source === 'object' ? d.source.id : d.source
        return nodeMap.get(src)?.isRootCause ? 'url(#arr-root)' : 'url(#arr)'
      })

    // Confidence % on edges
    const edgeLbl = g.append('g').selectAll('text').data(links).join('text')
      .attr('font-size', '8')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('fill', 'var(--ink-3)')
      .attr('text-anchor', 'middle')
      .text((d: any) => `${Math.round(d.confidence * 100)}%`)

    // Node groups
    const ng = g.append('g')
      .selectAll<SVGGElement, GraphNode>('g')
      .data(nodes).join('g')
      .style('cursor', 'pointer')
      .call(
        d3.drag<SVGGElement, GraphNode>()
          .on('start', (e, d: any) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y })
          .on('drag',  (e, d: any) => { d.fx = e.x; d.fy = e.y })
          .on('end',   (e, d: any) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null })
      )
      .on('click', (_, d) => {
        setSelId(prev => {
          const next = prev === d.id ? null : d.id
          onSelect?.(next ? d : null)
          return next
        })
      })

    // Outer ring (glow for root cause)
    ng.filter(d => d.isRootCause)
      .append('circle')
      .attr('r', 30)
      .attr('fill', 'var(--fire-muted)')
      .attr('stroke', 'var(--fire)')
      .attr('stroke-width', 1.5)
      .attr('filter', 'url(#glow)')

    // Node body
    ng.append('circle')
      .attr('r', d => d.isRootCause ? 18 : 12)
      .attr('fill', 'var(--panel)')
      .attr('stroke', d => d.isRootCause ? 'var(--fire)' : SEV[d.severity])
      .attr('stroke-width', d => d.isRootCause ? 2 : 1.5)

    // Icon
    ng.append('text')
      .attr('text-anchor', 'middle').attr('dominant-baseline', 'central')
      .attr('font-size', d => d.isRootCause ? '10' : '8')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('fill', d => d.isRootCause ? 'var(--fire)' : SEV[d.severity])
      .text(d => SRC_ICON[d.sourceType] ?? '·')

    // Service name below
    ng.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', d => d.isRootCause ? 30 : 20)
      .attr('font-size', '8.5')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('fill', 'var(--ink-3)')
      .text(d => d.service.replace('-service', ''))

    sim.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x).attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x).attr('y2', (d: any) => d.target.y)
      edgeLbl
        .attr('x', (d: any) => (d.source.x + d.target.x) / 2)
        .attr('y', (d: any) => (d.source.y + d.target.y) / 2 - 5)
      ng.attr('transform', (d: any) => `translate(${d.x},${d.y})`)
    })

    return () => { sim.stop() }
  }, [nodes, edges, onSelect])

  return (
    <div className="relative w-full h-full dot-grid">
      <svg ref={svgRef} className="w-full h-full" />
      {!nodes.length && (
        <div className="absolute inset-0 flex items-center justify-center text-ink3 text-sm">
          No causal data loaded
        </div>
      )}
    </div>
  )
}
