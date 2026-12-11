import { normalizeString } from '@/lib/utils'
import { championshipSituation } from '@/modules/championships/labels'
import { cityLabel, localDay } from './format'
import type { PublicChampionshipListItem } from './types'

export type ShowcasePeriod = 'todos' | 'fim_de_semana' | 'semana' | 'mes'

export const SHOWCASE_PERIOD_LABEL: Record<ShowcasePeriod, string> = {
  todos: 'Qualquer data',
  fim_de_semana: 'Este fim de semana',
  semana: 'Próximos 7 dias',
  mes: 'Próximos 30 dias',
}

export interface ShowcaseFilters {
  query: string
  sport: string
  period: ShowcasePeriod
  city: string
}

export const EMPTY_SHOWCASE_FILTERS: ShowcaseFilters = { query: '', sport: '', period: 'todos', city: '' }

export function hasShowcaseFilters(filters: ShowcaseFilters): boolean {
  return Boolean(filters.query.trim() || filters.sport || filters.city || filters.period !== 'todos')
}

export function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

export function weekendStart(today: string): string {
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay()
  return weekday === 0 ? addDays(today, -1) : addDays(today, 6 - weekday)
}

function periodWindow(period: ShowcasePeriod, today: string): [string, string] | null {
  if (period === 'semana') return [today, addDays(today, 7)]
  if (period === 'mes') return [today, addDays(today, 30)]
  if (period === 'fim_de_semana') {
    const saturday = weekendStart(today)
    return [saturday, addDays(saturday, 1)]
  }
  return null
}

export function showcaseSports(items: PublicChampionshipListItem[]): string[] {
  return [...new Set(items.flatMap(item => item.sports))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export function showcaseCities(items: PublicChampionshipListItem[]): string[] {
  return [...new Set(items.map(item => cityLabel(item.arena)).filter((city): city is string => Boolean(city)))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR'),
  )
}

export function matchesShowcase(item: PublicChampionshipListItem, filters: ShowcaseFilters, today: string): boolean {
  if (filters.sport && !item.sports.includes(filters.sport)) return false
  if (filters.city && cityLabel(item.arena) !== filters.city) return false
  const query = normalizeString(filters.query.trim())
  if (query && !normalizeString([item.name, item.arena.name, cityLabel(item.arena), ...item.sports].filter(Boolean).join(' ')).includes(query)) {
    return false
  }
  const window = periodWindow(filters.period, today)
  if (!window) return true
  const start = localDay(item.starts_at)
  if (!start) return false
  const end = localDay(item.ends_at) ?? start
  return end >= window[0] && start <= window[1]
}

export function splitShowcase(items: PublicChampionshipListItem[], now = Date.now()) {
  const byStart = (a: PublicChampionshipListItem, b: PublicChampionshipListItem) => (a.starts_at ?? '9999').localeCompare(b.starts_at ?? '9999')
  const happening: PublicChampionshipListItem[] = []
  const upcoming: PublicChampionshipListItem[] = []
  const finished: PublicChampionshipListItem[] = []
  const cancelled: PublicChampionshipListItem[] = []
  for (const item of items) {
    const situation = championshipSituation(item, now)
    if (situation === 'cancelled') cancelled.push(item)
    else if (situation === 'finished') finished.push(item)
    else if (situation === 'in_progress') happening.push(item)
    else upcoming.push(item)
  }
  return {
    happening: happening.sort(byStart),
    upcoming: upcoming.sort(byStart),
    finished: finished.sort((a, b) => (b.ends_at ?? b.starts_at ?? '').localeCompare(a.ends_at ?? a.starts_at ?? '')),
    cancelled: cancelled.sort(byStart),
  }
}
