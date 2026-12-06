import type { ComponentType, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  className,
}: {
  icon?: ComponentType<{ className?: string }>
  title: string
  text?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-4 py-14 text-center', className)}>
      {Icon && (
        <span className="mb-1 grid h-12 w-12 place-items-center rounded-full bg-arena-navy-800/5">
          <Icon className="h-6 w-6 text-arena-navy-800/40" />
        </span>
      )}
      <p className="font-heading text-base font-bold text-arena-navy-800">{title}</p>
      {text && <p className="max-w-md text-sm text-arena-navy-800/55">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
