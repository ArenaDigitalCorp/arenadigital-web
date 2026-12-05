import { DIVISION_LABEL } from '@/modules/championships/labels'
import type { MyRegistration, PublicCategory } from './types'

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function feeAmount(value: string | number | null | undefined): number {
  const amount = typeof value === 'number' ? value : Number(value ?? 0)
  return Number.isFinite(amount) && amount > 0 ? amount : 0
}

export function formatFee(value: string | number | null | undefined): string {
  const amount = feeAmount(value)
  return amount > 0 ? currency.format(amount) : 'Gratuita'
}

export function formatMinFee(value: string | number | null | undefined): string {
  const amount = feeAmount(value)
  return amount > 0 ? `A partir de ${currency.format(amount)}` : 'Gratuita'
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
