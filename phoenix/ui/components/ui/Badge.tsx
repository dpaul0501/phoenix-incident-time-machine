import { type Severity } from '@/lib/demo'

const styles: Record<string, string> = {
  CRITICAL: 'bg-[var(--red-dim)] text-red border border-red/20',
  ERROR:    'bg-[var(--red-dim)] text-red border border-red/20',
  WARN:     'bg-amber/10 text-amber border border-amber/20',
  INFO:     'bg-surface2 text-text2 border border-border2',
  RESOLVED:     'bg-[var(--teal-dim)] text-teal border border-teal/20',
  INVESTIGATING:'bg-fire/10 text-fire border border-fire/20',
  IDENTIFIED:   'bg-amber/10 text-amber border border-amber/20',
  MITIGATED:    'bg-blue/10 text-blue border border-blue/20',
}

export function Badge({ label, variant }: { label: string; variant?: string }) {
  const v = (variant ?? label).toUpperCase()
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium mono tracking-wide ${styles[v] ?? 'bg-surface2 text-text2 border border-border2'}`}>
      {label}
    </span>
  )
}
