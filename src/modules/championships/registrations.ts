import { normalizeString } from '@/lib/utils'
import type { ChampionshipRegistration, ChampionshipStatus, PaymentDisplayStatus, RegistrationStatus } from './types'

export interface RegistrationPerson {
  key: string
  name: string
  email: string | null
  phone: string | null
  guest: boolean
}

type HoldSource = Pick<ChampionshipRegistration, 'status' | 'hold_expires_at'>
type PaymentSource = HoldSource & Pick<ChampionshipRegistration, 'payment_status'>

export const REGISTRATION_STATUS_FILTERS: RegistrationStatus[] = ['confirmed', 'pending_payment', 'expired', 'cancelled']
export const REGISTRATION_PAYMENT_FILTERS: PaymentDisplayStatus[] = ['paid', 'pending', 'unpaid', 'refund_pending', 'refunded', 'not_required']
export const REGISTRATION_PAGE_SIZES = [10, 25, 50] as const
export type RegistrationPageSize = (typeof REGISTRATION_PAGE_SIZES)[number]

export interface RegistrationFilters {
  term: string
  status: RegistrationStatus | null
  categoryId: string | null
  payment: PaymentDisplayStatus | null
}

export interface RegistrationRowActions {
  confirmCash: boolean
  cancel: boolean
  rename: boolean
}

export function holdExpired(registration: HoldSource, now = Date.now()): boolean {
  return registration.status === 'pending_payment' && registration.hold_expires_at !== null && new Date(registration.hold_expires_at).getTime() <= now
}

export function isActiveRegistration(registration: HoldSource, now = Date.now()): boolean {
  if (registration.status === 'confirmed') return true
  return registration.status === 'pending_payment' && !holdExpired(registration, now)
}

export function effectiveStatus(registration: HoldSource, now = Date.now()): RegistrationStatus {
  return holdExpired(registration, now) ? 'expired' : registration.status
}

export function categorySportLocked(registrations: Pick<ChampionshipRegistration, 'category_id' | 'status'>[], categoryId: string): boolean {
  return registrations.some(registration => registration.category_id === categoryId && registration.status !== 'cancelled')
}

export function paymentDisplayStatus(registration: PaymentSource, now = Date.now()): PaymentDisplayStatus {
  if (registration.payment_status !== 'pending') return registration.payment_status
  return isActiveRegistration(registration, now) ? 'pending' : 'unpaid'
}

export function registrationPeople(registration: Pick<ChampionshipRegistration, 'id' | 'members' | 'guests'>): RegistrationPerson[] {
  const members = registration.members.map(member => ({
    position: member.position,
    person: { key: `athlete:${member.athlete_id}`, name: member.name, email: member.email ?? null, phone: member.phone ?? null, guest: false },
  }))
  const guests = (registration.guests ?? []).map(guest => ({
    position: guest.position,
    person: {
      key: guest.email ? `guest:${guest.email}` : `guest:${registration.id}:${guest.position}`,
      name: guest.name,
      email: guest.email ?? null,
      phone: null,
      guest: true,
    },
  }))
  return [...members, ...guests].sort((a, b) => a.position - b.position).map(entry => entry.person)
}

export function registrationPeopleNames(registration: Pick<ChampionshipRegistration, 'id' | 'members' | 'guests'>): string[] {
  return registrationPeople(registration).map(person => (person.guest ? `${person.name} (convidado)` : person.name))
}

export function matchesRegistrationSearch(registration: Pick<ChampionshipRegistration, 'id' | 'code' | 'label' | 'members' | 'guests'>, term: string): boolean {
  const needle = normalizeString(term.trim())
  if (!needle) return true
  const haystack = normalizeString(
    [registration.code, registration.label, ...registrationPeople(registration).flatMap(person => [person.name ?? '', person.email ?? ''])].join(' '),
  )
  return haystack.includes(needle)
}

export function filterRegistrations(registrations: ChampionshipRegistration[], filters: RegistrationFilters, now = Date.now()): ChampionshipRegistration[] {
  return registrations
    .filter(registration => !filters.categoryId || registration.category_id === filters.categoryId)
    .filter(registration => !filters.status || effectiveStatus(registration, now) === filters.status)
    .filter(registration => !filters.payment || paymentDisplayStatus(registration, now) === filters.payment)
    .filter(registration => matchesRegistrationSearch(registration, filters.term))
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.code.localeCompare(a.code))
}

export function registrationStatusCounts(registrations: HoldSource[], now = Date.now()): Record<RegistrationStatus, number> {
  const counts: Record<RegistrationStatus, number> = { confirmed: 0, pending_payment: 0, expired: 0, cancelled: 0 }
  for (const registration of registrations) counts[effectiveStatus(registration, now)] += 1
  return counts
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize))
}

export function clampPage(page: number, total: number, pageSize: number): number {
  return Math.min(Math.max(1, page), pageCount(total, pageSize))
}

export function pageItems<T>(items: T[], page: number, pageSize: number): T[] {
  const current = clampPage(page, items.length, pageSize)
  return items.slice((current - 1) * pageSize, current * pageSize)
}

export function registrationsOperable(championshipStatus: ChampionshipStatus): boolean {
  return championshipStatus === 'published' || championshipStatus === 'in_progress'
}

export function registrationRowActions(
  registration: Pick<ChampionshipRegistration, 'status' | 'payment_status' | 'team_name'>,
  championshipStatus: ChampionshipStatus,
  categoryLocked: boolean,
): RegistrationRowActions {
  if (!registrationsOperable(championshipStatus)) return { confirmCash: false, cancel: false, rename: false }
  const rename = Boolean(registration.team_name) && registration.status !== 'cancelled'
  if (categoryLocked) return { confirmCash: false, cancel: false, rename }
  return {
    confirmCash: registration.payment_status === 'pending' && (registration.status === 'pending_payment' || registration.status === 'expired'),
    cancel: registration.status === 'confirmed' || registration.status === 'pending_payment',
    rename,
  }
}
