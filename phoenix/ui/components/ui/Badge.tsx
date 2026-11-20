const STYLES: Record<string, string> = {
  CRITICAL:     'text-red   border-red/20   bg-red/5',
  ERROR:        'text-red   border-red/20   bg-red/5',
  WARN:         'text-amber border-amber/20 bg-amber/5',
  INFO:         'text-ink3  border-line2',
  RESOLVED:     'text-teal  border-teal/20  bg-teal/5',
  INVESTIGATING:'text-fire  border-fire/20  bg-fire/5',
  IDENTIFIED:   'text-amber border-amber/20 bg-amber/5',
  MITIGATED:    'text-blue  border-blue/20  bg-blue/5',
}

export function Badge({ label, variant }: { label: string; variant?: string }) {
  const key = (variant ?? label).toUpperCase()
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded border mono text-2xs font-medium tracking-wide ${STYLES[key] ?? 'text-ink3 border-line2'}`}>
      {label}
    </span>
  )
}
