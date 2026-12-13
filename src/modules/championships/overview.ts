import { isDecided } from './competition'
import { paymentDisplayStatus, registrationPeople } from './registrations'
import { dayStartMs, localDay, sortForList } from './schedule'
import type { ChampionshipTab } from './tabs'
import type { CategoryRegistrationState, Championship, ChampionshipCategory, ScheduleMatch } from './types'

const DAY_MS = 86_400_000
const UPCOMING_LIMIT = 5

export interface OverviewMetrics {
  daysToStart: number | null
  confirmed: number
  pending: number
  cancelled: number
  refunded: number
  capacity: number | null
  occupied: number
  available: number | null
  occupancy: number | null
  revenue: number
  pendingRevenue: number
  categories: number
  athletes: number
  matchesTotal: number
  matchesCompleted: number
  matchesScheduled: number
  matchesPending: number
}

export type NextStepTarget = ChampionshipTab | 'review'

export interface NextStep {
  text: string
  target: NextStepTarget
}

type OverviewSource = Pick<Championship, 'starts_at' | 'collected_amount' | 'categories' | 'registrations'>

function liveCategories(championship: Pick<Championship, 'categories'>): ChampionshipCategory[] {
  return championship.categories.filter(category => !category.archived_at)
}

export function daysUntil(startsAt: string, now: number): number {
  return Math.round((dayStartMs(localDay(startsAt)) - dayStartMs(localDay(now))) / DAY_MS)
}

export function overviewMetrics(championship: OverviewSource, now = Date.now()): OverviewMetrics {
  const categories = liveCategories(championship)
  const live = new Set(categories.map(category => category.id))
  const registrations = championship.registrations.filter(registration => live.has(registration.category_id))
  const active = registrations.filter(registration => registration.status === 'confirmed' || registration.status === 'pending_payment')
  const capacity = categories.length === 0 || categories.some(category => category.capacity === null)
    ? null
    : categories.reduce((sum, category) => sum + Number(category.capacity), 0)
  const occupied = categories.reduce((sum, category) => sum + Number(category.occupied), 0)
  const matchesTotal = categories.reduce((sum, category) => sum + Number(category.matches_total), 0)
  const matchesCompleted = categories.reduce((sum, category) => sum + Number(category.matches_completed), 0)
  const sumFees = (list: typeof registrations) => list.reduce((sum, registration) => sum + Number(registration.fee), 0)

  return {
    daysToStart: championship.starts_at ? daysUntil(championship.starts_at, now) : null,
    confirmed: registrations.filter(registration => registration.status === 'confirmed').length,
    pending: registrations.filter(registration => registration.status === 'pending_payment').length,
    cancelled: registrations.filter(registration => registration.status === 'cancelled').length,
    refunded: sumFees(registrations.filter(registration => registration.payment_status === 'refunded')),
    capacity,
    occupied,
    available: capacity === null ? null : Math.max(0, capacity - occupied),
    occupancy: capacity ? Math.min(100, Math.round((occupied / capacity) * 100)) : null,
    revenue: Number(championship.collected_amount),
    pendingRevenue: sumFees(
      registrations.filter(registration => registration.status === 'pending_payment' && paymentDisplayStatus(registration, now) === 'pending'),
    ),
    categories: categories.length,
    athletes: new Set(active.flatMap(registration => registrationPeople(registration).map(person => person.key))).size,
    matchesTotal,
    matchesCompleted,
    matchesScheduled: categories.reduce((sum, category) => sum + Number(category.matches_scheduled), 0),
    matchesPending: Math.max(0, matchesTotal - matchesCompleted),
  }
}

export function championshipRegistrationState(championship: Pick<Championship, 'categories'>): CategoryRegistrationState {
  const states = liveCategories(championship).map(category => category.registration_state)
  if (states.includes('open')) return 'open'
  if (states.includes('soon')) return 'soon'
  if (states.includes('sold_out')) return 'sold_out'
  return 'closed'
}

export function categoryFill(category: Pick<ChampionshipCategory, 'occupied' | 'capacity'>): number | null {
  return category.capacity ? Math.min(100, Math.round((Number(category.occupied) / category.capacity) * 100)) : null
}

export function upcomingMatches(matches: ScheduleMatch[], limit = UPCOMING_LIMIT): ScheduleMatch[] {
  const playable = matches.filter(match => match.status !== 'bye' && !isDecided(match) && match.entry_a && match.entry_b)
  return sortForList(playable).slice(0, limit)
}

export function hasMatches(championship: Pick<Championship, 'categories'>): boolean {
  return liveCategories(championship).some(category => Number(category.matches_total) > 0)
}

export function nextSteps(championship: Pick<Championship, 'status'> & Partial<Pick<Championship, 'ticketing_enabled' | 'ticketing'>>): NextStep[] {
  const sellsTickets = Boolean(championship.ticketing?.enabled ?? championship.ticketing_enabled)
  return [
    { text: 'Publicar a página pública', target: championship.status === 'draft' ? 'review' : 'configuracoes' },
    { text: 'Receber e aprovar inscrições', target: 'inscricoes' },
    { text: 'Montar as chaves e confrontos', target: 'chaves' },
    { text: 'Programar partidas por quadra e horário', target: 'programacao' },
    { text: 'Lançar resultados até a final', target: 'resultados' },
    ...(sellsTickets ? [{ text: 'Acompanhar a venda de ingressos', target: 'bilheteria' as const }] : []),
    { text: 'Encerrar e publicar os resultados finais', target: 'configuracoes' },
  ]
}
