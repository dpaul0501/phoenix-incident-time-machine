import { type ReactNode } from 'react'
import { clsx } from 'clsx'

export function Card({
  children,
  className,
  glow,
}: {
  children: ReactNode
  className?: string
  glow?: 'fire' | 'teal' | 'red'
}) {
  return (
    <div
      className={clsx(
        'bg-surface border border-border rounded-lg',
        glow === 'fire' && 'border-fire/30 shadow-[0_0_16px_var(--fire-glow)]',
        glow === 'teal' && 'border-teal/30 shadow-[0_0_16px_var(--teal-dim)]',
        glow === 'red'  && 'border-red/30 shadow-[0_0_16px_var(--red-dim)]',
        className,
      )}
    >
      {children}
    </div>
  )
}
