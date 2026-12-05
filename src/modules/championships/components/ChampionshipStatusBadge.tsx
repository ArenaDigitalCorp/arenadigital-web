import { cn } from '@/lib/utils'
import { STATUS_LABEL, STATUS_TONE } from '../labels'
import type { ChampionshipStatus } from '../types'

export function ChampionshipStatusBadge({ status, className }: { status: ChampionshipStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold',
        STATUS_TONE[status],
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  )
}
