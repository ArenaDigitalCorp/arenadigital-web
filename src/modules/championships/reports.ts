import { formatPhone } from '@/lib/brasil-document'
import { toCsv } from './bracket/csv'
import { PAYMENT_DISPLAY_LABEL, REGISTRATION_STATUS_LABEL } from './labels'
import { overviewMetrics } from './overview'
import { effectiveStatus, isActiveRegistration, paymentDisplayStatus, registrationPeople } from './registrations'
import { addDays, formatClock, localDay, localMinutes } from './schedule'
import type { Championship, ChampionshipRegistration, PaymentDisplayStatus, RegistrationSource, RegistrationStatus } from './types'

export const REPORT_DAYS = 14

export const SOURCE_LABEL: Record<RegistrationSource, string> = {
  backoffice: 'Painel (gestor)',
  web: 'Página pública',
  app: 'App do atleta',
}

const STATUS_ORDER: RegistrationStatus[] = ['confirmed', 'pending_payment', 'expired', 'cancelled']
const PAYMENT_ORDER: PaymentDisplayStatus[] = ['paid', 'pending', 'unpaid', 'refund_pending', 'refunded', 'not_required']
const SOURCE_ORDER: RegistrationSource[] = ['backoffice', 'web', 'app']

export interface ReportBar {
  label: string
  value: number
  detail?: string
}

export interface DailyPoint {
  day: string
  label: string
  value: number
}

export interface FinancialSummary {
  revenue: number
  pending: number
  refunded: number
}

type Source = Pick<Championship, 'categories' | 'registrations' | 'starts_at' | 'collected_amount'>

function dayLabel(day: string): string {
  const [, month, date] = day.split('-')
  return `${date}/${month}`
}

export function dailyRegistrations(registrations: Pick<ChampionshipRegistration, 'created_at'>[], now = Date.now(), days = REPORT_DAYS): DailyPoint[] {
  const today = localDay(now)
  const counts = new Map<string, number>()
  for (const registration of registrations) {
    const day = localDay(registration.created_at)
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  return Array.from({ length: days }, (_, index) => {
    const day = addDays(today, index - (days - 1))
    return { day, label: dayLabel(day), value: counts.get(day) ?? 0 }
  })
}

export function registrationsByCategory(championship: Pick<Championship, 'categories' | 'registrations'>, now = Date.now()): ReportBar[] {
  return championship.categories
    .filter(category => !category.archived_at)
    .map(category => ({
      label: category.name,
      value: championship.registrations.filter(registration => registration.category_id === category.id && isActiveRegistration(registration, now)).length,
      detail: category.capacity ? `de ${category.capacity}` : undefined,
    }))
}

export function registrationsByStatus(registrations: ChampionshipRegistration[], now = Date.now()): ReportBar[] {
  return STATUS_ORDER.map(status => ({
    label: REGISTRATION_STATUS_LABEL[status],
    value: registrations.filter(registration => effectiveStatus(registration, now) === status).length,
  })).filter(bar => bar.value > 0)
}

export function paymentsByStatus(registrations: ChampionshipRegistration[], now = Date.now()): ReportBar[] {
  return PAYMENT_ORDER.filter(status => status !== 'not_required')
    .map(status => ({
      label: PAYMENT_DISPLAY_LABEL[status],
      value: registrations
        .filter(registration => paymentDisplayStatus(registration, now) === status)
        .reduce((sum, registration) => sum + Number(registration.fee), 0),
    }))
    .filter(bar => bar.value > 0)
}

export function registrationsBySource(registrations: ChampionshipRegistration[]): ReportBar[] {
  return SOURCE_ORDER.map(source => ({
    label: SOURCE_LABEL[source],
    value: registrations.filter(registration => registration.source === source).length,
  })).filter(bar => bar.value > 0)
}

export function financialSummary(championship: Source, now = Date.now()): FinancialSummary {
  const metrics = overviewMetrics(championship, now)
  return { revenue: metrics.revenue, pending: metrics.pendingRevenue, refunded: metrics.refunded }
}

function csvMoney(value: number): string {
  return value.toFixed(2).replace('.', ',')
}

function csvDateTime(instant: string): string {
  return `${localDay(instant)} ${formatClock(localMinutes(instant))}`
}

export function registrationsCsvFileName(championship: Pick<Championship, 'code'>): string {
  return `${championship.code}-inscricoes.csv`
}

export function registrationsCsv(championship: Pick<Championship, 'categories' | 'registrations'>, now = Date.now()): string {
  const categoryName = new Map(championship.categories.map(category => [category.id, category.name]))
  const rows = [...championship.registrations]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .flatMap(registration =>
      registrationPeople(registration).map(person => [
        registration.code,
        categoryName.get(registration.category_id) ?? '—',
        registration.label,
        person.guest ? `${person.name} (convidado)` : person.name,
        person.email ?? '',
        formatPhone(person.phone),
        REGISTRATION_STATUS_LABEL[effectiveStatus(registration, now)],
        PAYMENT_DISPLAY_LABEL[paymentDisplayStatus(registration, now)],
        csvMoney(Number(registration.fee)),
        SOURCE_LABEL[registration.source],
        csvDateTime(registration.created_at),
      ]),
    )
  return toCsv(['Código', 'Categoria', 'Inscrição', 'Atleta', 'E-mail', 'Telefone', 'Status', 'Pagamento', 'Valor', 'Origem', 'Data'], rows)
}
