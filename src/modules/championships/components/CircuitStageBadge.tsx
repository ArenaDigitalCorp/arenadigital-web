import Link from 'next/link'
import { Medal } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ChampionshipCircuitBadge } from '../circuit-types'
import { weightLabel } from '../circuit-view'

export function CircuitStageBadge({ arenaId, stage, className }: { arenaId: string; stage: ChampionshipCircuitBadge; className?: string }) {
  return (
    <Link
      href={`/dashboard/campeonatos/${arenaId}/circuitos/${stage.circuit_id}`}
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100',
        className,
      )}
    >
      <Medal className="h-3 w-3 shrink-0" aria-hidden />
      <span className="truncate">Etapa do circuito {stage.name}</span>
      <span className="shrink-0 font-medium text-amber-700/80">
        · peso {weightLabel(stage.weight_percent)}
        {stage.is_final ? ' · Grande final' : ''}
      </span>
    </Link>
  )
}
