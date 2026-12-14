import { CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react'
import { formatPhone } from '@/lib/brasil-document'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '../datetime'
import { LOCATION_LABEL, PARTICIPATION_CHOICE_LABEL, participationChoiceOf } from '../labels'
import type { ReadinessItem } from '../readiness'
import { buyerTotalCents, feeLabel, formatCents, toCents } from '../ticket-fee'
import type { Championship } from '../types'

function ticketingRows(championship: Championship): [string, string][] {
  const ticketing = championship.ticketing
  if (!ticketing) return []
  const active = ticketing.types.filter(type => type.active)
  const total = active.reduce((sum, type) => sum + type.quantity, 0)
  const lines = active.map(type => {
    const label = [type.name, type.lot_label].filter(Boolean).join(' · ')
    const priceCents = toCents(Number(type.price))
    return `${label}: ${formatCents(priceCents)} (cliente paga ${formatCents(buyerTotalCents(priceCents, ticketing.fee))})`
  })
  return [
    ['Bilheteria', active.length ? `${active.length} ${active.length === 1 ? 'ingresso ativo' : 'ingressos ativos'} · ${total} à venda` : 'Nenhum ingresso ativo'],
    ['Taxa de serviço', feeLabel(ticketing.fee)],
    ['Pagamento dos ingressos', ticketing.online_payment ? 'Online, por Pix ou cartão' : 'No caixa da arena, dentro do prazo da reserva'],
    ['Credencial dos inscritos', ticketing.tickets_for_registrants ? 'Inscritos entram com credencial própria' : 'Inscritos compram ingresso como o público'],
    ...(lines.length ? [['Ingressos', lines.join('\n')] as [string, string]] : []),
  ]
}

export function ChampionshipSummary({ championship }: { championship: Championship }) {
  const ticketingEnabled = Boolean(championship.ticketing_enabled ?? championship.ticketing?.enabled)
  const rows: [string, string][] = [
    ['Início', championship.starts_at ? formatChampionshipDateTime(championship.starts_at) : 'A definir'],
    ['Término', championship.ends_at ? formatChampionshipDateTime(championship.ends_at) : 'Não informado'],
    [
      'Local',
      championship.location_details && championship.location_kind !== 'to_confirm'
        ? `${LOCATION_LABEL[championship.location_kind]} · ${championship.location_details}`
        : LOCATION_LABEL[championship.location_kind],
    ],
    ['Participação', PARTICIPATION_CHOICE_LABEL[participationChoiceOf(championship.participation_mode, ticketingEnabled)]],
    ['Limite por atleta', championship.max_entries_per_athlete ? `${championship.max_entries_per_athlete} inscrições` : 'Sem limite'],
    ['Organizador', championship.organizer_display_name || '—'],
    ['Contato', [formatPhone(championship.contact_phone), championship.contact_email].filter(Boolean).join(' · ') || '—'],
  ]
  if (championship.target_audience) rows.push(['Público-alvo', championship.target_audience])
  if (championship.age_range_label) rows.push(['Faixa etária', championship.age_range_label])
  if (ticketingEnabled) rows.push(...ticketingRows(championship))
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
