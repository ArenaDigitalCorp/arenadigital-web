import type { ChampionshipStatus, DrawStatus } from '@/modules/championships/types'
import type { ChampionshipNotification, MyRegistration } from './types'

export const EVENTS_HOME = '/eventos'
export const ARENA_HOME = '/arena'
export const EVENTS_SIGN_IN = '/eventos/entrar'
export const EVENTS_SIGN_UP = '/eventos/cadastro'
export const EVENTS_FORGOT_PASSWORD = '/eventos/recuperar-senha'
export const EVENTS_NEW_PASSWORD = '/eventos/nova-senha'
export const EVENTS_MY_REGISTRATIONS = '/eventos/minhas-inscricoes'

const AUTH_PAGES = new Set([EVENTS_SIGN_IN, EVENTS_SIGN_UP, EVENTS_FORGOT_PASSWORD])
const PARSE_ORIGIN = 'http://eventos.invalid'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ARENA_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ARENA_SLUG_MAX_LENGTH = 80

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function isArenaSlug(value: unknown): value is string {
  return typeof value === 'string' && value.length <= ARENA_SLUG_MAX_LENGTH && ARENA_SLUG_PATTERN.test(value)
}

export function normalizeEventsPath(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) return null
  if (!value.startsWith('/') || value.startsWith('//') || /[\\\s\u0000-\u001f\u007f]/.test(value)) return null
  let url: URL
  try {
    url = new URL(value, PARSE_ORIGIN)
  } catch {
    return null
  }
  if (url.origin !== PARSE_ORIGIN) return null
  const underEvents = url.pathname === EVENTS_HOME || url.pathname.startsWith(`${EVENTS_HOME}/`)
  if (!underEvents && !url.pathname.startsWith(`${ARENA_HOME}/`)) return null
  return `${url.pathname}${url.search}${url.hash}`
}

export function isEventsPath(value: string | null | undefined): boolean {
  return normalizeEventsPath(value) !== null
}

export function postAuthPath(value: string | null | undefined): string {
  const path = normalizeEventsPath(value)
  if (!path) return EVENTS_HOME
  const pathname = path.split(/[?#]/, 1)[0]
  return AUTH_PAGES.has(pathname) ? EVENTS_HOME : path
}

function withNext(base: string, next: string | null | undefined) {
  const target = next ? postAuthPath(next) : EVENTS_HOME
  return target === EVENTS_HOME ? base : `${base}?next=${encodeURIComponent(target)}`
}

export type SignInNotice = 'link' | 'gestor' | 'perfil'

const SIGN_IN_NOTICES: ReadonlySet<string> = new Set<SignInNotice>(['link', 'gestor', 'perfil'])

export function isSignInNotice(value: unknown): value is SignInNotice {
  return typeof value === 'string' && SIGN_IN_NOTICES.has(value)
}

export function signInPath(next?: string | null, notice?: SignInNotice) {
  const base = withNext(EVENTS_SIGN_IN, next)
  return notice ? `${base}${base.includes('?') ? '&' : '?'}aviso=${notice}` : base
}

export function signUpPath(next?: string | null) {
  return withNext(EVENTS_SIGN_UP, next)
}

export function authCallbackPath(next: string) {
  return `/auth/callback?next=${encodeURIComponent(normalizeEventsPath(next) ?? EVENTS_HOME)}`
}

export function championshipPath(championshipId: string) {
  return `${EVENTS_HOME}/${championshipId}`
}

export function arenaPath(slug: string) {
  return `${ARENA_HOME}/${encodeURIComponent(slug)}`
}

export function arenaChampionshipPath(slug: string, championshipId: string) {
  return `${arenaPath(slug)}/evento/${encodeURIComponent(championshipId)}`
}

export function publicChampionshipPath(championship: { id: string; arena: { slug?: string | null } }) {
  const slug = championship.arena.slug
  return slug ? arenaChampionshipPath(slug, championship.id) : championshipPath(championship.id)
}

export function requestedChampionshipPath(params: { id: string; slug?: string }) {
  return params.slug === undefined ? championshipPath(params.id) : arenaChampionshipPath(params.slug, params.id)
}

export function withSearchParams(path: string, searchParams: Record<string, string | string[] | undefined>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(searchParams)) {
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, item)
  }
  const search = query.toString()
  return search ? `${path}?${search}` : path
}

export const PUBLIC_CIRCUIT_TABS = ['etapas', 'ranking', 'categorias'] as const

export type PublicCircuitTab = (typeof PUBLIC_CIRCUIT_TABS)[number]

export function publicCircuitTabFrom(value: string | string[] | undefined): PublicCircuitTab {
  const tab = Array.isArray(value) ? value[0] : value
  return PUBLIC_CIRCUIT_TABS.find(item => item === tab) ?? 'ranking'
}

export function circuitPath(circuitId: string, tab: PublicCircuitTab = 'ranking', categoryId?: string | null) {
  const base = `${EVENTS_HOME}/circuitos/${circuitId}`
  const query = new URLSearchParams()
  if (tab !== 'ranking') query.set('aba', tab)
  if (tab === 'ranking' && categoryId) query.set('categoria', categoryId)
  const search = query.toString()
  return search ? `${base}?${search}` : base
}

export function registrationPath(championshipId: string, categoryId?: string | null) {
  const base = `${EVENTS_HOME}/${championshipId}/inscricao`
  return categoryId ? `${base}?categoria=${encodeURIComponent(categoryId)}` : base
}

export function bracketPath(championshipId: string, categoryId?: string | null) {
  const base = `${EVENTS_HOME}/${championshipId}/chave`
  return categoryId ? `${base}?categoria=${encodeURIComponent(categoryId)}` : base
}

const PUBLIC_BRACKET_STATUSES: ReadonlySet<ChampionshipStatus> = new Set(['published', 'in_progress', 'finished'])

export function publicBracketVisible(status: ChampionshipStatus, category: { draw_status: DrawStatus }): boolean {
  return PUBLIC_BRACKET_STATUSES.has(status) && category.draw_status !== 'pending'
}

export function registrationBracketPath(registration: {
  championship: Pick<MyRegistration['championship'], 'id'>
  category: Pick<MyRegistration['category'], 'id' | 'bracket_visible'>
}): string | null {
  return registration.category.bracket_visible === true ? bracketPath(registration.championship.id, registration.category.id) : null
}

export function guestInvitePath(token: string) {
  return `${EVENTS_HOME}/convite/${token}`
}

export function paymentPath(registrationId: string) {
  return `${EVENTS_HOME}/inscricoes/${registrationId}/pagamento`
}

export function ticketOrderPaymentPath(orderId: string) {
  return `${EVENTS_HOME}/pedidos/${orderId}/pagamento`
}

const TICKET_ORDER_NOTIFICATIONS: ReadonlySet<ChampionshipNotification['type']> = new Set([
  'championship_ticket_order_paid',
  'championship_ticket_order_refunded',
  'championship_ticket_order_cancelled',
])

export function notificationPath(notification: Pick<ChampionshipNotification, 'type' | 'championship_id' | 'category_id' | 'order_id'>): string | null {
  if (TICKET_ORDER_NOTIFICATIONS.has(notification.type) && notification.order_id) return `${EVENTS_MY_REGISTRATIONS}#pedido-${notification.order_id}`
  if (!notification.championship_id) return null
  if (notification.type === 'championship_draw_published' && notification.category_id) {
    return bracketPath(notification.championship_id, notification.category_id)
  }
  return championshipPath(notification.championship_id)
}

export function singleParam(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value
  return first?.trim() ? first : null
}
