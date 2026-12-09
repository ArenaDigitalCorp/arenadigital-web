import { cartLines, holderIssues, holderSlots, type PurchaseIssues, type TicketCart } from '@/modules/athlete-events/ticket-cart'
import { boxOfficeDueCents } from '@/modules/athlete-events/ticket-orders'
import { formatChampionshipDateTime } from './datetime'
import { toCents } from './ticket-fee'
import { BUYER_EMAIL_PATTERN, MAX_TICKETS_PER_ITEM } from './ticketing-payload'
import type {
  ArenaTicketOrder,
  ChampionshipStatus,
  ChampionshipTicketing,
  CredentialList,
  CredentialListItem,
  CredentialLookup,
  CredentialOutcome,
  CredentialState,
  TicketOrderStatus,
  TicketType,
} from './types'

export interface TicketingKpiView {
  sold: number
  available: number
  orders: number
  buyers: number
  people: number
  cancelled: number
  arenaRevenueCents: number
  buyerPaidCents: number
  platformFeeCents: number
  pendingArenaCents: number
}

export function ticketingKpis(ticketing: Pick<ChampionshipTicketing, 'types' | 'summary'>): TicketingKpiView {
  const summary = ticketing.summary
  const arenaRevenueCents = toCents(Number(summary.ticket_revenue) || 0)
  const platformFeeCents = toCents(Number(summary.platform_fee_retained) || 0)
  const liveOrders = summary.orders_paid + summary.orders_pending
  return {
    sold: summary.tickets_sold,
    available: ticketing.types.filter(type => type.active).reduce((total, type) => total + Math.max(0, type.available), 0),
    orders: liveOrders,
    buyers: summary.buyers ?? liveOrders,
    people: summary.tickets_sold + summary.tickets_reserved,
    cancelled: summary.tickets_cancelled ?? 0,
    arenaRevenueCents,
    buyerPaidCents: summary.buyer_paid_total === undefined ? arenaRevenueCents + platformFeeCents : toCents(Number(summary.buyer_paid_total) || 0),
    platformFeeCents,
    pendingArenaCents: toCents(Number(summary.pending_arena_amount) || 0),
  }
}

export function peopleLabel(count: number): string {
  return `levando ${count} ${count === 1 ? 'pessoa' : 'pessoas'}`
}

export interface TicketTypeRowView {
  arenaCents: number
  buyerCents: number
  feeCents: number
  taken: number
  free: number
  percent: number
  barClass: string
  revenueCents: number
}

export function ticketTypeRow(
  type: Pick<TicketType, 'id' | 'price' | 'fee' | 'quantity' | 'paid' | 'reserved' | 'available'>,
  ticketing: Pick<ChampionshipTicketing, 'online_payment' | 'summary'>,
): TicketTypeRowView {
  const arenaCents = toCents(Number(type.price) || 0)
  const feeCents = ticketing.online_payment ? toCents(Number(type.fee) || 0) : 0
  const taken = type.paid + type.reserved
  const percent = Math.round((taken / Math.max(1, type.quantity)) * 100)
  const revenue = ticketing.summary.type_revenue?.[type.id]
  return {
    arenaCents,
    buyerCents: arenaCents + feeCents,
    feeCents,
    taken,
    free: Math.max(0, type.available),
    percent: Math.min(100, percent),
    barClass: percent >= 100 ? 'bg-arena-button' : 'bg-[#20B2AA]',
    revenueCents: revenue === undefined ? arenaCents * type.paid : toCents(Number(revenue) || 0),
  }
}

export const MANAGER_ORDER_STATUS_LABEL: Record<TicketOrderStatus, string> = {
  paid: 'Pago',
  pending_payment: 'Aguardando pagamento',
  cancelled: 'Cancelado',
  expired: 'Expirado',
}

export const MANAGER_ORDER_STATUS_CLASS: Record<TicketOrderStatus, string> = {
  paid: 'bg-emerald-50 text-emerald-700',
  pending_payment: 'bg-amber-50 text-amber-700',
  cancelled: 'bg-red-50 text-red-600',
  expired: 'bg-slate-100 text-slate-500',
}

export type OrderFilter = 'all' | TicketOrderStatus

const ORDER_CHIP_LABEL: Record<OrderFilter, string> = {
  all: 'Todos',
  paid: 'Pago',
  pending_payment: 'Pendente',
  cancelled: 'Cancelado',
  expired: 'Expirado',
}

export function orderChips(counts: Partial<Record<OrderFilter, number>> | null, active: OrderFilter): { value: OrderFilter; label: string; count: number | null }[] {
  const filters: OrderFilter[] = ['all', 'paid', 'pending_payment', 'cancelled']
  if ((counts?.expired ?? 0) > 0 || active === 'expired') filters.push('expired')
  return filters.map(value => ({ value, label: ORDER_CHIP_LABEL[value], count: counts ? (counts[value] ?? 0) : null }))
}

export function orderStatusAt(order: Pick<ArenaTicketOrder, 'status' | 'hold_expires_at'>, now: number): TicketOrderStatus {
  if (order.status !== 'pending_payment' || !order.hold_expires_at) return order.status
  const expiresAt = Date.parse(order.hold_expires_at)
  return Number.isFinite(expiresAt) && expiresAt <= now ? 'expired' : 'pending_payment'
}

export interface OrderMoneyView {
  buyerCents: number
  arenaCents: number
  feeCents: number
}

export function orderMoney(order: Pick<ArenaTicketOrder, 'subtotal' | 'fee_total'>): OrderMoneyView {
  const arenaCents = toCents(Number(order.subtotal) || 0)
  const feeCents = toCents(Number(order.fee_total) || 0)
  return { buyerCents: arenaCents + feeCents, arenaCents, feeCents }
}

export interface OrderItemLine {
  key: string
  quantity: number
  name: string
  holders: string[]
}

export function orderItemLines(order: Pick<ArenaTicketOrder, 'tickets'>): OrderItemLine[] {
  const lines = new Map<string, OrderItemLine>()
  for (const ticket of [...order.tickets].sort((a, b) => a.position - b.position)) {
    const line = lines.get(ticket.ticket_type_id) ?? { key: ticket.ticket_type_id, quantity: 0, name: ticket.type_name, holders: [] }
    line.quantity += 1
    const holder = ticket.holder_name?.trim()
    if (holder) line.holders.push(holder)
    lines.set(ticket.ticket_type_id, line)
  }
  return [...lines.values()]
}

export type TicketOrderAction = 'confirm' | 'cancel' | 'refund'

export function ticketOrderRowActions(
  order: Pick<ArenaTicketOrder, 'status' | 'hold_expires_at'>,
  championshipStatus: ChampionshipStatus,
  now: number,
): TicketOrderAction[] {
  if (championshipStatus === 'cancelled') return []
  const status = orderStatusAt(order, now)
  if (status === 'pending_payment') return ['confirm', 'cancel']
  if (status === 'expired') return ['confirm']
  if (status === 'paid') return ['refund']
  return []
}

export function counterSaleOpen(championship: { status: ChampionshipStatus; blocked_at?: string | null }): boolean {
  return (championship.status === 'published' || championship.status === 'in_progress') && !championship.blocked_at
}

export type RefundRoute = 'online' | 'cash' | 'none'

export function ticketRefundRoute(order: Pick<ArenaTicketOrder, 'status' | 'payment_status' | 'has_cash_entry'>): RefundRoute {
  if (order.status !== 'paid' || order.payment_status !== 'paid') return 'none'
  return order.has_cash_entry ? 'cash' : 'online'
}

export function ticketRefundCents(order: Pick<ArenaTicketOrder, 'status' | 'payment_status' | 'has_cash_entry' | 'subtotal' | 'fee_total' | 'payment'>): number {
  const route = ticketRefundRoute(order)
  if (route === 'cash') return boxOfficeDueCents(order)
  if (route === 'online') return order.payment?.amount_cents ?? orderMoney(order).buyerCents
  return 0
}

export type CredentialFilter = 'todas' | 'aguardando' | 'validadas' | 'bloqueadas'

export function credentialChips(list: Pick<CredentialList, 'summary' | 'total'> | null, searched: boolean): { value: CredentialFilter; label: string; count: number }[] {
  const summary = list?.summary ?? { valid: 0, checked_in: 0, payment_pending: 0, tickets: 0, registrants: 0 }
  const everyone = searched || !list ? summary.valid + summary.payment_pending : list.total
  return [
    { value: 'todas', label: 'Todos', count: everyone },
    { value: 'aguardando', label: 'Aguardando', count: Math.max(0, summary.valid - summary.checked_in) },
    { value: 'validadas', label: 'Entraram', count: summary.checked_in },
    { value: 'bloqueadas', label: 'Não liberados', count: summary.payment_pending },
  ]
}

export function credentialMatches(item: Pick<CredentialListItem, 'state' | 'checked_in_at'>, filter: CredentialFilter): boolean {
  if (filter === 'aguardando') return item.state === 'valid' && !item.checked_in_at
  if (filter === 'validadas') return item.state === 'valid' && Boolean(item.checked_in_at)
  if (filter === 'bloqueadas') return item.state === 'payment_pending' || item.state === 'registration_pending'
  return true
}

export const CREDENTIAL_BLOCK_REASON: Record<Exclude<CredentialState, 'valid'>, string> = {
  payment_pending: 'Pagamento do pedido pendente',
  registration_pending: 'Inscrição aguardando confirmação',
  cancelled: 'Ingresso cancelado',
}

export function credentialSituation(item: Pick<CredentialListItem, 'state' | 'checked_in_at'>): { text: string; className: string } {
  if (item.checked_in_at) return { text: `Entrou ${formatChampionshipDateTime(item.checked_in_at)}`, className: 'font-semibold text-emerald-700' }
  if (item.state === 'valid') return { text: 'Aguardando', className: 'text-arena-navy-800/55' }
  if (item.state === 'cancelled') return { text: CREDENTIAL_BLOCK_REASON.cancelled, className: 'font-semibold text-red-600' }
  return { text: CREDENTIAL_BLOCK_REASON[item.state], className: 'font-semibold text-amber-700' }
}

export function credentialDescription(item: Pick<CredentialListItem, 'label' | 'category_label'>): string {
  return [item.label, item.category_label].filter(Boolean).join(' · ')
}

export function entryProgress(summary: CredentialList['summary']): { value: string; detail: string } {
  const percent = summary.valid ? Math.round((summary.checked_in / summary.valid) * 100) : 0
  return { value: `${summary.checked_in}/${summary.valid}`, detail: `${percent}% do público esperado` }
}

export type CredentialTone = 'success' | 'warning' | 'danger'

export interface CredentialResultView {
  tone: CredentialTone
  title: string
  text: string
  canConfirm: boolean
}

const OUTCOME_TITLE: Record<CredentialOutcome, string> = {
  released: 'Ingresso válido',
  already_used: 'Ingresso já utilizado',
  payment_pending: 'Entrada não liberada',
  registration_pending: 'Entrada não liberada',
  cancelled: 'Ingresso cancelado',
  other_event: 'QR de outro evento',
  not_found: 'Código não encontrado',
}

export function credentialResult(result: CredentialLookup, entryOpen: boolean): CredentialResultView {
  const name = result.name ?? 'Portador'
  const title = OUTCOME_TITLE[result.outcome]
  if (result.outcome === 'released') {
    const description = result.kind === 'registrant' ? `Atleta — ${result.label ?? ''}` : (result.label ?? '')
    return { tone: 'success', title, text: `${name} · ${description}`, canConfirm: entryOpen }
  }
  if (result.outcome === 'already_used') {
    const by = result.checked_in_by_name ? ` (${result.checked_in_by_name})` : ''
    return { tone: 'danger', title, text: `Já utilizado em ${formatChampionshipDateTime(result.checked_in_at)}${by}. ${name}.`, canConfirm: false }
  }
  if (result.outcome === 'payment_pending' || result.outcome === 'registration_pending') {
    return { tone: 'warning', title, text: `${name}: ${CREDENTIAL_BLOCK_REASON[result.outcome]}.`, canConfirm: false }
  }
  if (result.outcome === 'cancelled') {
    const reference = result.reference ? ` O pedido ${result.reference} foi cancelado.` : ''
    return { tone: 'danger', title, text: `${name}: este ingresso não vale para entrada.${reference}`, canConfirm: false }
  }
  if (result.outcome === 'other_event') return { tone: 'danger', title, text: 'Este QR é de outro evento.', canConfirm: false }
  return { tone: 'danger', title, text: `Nenhum ingresso com o código ${result.credential_code ?? ''}.`.replace(' .', '.'), canConfirm: false }
}

export function checkInSucceeded(result: Pick<CredentialLookup, 'checked_in'> | null | undefined): boolean {
  return result?.checked_in === true
}

type CounterType = Pick<TicketType, 'id' | 'name' | 'price' | 'fee' | 'state' | 'available' | 'per_buyer_limit' | 'requires_holder_name' | 'active'>

export function counterTypes<T extends CounterType>(types: readonly T[]): T[] {
  return types.filter(type => type.state !== 'inactive' && type.active).map(type => ({ ...type, fee: 0 }))
}

export function counterMax(type: Pick<TicketType, 'state' | 'active' | 'available' | 'per_buyer_limit'>): number {
  if (type.state === 'inactive' || !type.active) return 0
  return Math.max(0, Math.min(type.available, type.per_buyer_limit, MAX_TICKETS_PER_ITEM))
}

export function counterUnavailableLabel(type: Pick<TicketType, 'available'>): string | null {
  return type.available <= 0 ? 'Esgotado' : null
}

export interface CounterBuyer {
  name: string
  email: string
}

export interface CounterSalePayload {
  championshipId: string
  items: { ticket_type_id: string; quantity: number; holder_names?: string[] }[]
  buyerName: string
  buyerEmail: string | null
  paymentMethodId: string | null
}

export function counterBuyerIssues(buyer: CounterBuyer): PurchaseIssues {
  const issues: Record<string, string> = {}
  const name = buyer.name.trim()
  if (!name) issues.name = 'Informe o nome do comprador.'
  else if (name.length > 120) issues.name = 'O nome do comprador deve ter no máximo 120 caracteres.'
  const email = buyer.email.trim()
  if (email && (email.length > 200 || !BUYER_EMAIL_PATTERN.test(email))) issues.email = 'E-mail inválido.'
  return issues
}

export function counterIssues(cart: TicketCart, types: readonly CounterType[], buyer: CounterBuyer): PurchaseIssues {
  return { ...counterBuyerIssues(buyer), ...holderIssues(cart, types) }
}

export function counterPaymentIssue(totalCents: number, paymentMethodId: string): string | null {
  return totalCents > 0 && !paymentMethodId ? 'Escolha a forma de pagamento.' : null
}

export function counterPayload(
  championshipId: string,
  cart: TicketCart,
  types: readonly CounterType[],
  buyer: CounterBuyer,
  paymentMethodId: string,
  totalCents: number,
): CounterSalePayload {
  const email = buyer.email.trim().toLowerCase()
  return {
    championshipId,
    items: cartLines(cart, types).map(({ type, line }) =>
      type.requires_holder_name
        ? { ticket_type_id: type.id, quantity: line.quantity, holder_names: holderSlots(line).map(name => name.trim()) }
        : { ticket_type_id: type.id, quantity: line.quantity },
    ),
    buyerName: buyer.name.trim(),
    buyerEmail: email || null,
    paymentMethodId: totalCents > 0 ? paymentMethodId || null : null,
  }
}

export function counterSignature(payload: CounterSalePayload): string {
  return JSON.stringify(payload)
}
