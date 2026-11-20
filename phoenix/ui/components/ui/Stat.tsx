const COLOR: Record<string, string> = {
  fire:  'text-fire',
  teal:  'text-teal',
  red:   'text-red',
  amber: 'text-amber',
}

export function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="mono text-2xs text-ink3 uppercase tracking-widest leading-none">{label}</span>
      <span className={`mono text-lg font-semibold tabular-nums leading-tight ${color ? COLOR[color] : 'text-ink'}`}>
        {value}
      </span>
    </div>
  )
}
