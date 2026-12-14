import { normalizePhone } from '@/lib/brasil-document'
import { formatChampionshipDate, instantToLocalInput } from '@/modules/championships/datetime'
import { DIVISION_LABEL } from '@/modules/championships/labels'
import type { CategoryRegistrationState } from '@/modules/championships/types'
import type { MyRegistration, PublicCategory } from './types'

const SHORT_MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const weekdayFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long' })

const STATE_PRIORITY: CategoryRegistrationState[] = ['open', 'soon', 'sold_out']

export function feeAmount(value: string | number | null | undefined): number {
  const amount = typeof value === 'number' ? value : Number(value ?? 0)
  return Number.isFinite(amount) && amount > 0 ? amount : 0
}

export function formatFee(value: string | number | null | undefined): string {
  const amount = feeAmount(value)
  return amount > 0 ? currency.format(amount) : 'Gratuita'
}

export function startingFeeLabel(minPaidFee: string | number | null | undefined): string {
  const amount = feeAmount(minPaidFee)
  return amount > 0 ? `a partir de ${currency.format(amount)}` : 'Gratuito'
}

export function categoriesCountLabel(count: number): string {
  return count === 1 ? '1 categoria' : `${count} categorias`
}

export function cityLabel(arena: { city?: string | null; uf?: string | null }): string | null {
  if (!arena.city) return null
  return arena.uf ? `${arena.city}/${arena.uf}` : arena.city
}

export function arenaPlaceLabel(arena: { name: string; city?: string | null; uf?: string | null; neighborhood?: string | null }): string {
  return [arena.name, cityLabel(arena) ?? arena.neighborhood].filter(Boolean).join(' · ')
}

export function localDay(value: string | null | undefined): string | null {
  return instantToLocalInput(value).slice(0, 10) || null
}

function shortDay(day: string): string {
  const [, month, date] = day.split('-').map(Number)
  return `${date} ${SHORT_MONTHS[month - 1]}`
}

export function formatShortPeriod(start: string | null | undefined, end: string | null | undefined): string {
  const from = localDay(start)
  if (!from) return 'Data a definir'
  const to = localDay(end) ?? from
  if (from === to) return shortDay(from)
  const sameYear = from.slice(0, 4) === to.slice(0, 4)
  return sameYear ? `${shortDay(from)} – ${shortDay(to)}` : `${shortDay(from)} ${from.slice(0, 4)} – ${shortDay(to)} ${to.slice(0, 4)}`
}

export function ageRangeLabel(minAge: number | null, maxAge: number | null): string | null {
  if (minAge !== null && maxAge !== null) return `${minAge} a ${maxAge} anos`
  if (minAge !== null) return `A partir de ${minAge} anos`
  if (maxAge !== null) return `Até ${maxAge} anos`
  return null
}

export function categoryDetails(category: PublicCategory): string[] {
  return [
    category.sport_name,
    category.division ? DIVISION_LABEL[category.division] : null,
    category.level_name,
    ageRangeLabel(category.min_age, category.max_age),
  ].filter((value): value is string => Boolean(value))
}

export function spotsLabel(category: Pick<PublicCategory, 'capacity' | 'occupied'>): string {
  if (category.capacity === null) return `${category.occupied} inscritos`
  const left = Math.max(category.capacity - category.occupied, 0)
  return left === 1 ? '1 vaga restante' : `${left} vagas restantes`
}

export function isActiveRegistration(registration: Pick<MyRegistration, 'status' | 'hold_expires_at'>, now = Date.now()) {
  if (registration.status === 'confirmed') return true
  if (registration.status !== 'pending_payment') return false
  if (!registration.hold_expires_at) return true
  return new Date(registration.hold_expires_at).getTime() > now
}

export function registrationsForChampionship(registrations: MyRegistration[], championshipId: string) {
  return registrations.filter(registration => registration.championship.id === championshipId)
}

export function activeCategoryIds(registrations: MyRegistration[], now = Date.now()) {
  return new Set(registrations.filter(registration => isActiveRegistration(registration, now)).map(registration => registration.category.id))
}

export function splitRegistrations(registrations: MyRegistration[], now = Date.now()) {
  const active: MyRegistration[] = []
  const past: MyRegistration[] = []
  for (const registration of registrations) {
    const finished = registration.championship.status === 'finished' || registration.championship.status === 'cancelled'
    if (isActiveRegistration(registration, now) && !finished) active.push(registration)
    else past.push(registration)
  }
  return { active, past }
}

export function bannerStyle(url: string | null | undefined): { backgroundImage: string } | undefined {
  if (!url) return undefined
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined
    return { backgroundImage: `url(${JSON.stringify(parsed.toString())})` }
  } catch {
    return undefined
  }
}

export function arenaAddress(arena: { address: string | null; number?: string | null; complement?: string | null; neighborhood: string | null }) {
  const street = [arena.address, arena.number].filter(Boolean).join(', ')
  return [street, arena.complement, arena.neighborhood].filter(Boolean).join(' · ') || null
}

export function memberNames(members: { name: string }[]) {
  return members.map(member => member.name).join(' e ')
}

export function entryNames(registration: Pick<MyRegistration, 'members' | 'guests'>): string[] {
  const guests = (registration.guests ?? []).map(guest => ({ position: guest.position, name: `${guest.name} (convidado)` }))
  return [...registration.members, ...guests].sort((a, b) => a.position - b.position).map(person => person.name)
}

export function formatWeekdayDate(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const label = weekdayFormatter.format(date)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function championshipRegistrationState(categories: Pick<PublicCategory, 'registration_state'>[]): CategoryRegistrationState {
  return STATE_PRIORITY.find(state => categories.some(category => category.registration_state === state)) ?? 'closed'
}

export function championshipFeeLabel(categories: Pick<PublicCategory, 'fee'>[]): string {
  const paid = categories.map(category => feeAmount(category.fee)).filter(amount => amount > 0)
  if (!paid.length) return 'Gratuita'
  const lowest = currency.format(Math.min(...paid))
  return categories.length > 1 ? `a partir de ${lowest}` : lowest
}

function byInstant(values: (string | null)[]): string[] {
  return values.filter((value): value is string => value !== null && !Number.isNaN(Date.parse(value))).sort((a, b) => Date.parse(a) - Date.parse(b))
}

export function registrationWindowLabel(
  categories: Pick<PublicCategory, 'registration_state' | 'registration_opens_at' | 'registration_closes_at'>[],
): string | null {
  const state = championshipRegistrationState(categories)
  if (state !== 'open' && state !== 'soon') return null
  const relevant = categories.filter(category => category.registration_state === state)
  const opens = byInstant(relevant.map(category => category.registration_opens_at))[0]
  const closes = byInstant(relevant.map(category => category.registration_closes_at)).at(-1)
  if (opens && closes) return `${formatChampionshipDate(opens)} a ${formatChampionshipDate(closes)}`
  if (closes) return `até ${formatChampionshipDate(closes)}`
  if (opens) return `a partir de ${formatChampionshipDate(opens)}`
  return null
}

export function championshipSports(categories: Pick<PublicCategory, 'sport_name'>[]): string[] {
  return [...new Set(categories.map(category => category.sport_name).filter((name): name is string => Boolean(name)))]
}

export function openCategoryIds(categories: Pick<PublicCategory, 'id' | 'registration_state'>[], registered: Set<string>): string[] {
  return categories.filter(category => category.registration_state === 'open' && !registered.has(category.id)).map(category => category.id)
}

export function phoneHref(phone: string): string {
  return `tel:${normalizePhone(phone) ?? phone.replace(/[^\d+]/g, '')}`
}

export function mapsSearchUrl(parts: (string | null | undefined)[]): string | null {
  const query = parts.filter((part): part is string => Boolean(part?.trim())).join(', ')
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null
}
