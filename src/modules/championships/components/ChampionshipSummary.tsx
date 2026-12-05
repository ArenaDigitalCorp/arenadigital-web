import { CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '../datetime'
import { LOCATION_LABEL, PARTICIPATION_LABEL } from '../labels'
import type { ReadinessItem } from '../readiness'
import type { Championship } from '../types'

export function ChampionshipSummary({ championship }: { championship: Championship }) {
  const rows: [string, string][] = [
    ['Início', championship.starts_at ? formatChampionshipDateTime(championship.starts_at) : 'A definir'],
    ['Término', championship.ends_at ? formatChampionshipDateTime(championship.ends_at) : 'Não informado'],
    [
      'Local',
      championship.location_details && championship.location_kind !== 'to_confirm'
        ? `${LOCATION_LABEL[championship.location_kind]} · ${championship.location_details}`
        : LOCATION_LABEL[championship.location_kind],
    ],
    ['Participação', PARTICIPATION_LABEL[championship.participation_mode]],
    ['Limite por atleta', championship.max_entries_per_athlete ? `${championship.max_entries_per_athlete} inscrições` : 'Sem limite'],
    ['Organizador', championship.organizer_display_name || '—'],
    ['Contato', [championship.contact_phone, championship.contact_email].filter(Boolean).join(' · ') || '—'],
  ]
  if (championship.target_audience) rows.push(['Público-alvo', championship.target_audience])
  if (championship.age_range_label) rows.push(['Faixa etária', championship.age_range_label])
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="space-y-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">{label}</dt>
          <dd className="whitespace-pre-line text-sm font-medium text-arena-navy-800">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ReadinessList({ items }: { items: ReadinessItem[] }) {
  return (
    <ul className="space-y-2">
      {items.map(item => {
        const Icon = item.ok ? CheckCircle2 : item.blocking ? CircleAlert : CircleDashed
        return (
          <li key={item.key} className="flex items-center gap-2.5 text-sm">
            <Icon
              className={cn('h-4 w-4 shrink-0', item.ok ? 'text-emerald-600' : item.blocking ? 'text-red-600' : 'text-amber-500')}
              aria-hidden="true"
            />
            <span className={cn(item.ok ? 'text-arena-navy-800' : item.blocking ? 'font-semibold text-red-700' : 'text-arena-navy-800/70')}>
              {item.label}
              {!item.ok && !item.blocking && ' (opcional)'}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
