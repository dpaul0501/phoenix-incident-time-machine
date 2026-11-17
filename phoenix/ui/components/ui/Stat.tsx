export function Stat({
  label,
  value,
  sub,
  color,
}: {
  label: string
  value: string | number
  sub?: string
  color?: 'fire' | 'teal' | 'red' | 'amber'
}) {
  const colorMap = {
    fire:  'text-fire',
    teal:  'text-teal',
    red:   'text-red',
    amber: 'text-amber',
  }

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-text3 text-xs uppercase tracking-widest">{label}</span>
      <span className={`text-2xl font-semibold tabular-nums ${color ? colorMap[color] : 'text-text'}`}>
        {value}
      </span>
      {sub && <span className="text-text3 text-xs">{sub}</span>}
    </div>
  )
}
