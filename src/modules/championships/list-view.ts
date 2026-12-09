import { normalizeString } from '@/lib/utils'
import { instantToLocalInput } from './datetime'
import { SITUATION_LABEL, championshipSituation, type ChampionshipSituation } from './labels'
import type { ChampionshipListItem, ParticipationMode } from './types'

export const ANY = 'todos'
export const PAGE_SIZES = [10, 25, 50] as const

export const SITUATION_FILTERS: ChampionshipSituation[] = ['draft', 'published', 'open', 'closed', 'sold_out', 'in_progress', 'finished', 'cancelled', 'archived']

export type PeriodFilter = 'todos' | 'proximos_30' | 'este_mes' | 'futuros' | 'passados' | 'personalizado'

export const PERIOD_LABEL: Record<PeriodFilter, string> = {
  todos: 'Qualquer data',
  proximos_30: 'Próximos 30 dias',
  este_mes: 'Este mês',
  futuros: 'A partir de hoje',
  passados: 'Já realizados',
  personalizado: 'Intervalo personalizado',
}

export type RegistrationFilter = 'none' | 'soon' | 'open' | 'closed' | 'sold_out'

export const REGISTRATION_FILTER_LABEL: Record<RegistrationFilter, string> = {
  none: 'Sem inscrição',
  soon: 'Em breve',
  open: 'Abertas',
  closed: 'Encerradas',
  sold_out: 'Esgotadas',
}

export type SortKey = 'codigo' | 'nome' | 'modalidades' | 'data' | 'inscricoes' | 'inscritos' | 'status' | 'cobranca'
export type SortDirection = 'asc' | 'desc'

const SORT_KEYS: SortKey[] = ['codigo', 'nome', 'modalidades', 'data', 'inscricoes', 'inscritos', 'status', 'cobranca']
const DEFAULT_SORT: SortKey = 'data'

export interface ListQuery {
  q: string
  status: ChampionshipSituation | typeof ANY
  sport: string
  period: PeriodFilter
  from: string
  to: string
  registration: RegistrationFilter | typeof ANY
  page: number
  perPage: number
  sort: SortKey
  direction: SortDirection
}

type Params = { get(name: string): string | null }

function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

export function parseListQuery(params: Params): ListQuery {
  const [sortKey, direction] = (params.get('ord') ?? '').split(':')
  const perPage = Number(params.get('pp'))
  const page = Math.trunc(Number(params.get('pag')))
  return {
    q: params.get('q') ?? '',
    status: oneOf<ChampionshipSituation | typeof ANY>(params.get('status'), [ANY, ...SITUATION_FILTERS], ANY),
    sport: params.get('mod') || ANY,
    period: oneOf(params.get('periodo'), Object.keys(PERIOD_LABEL) as PeriodFilter[], 'todos'),
    from: DAY.test(params.get('de') ?? '') ? (params.get('de') as string) : '',
    to: DAY.test(params.get('ate') ?? '') ? (params.get('ate') as string) : '',
    registration: oneOf<RegistrationFilter | typeof ANY>(params.get('insc'), [ANY, ...(Object.keys(REGISTRATION_FILTER_LABEL) as RegistrationFilter[])], ANY),
    page: Number.isFinite(page) && page > 1 ? page : 1,
    perPage: (PAGE_SIZES as readonly number[]).includes(perPage) ? perPage : PAGE_SIZES[0],
    sort: oneOf(sortKey ?? null, SORT_KEYS, DEFAULT_SORT),
    direction: SORT_KEYS.includes(sortKey as SortKey) ? (direction === 'asc' ? 'asc' : 'desc') : 'desc',
  }
}

export function nextListSearch(current: string, changes: Record<string, string | null>, keepPage = false): string {
  const params = new URLSearchParams(current)
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === '' || value === ANY) params.delete(key)
    else params.set(key, value)
  }
  if (!keepPage) params.delete('pag')
  return params.toString()
}

export function hasActiveFilters(query: ListQuery) {
  return Boolean(query.q.trim()) || query.status !== ANY || query.sport !== ANY || query.registration !== ANY || query.period !== 'todos'
}

export function registrationSituation(item: Pick<ChampionshipListItem, 'categories_count' | 'registration_state'>): RegistrationFilter {
  if (item.categories_count === 0) return 'none'
  return item.registration_state === 'archived' ? 'closed' : item.registration_state
}

export function listSituation(item: Pick<ChampionshipListItem, 'status' | 'starts_at' | 'registration_state' | 'archived_at'>, now: number) {
  return championshipSituation(item, now)
}

function localDay(value: string | null) {
  return instantToLocalInput(value).slice(0, 10) || null
}

export function addDays(day: string, amount: number) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date + amount)).toISOString().slice(0, 10)
}

export function matchesPeriod(item: Pick<ChampionshipListItem, 'starts_at' | 'ends_at'>, query: Pick<ListQuery, 'period' | 'from' | 'to'>, now: number) {
  if (query.period === 'todos') return true
  const start = localDay(item.starts_at)
  if (!start) return false
  const end = localDay(item.ends_at) ?? start
  const today = localDay(new Date(now).toISOString()) as string
  switch (query.period) {
    case 'proximos_30':
      return end >= today && start <= addDays(today, 30)
    case 'este_mes':
      return start.slice(0, 7) === today.slice(0, 7) || end.slice(0, 7) === today.slice(0, 7)
    case 'futuros':
      return end >= today
    case 'passados':
      return end < today
    case 'personalizado':
      return (!query.from || end >= query.from) && (!query.to || start <= query.to)
  }
}

export function listSports(items: Pick<ChampionshipListItem, 'sports'>[]) {
  return [...new Set(items.flatMap(item => item.sports))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export function filterChampionships(items: ChampionshipListItem[], query: ListQuery, now: number) {
  const term = normalizeString(query.q.trim())
  return items.filter(
    item =>
      (query.status === ANY ? !item.archived_at : listSituation(item, now) === query.status) &&
      (query.sport === ANY || item.sports.includes(query.sport)) &&
      (query.registration === ANY || registrationSituation(item) === query.registration) &&
      matchesPeriod(item, query, now) &&
      (!term || normalizeString(`${item.code} ${item.name}`).includes(term)),
  )
}

function instant(value: string | null) {
  const parsed = value ? Date.parse(value) : Number.NaN
  return Number.isNaN(parsed) ? null : parsed
}

function sortValue(item: ChampionshipListItem, key: SortKey, now: number): string | number | null {
  switch (key) {
    case 'codigo':
      return item.code
    case 'nome':
      return item.name
    case 'modalidades':
      return item.sports.length ? item.sports.join(', ') : null
    case 'data':
      return instant(item.starts_at)
    case 'inscricoes':
      return instant(item.registration_opens_at)
    case 'inscritos':
      return item.confirmed + item.pending
    case 'status':
      return SITUATION_LABEL[listSituation(item, now)]
    case 'cobranca':
      return item.collected_amount
  }
}

export function sortChampionships(items: ChampionshipListItem[], key: SortKey, direction: SortDirection, now: number) {
  const sign = direction === 'asc' ? 1 : -1
  return items
    .map(item => ({ item, value: sortValue(item, key, now) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        if (a.value === b.value) return a.item.name.localeCompare(b.item.name, 'pt-BR')
        return a.value === null ? 1 : -1
      }
      const diff =
        typeof a.value === 'number' && typeof b.value === 'number'
          ? a.value - b.value
          : String(a.value).localeCompare(String(b.value), 'pt-BR', { sensitivity: 'base', numeric: true })
      return diff * sign || a.item.name.localeCompare(b.item.name, 'pt-BR')
    })
    .map(entry => entry.item)
}

export function paginate<T>(items: T[], page: number, perPage: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / perPage))
  const current = Math.min(Math.max(1, page), pageCount)
  return {
    rows: items.slice((current - 1) * perPage, current * perPage),
    page: current,
    pageCount,
    first: items.length === 0 ? 0 : (current - 1) * perPage + 1,
    last: Math.min(current * perPage, items.length),
  }
}

export function pageList(page: number, pageCount: number): (number | 'ellipsis')[] {
  const pages = [...new Set([1, page - 1, page, page + 1, pageCount])].filter(value => value >= 1 && value <= pageCount).sort((a, b) => a - b)
  const result: (number | 'ellipsis')[] = []
  for (const value of pages) {
    const previous = result.at(-1)
    if (typeof previous === 'number' && value > previous + 1) result.push('ellipsis')
    result.push(value)
  }
  return result
}

export function listKpis(all: ChampionshipListItem[], now: number) {
  const items = all.filter(item => !item.archived_at)
  return {
    active: items.filter(item => item.status !== 'cancelled' && item.status !== 'finished').length,
    open: items.filter(item => listSituation(item, now) === 'open').length,
    inProgress: items.filter(item => listSituation(item, now) === 'in_progress').length,
    drafts: items.filter(item => item.status === 'draft').length,
  }
}

const shortDay = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short' })

export function formatListDay(value: string | null) {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return '—'
  const parts = shortDay.formatToParts(date)
  const day = parts.find(part => part.type === 'day')?.value ?? ''
  const month = (parts.find(part => part.type === 'month')?.value ?? '').replace('.', '')
  return `${day} ${month}`
}

export function formatListPeriod(start: string | null, end: string | null) {
  const startDay = localDay(start)
  if (!startDay) return '—'
  const endDay = localDay(end) ?? startDay
  return startDay === endDay ? formatListDay(start) : `${formatListDay(start)} – ${formatListDay(end)}`
}

export function listCharges(item: { participation_mode: ParticipationMode; ticketing_enabled?: boolean }) {
  return { registration: item.participation_mode === 'paid', tickets: Boolean(item.ticketing_enabled) }
}
