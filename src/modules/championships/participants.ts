import { normalizeString } from '@/lib/utils'
import { MAX_SEED } from './payload'
import { isActiveRegistration, registrationPeople } from './registrations'
import type { Championship, ChampionshipCategory, ChampionshipRegistration, Composition } from './types'

const UNSEEDED = Number.MAX_SAFE_INTEGER

export type SeedLockReason = 'championship_not_active' | 'category_archived' | 'category_drawn' | 'registration_not_confirmed'

export interface ParticipantsSummary {
  active: number
  athletes: number
  multiCategory: number
}

type Source = Pick<Championship, 'categories' | 'registrations'>

function liveCategoryIds(championship: Pick<Championship, 'categories'>): Set<string> {
  return new Set(championship.categories.filter(category => !category.archived_at).map(category => category.id))
}

export function activeRegistrations(championship: Source, now = Date.now()): ChampionshipRegistration[] {
  const live = liveCategoryIds(championship)
  return championship.registrations.filter(registration => live.has(registration.category_id) && isActiveRegistration(registration, now))
}

export function participantsSummary(championship: Source, now = Date.now()): ParticipantsSummary {
  const active = activeRegistrations(championship, now)
  const categoriesByAthlete = new Map<string, Set<string>>()
  for (const registration of active) {
    for (const person of registrationPeople(registration)) {
      const categories = categoriesByAthlete.get(person.key) ?? new Set<string>()
      categories.add(registration.category_id)
      categoriesByAthlete.set(person.key, categories)
    }
  }
  return {
    active: active.length,
    athletes: categoriesByAthlete.size,
    multiCategory: [...categoriesByAthlete.values()].filter(categories => categories.size > 1).length,
  }
}

export function matchesParticipantSearch(registration: Pick<ChampionshipRegistration, 'id' | 'label' | 'members' | 'guests'>, term: string): boolean {
  const needle = normalizeString(term.trim())
  if (!needle) return true
  const haystack = normalizeString([registration.label, ...registrationPeople(registration).map(person => person.name ?? '')].join(' '))
  return haystack.includes(needle)
}

export function categoryParticipants(championship: Source, categoryId: string, term = '', now = Date.now()): ChampionshipRegistration[] {
  return championship.registrations
    .filter(registration => registration.category_id === categoryId && isActiveRegistration(registration, now))
    .filter(registration => matchesParticipantSearch(registration, term))
    .sort((a, b) => (a.seed ?? UNSEEDED) - (b.seed ?? UNSEEDED) || a.created_at.localeCompare(b.created_at))
}

export function confirmedCount(championship: Pick<Championship, 'registrations'>, categoryId: string): number {
  return championship.registrations.filter(registration => registration.category_id === categoryId && registration.status === 'confirmed').length
}

export function seedOptions(confirmed: number, current: number | null): number[] {
  const options = Array.from({ length: Math.min(MAX_SEED, Math.max(0, confirmed)) }, (_, index) => index + 1)
  if (current !== null && !options.includes(current)) options.push(current)
  return options
}

export function seedLockReason(
  championship: Pick<Championship, 'status'>,
  category: Pick<ChampionshipCategory, 'archived_at' | 'draw_status'>,
  registration: Pick<ChampionshipRegistration, 'status'>,
): SeedLockReason | null {
  if (championship.status !== 'published' && championship.status !== 'in_progress') return 'championship_not_active'
  if (category.archived_at) return 'category_archived'
  if (category.draw_status !== 'pending') return 'category_drawn'
  if (registration.status !== 'confirmed') return 'registration_not_confirmed'
  return null
}

const PARTICIPANT_COLUMN_LABEL: Record<Composition, string> = {
  single: 'Atleta',
  double: 'Dupla',
  team: 'Equipe',
}

export function participantColumnLabel(category: Pick<ChampionshipCategory, 'composition'>): string {
  return PARTICIPANT_COLUMN_LABEL[category.composition]
}
