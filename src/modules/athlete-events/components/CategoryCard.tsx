import Link from 'next/link'
import { CheckCircle2, GitBranch, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatRegistrationClosing, formatRegistrationOpening } from '@/modules/championships/datetime'
import { compositionLabel } from '@/modules/championships/composition'
import { DIVISION_LABEL, formatLabel, REGISTRATION_STATE_LABEL } from '@/modules/championships/labels'
import { ageRangeLabel, formatFee, spotsLabel } from '../format'
import { EVENTS_MY_REGISTRATIONS, bracketPath, registrationPath } from '../paths'
import type { PublicCategory } from '../types'

function registrationWindow(category: PublicCategory) {
  if (category.registration_state === 'soon' && category.registration_opens_at) {
    return `Abre em ${formatRegistrationOpening(category.registration_opens_at)}`
  }
  if (category.registration_state === 'open' && category.registration_closes_at) {
    return `Até ${formatRegistrationClosing(category.registration_closes_at)}`
  }
  return null
}

function categoryLine(category: PublicCategory) {
  return [
    category.division ? DIVISION_LABEL[category.division] : null,
    category.level_name ? `Nível ${category.level_name}` : null,
    compositionLabel(category),
    ageRangeLabel(category.min_age, category.max_age),
    formatLabel(category.format, category.legs),
  ]
    .filter(Boolean)
    .join(' · ')
}

function availability(category: PublicCategory) {
  if (category.registration_state === 'open' && category.capacity !== null) return spotsLabel(category)
  return REGISTRATION_STATE_LABEL[category.registration_state]
}

export function CategoryCard({
  championshipId,
  category,
  registered,
  acceptsRegistrations,
  bracketVisible,
  showSport,
}: {
  championshipId: string
  category: PublicCategory
  registered: boolean
  acceptsRegistrations: boolean
  bracketVisible: boolean
  showSport: boolean
}) {
  const windowLabel = registrationWindow(category)
  const canRegister = acceptsRegistrations && category.registration_state === 'open' && !registered
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-arena-navy-800">
            {category.name}
            {showSport && category.sport_name && <span className="ml-1 text-xs font-medium text-arena-navy-800/45">{category.sport_name}</span>}
          </p>
          <p className="text-xs text-arena-navy-800/55">{categoryLine(category)}</p>
          {windowLabel && <p className="mt-0.5 text-[11px] text-arena-navy-800/45">{windowLabel}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="text-right">
            <p className="text-sm font-bold text-arena-navy-800">{formatFee(category.fee)}</p>
            <p className={cn('text-[11px] font-semibold', category.registration_state === 'open' ? 'text-teal-600' : 'text-arena-navy-800/45')}>
              {availability(category)}
            </p>
          </div>
          {registered && (
            <Link
              href={EVENTS_MY_REGISTRATIONS}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-teal-50 px-3 text-xs font-bold text-teal-700 hover:bg-teal-100"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Inscrito
            </Link>
          )}
          {canRegister && (
            <Link
              href={registrationPath(championshipId, category.id)}
              className="inline-flex h-9 items-center rounded-lg border border-arena-button px-3 text-xs font-bold text-arena-button transition hover:bg-arena-button/5"
            >
              Inscrever
            </Link>
          )}
          {bracketVisible && (
            <Link
              href={bracketPath(championshipId, category.id)}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-bold text-arena-navy-800 transition hover:bg-slate-50"
            >
              <GitBranch className="h-3.5 w-3.5" />
              Ver chave
            </Link>
          )}
        </div>
      </div>
      {category.entries.length > 0 && (
        <details className="rounded-lg bg-slate-50 px-3 py-2 text-xs">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 font-semibold text-arena-navy-800/70">
            <Users className="h-3.5 w-3.5" />
            Inscritos confirmados ({category.entries.length})
          </summary>
          <ul className="mt-2 grid gap-1 text-arena-navy-800/75 sm:grid-cols-2">
            {category.entries.map(entry => (
              <li key={entry.id} className="truncate">
                {entry.label}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  )
}
