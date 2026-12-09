import { cn } from '@/lib/utils'
import { SITUATION_LABEL, SITUATION_TONE, championshipSituation } from '../labels'
import type { CategoryRegistrationState, ChampionshipStatus } from '../types'

export const badgeClass = 'inline-flex w-fit items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold'

export function ChampionshipStatusBadge({
  status,
  startsAt = null,
  registrationState = null,
  archivedAt = null,
  now,
  className,
}: {
  status: ChampionshipStatus
  startsAt?: string | null
  registrationState?: CategoryRegistrationState | null
  archivedAt?: string | null
  now?: number
  className?: string
}) {
  const situation = championshipSituation({ status, starts_at: startsAt, registration_state: registrationState, archived_at: archivedAt }, now)
  return <span className={cn(badgeClass, SITUATION_TONE[situation], className)}>{SITUATION_LABEL[situation]}</span>
}
