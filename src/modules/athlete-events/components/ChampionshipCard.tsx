import Link from 'next/link'
import { CalendarDays, MapPin, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipPeriod } from '@/modules/championships/datetime'
import { REGISTRATION_STATE_LABEL, REGISTRATION_STATE_TONE } from '@/modules/championships/labels'
import { bannerStyle, formatMinFee } from '../format'
import { championshipPath } from '../paths'
import type { PublicChampionshipListItem } from '../types'
import { cardClass, pillClass } from './styles'

export function ChampionshipCard({ championship }: { championship: PublicChampionshipListItem }) {
  const banner = bannerStyle(championship.banner_url)
  const status = championship.status === 'in_progress' ? 'Em andamento' : REGISTRATION_STATE_LABEL[championship.registration_state]
  const tone = championship.status === 'in_progress' ? 'bg-sky-50 text-sky-700' : REGISTRATION_STATE_TONE[championship.registration_state]
  return (
    <Link href={championshipPath(championship.id)} className={cn(cardClass, 'group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md')}>
      <div
        className="relative flex aspect-[16/7] items-center justify-center bg-arena-navy-800 bg-cover bg-center"
        style={banner}
        role={banner ? 'img' : undefined}
        aria-label={banner ? `Capa de ${championship.name}` : undefined}
      >
        {!banner && <Trophy className="h-10 w-10 text-white/40" />}
        <span className={cn(pillClass, 'absolute left-3 top-3 bg-white/95', tone)}>{status}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="space-y-1">
          <h2 className="font-heading text-lg font-bold leading-tight text-arena-navy-800 group-hover:underline">{championship.name}</h2>
          {championship.sports.length > 0 && <p className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">{championship.sports.join(' · ')}</p>}
        </div>
        <div className="space-y-1.5 text-sm text-arena-navy-800/70">
          <p className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 shrink-0" />
            {formatChampionshipPeriod(championship.starts_at, championship.ends_at)}
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="truncate">{[championship.arena.name, championship.arena.neighborhood].filter(Boolean).join(' · ')}</span>
          </p>
        </div>
        <p className="mt-auto pt-2 text-sm font-bold text-arena-navy-800">{formatMinFee(championship.min_fee)}</p>
      </div>
    </Link>
  )
}
