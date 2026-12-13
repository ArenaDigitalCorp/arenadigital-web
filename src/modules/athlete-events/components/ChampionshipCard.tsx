import Link from 'next/link'
import { CalendarDays, MapPin, Trophy } from 'lucide-react'
import { ChampionshipStatusBadge } from '@/modules/championships/components/ChampionshipStatusBadge'
import { arenaPlaceLabel, categoriesCountLabel, formatShortPeriod, startingFeeLabel } from '../format'
import { publicChampionshipPath } from '../paths'
import type { PublicChampionshipListItem } from '../types'
import { ChampionshipCover } from './ChampionshipCover'

export function ChampionshipCard({ championship, compact = false }: { championship: PublicChampionshipListItem; compact?: boolean }) {
  return (
    <Link
      href={publicChampionshipPath(championship)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-arena-button"
    >
      <ChampionshipCover
        name={championship.name}
        bannerUrl={championship.banner_url}
        className={compact ? 'h-28' : 'h-36'}
        iconClassName="h-14 w-14"
      >
        <div className="flex h-full items-start justify-between p-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-arena-navy-800">
            <Trophy className="h-3.5 w-3.5" aria-hidden />
            Campeonato
          </span>
        </div>
      </ChampionshipCover>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <ChampionshipStatusBadge
          status={championship.status}
          startsAt={championship.starts_at}
          registrationState={championship.registration_state}
        />
        <h3 className="line-clamp-2 font-heading text-lg font-bold leading-tight text-arena-navy-800 group-hover:text-arena-button">
          {championship.name}
        </h3>
        <p className="flex items-center gap-1.5 text-sm text-arena-navy-800/60">
          <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
          {formatShortPeriod(championship.starts_at, championship.ends_at)}
        </p>
        <p className="flex items-center gap-1.5 text-sm text-arena-navy-800/60">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate">{arenaPlaceLabel(championship.arena)}</span>
        </p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <span className="text-xs text-arena-navy-800/50">{categoriesCountLabel(championship.categories_count)}</span>
          {championship.status !== 'cancelled' && (
            <span className="whitespace-nowrap text-sm font-bold text-arena-navy-800">{startingFeeLabel(championship.min_paid_fee)}</span>
          )}
        </div>
      </div>
    </Link>
  )
}
