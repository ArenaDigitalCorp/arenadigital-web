import Link from 'next/link'
import { CheckCircle2, GitBranch, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import { COMPOSITION_LABEL, FORMAT_LABEL, REGISTRATION_STATE_LABEL, REGISTRATION_STATE_TONE } from '@/modules/championships/labels'
import { categoryDetails, formatFee, spotsLabel } from '../format'
import { EVENTS_MY_REGISTRATIONS, bracketPath, registrationPath } from '../paths'
import type { PublicCategory } from '../types'
import { cardClass, pillClass, primaryButton, secondaryButton } from './styles'

function registrationWindow(category: PublicCategory) {
  if (category.registration_state === 'soon' && category.registration_opens_at) {
    return `Abre em ${formatChampionshipDateTime(category.registration_opens_at)}`
  }
  if (category.registration_state === 'open' && category.registration_closes_at) {
    return `Até ${formatChampionshipDateTime(category.registration_closes_at)}`
  }
  return null
}

export function CategoryCard({
  championshipId,
  category,
  registered,
  acceptsRegistrations,
}: {
  championshipId: string
  category: PublicCategory
  registered: boolean
  acceptsRegistrations: boolean
}) {
  const details = categoryDetails(category)
  const windowLabel = registrationWindow(category)
  const canRegister = acceptsRegistrations && category.registration_state === 'open' && !registered
  const hasBracket = category.draw_status !== 'pending'
  return (
    <article className={cn(cardClass, 'flex flex-col gap-4 p-5')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="font-heading text-lg font-bold text-arena-navy-800">{category.name}</h3>
          {details.length > 0 && <p className="text-sm text-arena-navy-800/60">{details.join(' · ')}</p>}
        </div>
        <span className={cn(pillClass, REGISTRATION_STATE_TONE[category.registration_state])}>{REGISTRATION_STATE_LABEL[category.registration_state]}</span>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-arena-navy-800/50">Inscrição</dt>
          <dd className="font-semibold text-arena-navy-800">{formatFee(category.fee)}</dd>
        </div>
        <div>
          <dt className="text-xs text-arena-navy-800/50">Formato</dt>
          <dd className="font-semibold text-arena-navy-800">{COMPOSITION_LABEL[category.composition]}</dd>
        </div>
        <div>
          <dt className="text-xs text-arena-navy-800/50">Disputa</dt>
          <dd className="font-semibold text-arena-navy-800">{FORMAT_LABEL[category.format]}</dd>
        </div>
        <div>
          <dt className="text-xs text-arena-navy-800/50">Vagas</dt>
          <dd className="font-semibold text-arena-navy-800">{spotsLabel(category)}</dd>
        </div>
      </dl>

      {windowLabel && <p className="text-xs text-arena-navy-800/60">{windowLabel}</p>}

      {category.entries.length > 0 && (
        <details className="group rounded-lg bg-arena-navy-800/[0.03] px-3 py-2 text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-arena-navy-800">
            <Users className="h-4 w-4" />
            Inscritos confirmados ({category.entries.length})
          </summary>
          <ul className="mt-2 grid gap-1 text-arena-navy-800/80 sm:grid-cols-2">
            {category.entries.map(entry => (
              <li key={entry.id} className="truncate">
                {entry.label}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {registered && (
          <Link href={EVENTS_MY_REGISTRATIONS} className={cn(pillClass, 'gap-1.5 bg-teal-50 py-1.5 text-teal-700')}>
            <CheckCircle2 className="h-4 w-4" />
            Você está inscrito
          </Link>
        )}
        {canRegister && (
          <Link href={registrationPath(championshipId, category.id)} className={primaryButton}>
            Inscrever-se
          </Link>
        )}
        {hasBracket && (
          <Link href={bracketPath(championshipId, category.id)} className={secondaryButton}>
            <GitBranch className="h-4 w-4" />
            Ver chave
          </Link>
        )}
      </div>
    </article>
  )
}
