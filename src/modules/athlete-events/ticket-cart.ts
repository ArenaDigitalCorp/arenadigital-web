import { formatCents, toCents } from '@/modules/championships/ticket-fee'
import { MAX_TICKETS_PER_ITEM, ticketPurchaseInputSchema } from '@/modules/championships/ticketing-payload'
import type { PublicTicketType, TicketTypeState } from '@/modules/championships/types'
import type { BuyerTicketOrder } from './types'

export interface CartLine {
  quantity: number
  holders: string[]
}

export type TicketCart = Readonly<Record<string, CartLine>>

export interface BuyerDraft {
  name: string
  email: string
}

export type PurchaseIssues = Readonly<Record<string, string>>

export interface TicketPurchaseItem {
  ticket_type_id: string
  quantity: number
  holder_names?: string[]
}

export interface TicketPurchasePayload {
  championshipId: string
  items: TicketPurchaseItem[]
  buyerName: string
  buyerEmail: string
}

type CartType = Pick<PublicTicketType, 'id' | 'price' | 'fee' | 'state' | 'available' | 'per_buyer_limit' | 'requires_holder_name'>

export const TICKET_STATE_LABEL: Record<TicketTypeState, string> = {
  soon: 'Em breve',
  on_sale: 'À venda',
  sold_out: 'Esgotado',
  closed: 'Vendas encerradas',
  inactive: 'Inativo',
}

export const TICKET_STATE_CLASS: Record<TicketTypeState, string> = {
  soon: 'bg-slate-100 text-slate-600',
  on_sale: 'bg-teal-50 text-teal-700',
  sold_out: 'bg-orange-50 text-orange-700',
  closed: 'bg-amber-50 text-amber-700',
  inactive: 'bg-slate-200/70 text-slate-500',
}

export const LOW_STOCK_THRESHOLD = 20

const buyerNameSchema = ticketPurchaseInputSchema.shape.buyerName
const buyerEmailSchema = ticketPurchaseInputSchema.shape.buyerEmail

export function holderSlots(line: CartLine): string[] {
  const slots: string[] = []
  for (let index = 0; index < line.quantity; index += 1) slots.push(line.holders[index] ?? '')
  return slots
}

export function ticketUnitCents(type: Pick<PublicTicketType, 'price' | 'fee'>): number {
  return toCents(Number(type.price) || 0) + toCents(Number(type.fee) || 0)
}

export function chargedTicketTypes<T extends Pick<PublicTicketType, 'fee'>>(types: readonly T[], onlinePayment: boolean): T[] {
  return types.map(type => (onlinePayment ? type : { ...type, fee: 0 }))
}

export function onSaleTicketsPriceLabel(types: readonly Pick<PublicTicketType, 'price' | 'fee' | 'state'>[]): string | null {
  const prices = types.filter(type => type.state === 'on_sale').map(ticketUnitCents)
  if (!prices.length) return null
  const paid = prices.filter(cents => cents > 0)
  if (!paid.length) return 'Grátis'
  const lowest = formatCents(Math.min(...paid))
  return new Set(prices).size > 1 ? `a partir de ${lowest}` : lowest
}

export function shortLocalDate(value: string | null | undefined): string {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(value ?? '')
  return match ? `${match[2]}/${match[1]}` : '—'
}

function holdOpen(holdExpiresAt: string | null, now: number): boolean {
  const expiresAt = holdExpiresAt ? Date.parse(holdExpiresAt) : Number.NaN
  return Number.isFinite(expiresAt) && expiresAt > now
}

function awaitingPayment(order: Pick<BuyerTicketOrder, 'status' | 'hold_expires_at'>, now: number): boolean {
  return order.status === 'pending_payment' && holdOpen(order.hold_expires_at, now)
}

export function ticketsHeldByType(orders: readonly BuyerTicketOrder[], championshipId: string, now: number): Map<string, number> {
  const held = new Map<string, number>()
  for (const order of orders) {
    if (order.championship.id !== championshipId || order.source !== 'online') continue
    if (order.status !== 'paid' && !awaitingPayment(order, now)) continue
    for (const ticket of order.tickets) held.set(ticket.ticket_type_id, (held.get(ticket.ticket_type_id) ?? 0) + 1)
  }
  return held
}

export function pendingTicketOrders(orders: readonly BuyerTicketOrder[], championshipId: string, now: number): BuyerTicketOrder[] {
  return orders.filter(order => order.championship.id === championshipId && awaitingPayment(order, now))
}

export function remainingForBuyer(type: Pick<PublicTicketType, 'per_buyer_limit'>, held: number): number {
  return Math.max(0, type.per_buyer_limit - held)
}

export function maxTickets(type: Omit<CartType, 'id' | 'price' | 'fee' | 'requires_holder_name'>, held: number): number {
  if (type.state !== 'on_sale') return 0
  return Math.max(0, Math.min(type.available, remainingForBuyer(type, held), MAX_TICKETS_PER_ITEM))
}

export function quantityOf(cart: TicketCart, typeId: string): number {
  return cart[typeId]?.quantity ?? 0
}

export function setTicketQuantity(cart: TicketCart, typeId: string, quantity: number, max: number): TicketCart {
  const next = Math.max(0, Math.min(Math.trunc(quantity) || 0, max))
  const { [typeId]: current, ...rest } = cart
  if (next === 0) return rest
  return { ...rest, [typeId]: { quantity: next, holders: (current?.holders ?? []).slice(0, next) } }
}

export function setTicketHolder(cart: TicketCart, typeId: string, index: number, name: string): TicketCart {
  const line = cart[typeId]
  if (!line || index < 0 || index >= line.quantity) return cart
  const holders = holderSlots(line)
  holders[index] = name
  return { ...cart, [typeId]: { ...line, holders } }
}

export function clampCart(cart: TicketCart, types: readonly CartType[], held: ReadonlyMap<string, number>): TicketCart {
  let next = cart
  for (const typeId of Object.keys(cart)) {
    const type = types.find(candidate => candidate.id === typeId)
    const max = type ? maxTickets(type, held.get(typeId) ?? 0) : 0
    if (quantityOf(next, typeId) > max) next = setTicketQuantity(next, typeId, max, max)
  }
  return next
}

export function cartLines<T extends CartType>(cart: TicketCart, types: readonly T[]): { type: T; line: CartLine }[] {
  return types.flatMap(type => {
    const line = cart[type.id]
    return line && line.quantity > 0 ? [{ type, line }] : []
  })
}

export function cartTicketCount(cart: TicketCart, types: readonly CartType[]): number {
  return cartLines(cart, types).reduce((total, { line }) => total + line.quantity, 0)
}

export function cartTotalCents(cart: TicketCart, types: readonly CartType[]): number {
  return cartLines(cart, types).reduce((total, { type, line }) => total + ticketUnitCents(type) * line.quantity, 0)
}

export function cartFeeCents(cart: TicketCart, types: readonly CartType[]): number {
  return cartLines(cart, types).reduce((total, { type, line }) => total + toCents(type.fee) * line.quantity, 0)
}

export function holderKey(typeId: string, index: number): string {
  return `${typeId}.${index}`
}

export function buyerIssues(buyer: BuyerDraft): PurchaseIssues {
  const issues: Record<string, string> = {}
  const name = buyerNameSchema.safeParse(buyer.name)
  if (!name.success) issues.name = name.error.issues[0]?.message ?? 'Informe o nome completo.'
  const email = buyerEmailSchema.safeParse(buyer.email)
  if (!email.success) issues.email = email.error.issues[0]?.message ?? 'E-mail inválido.'
  return issues
}

export function holderIssues(cart: TicketCart, types: readonly CartType[]): PurchaseIssues {
  const issues: Record<string, string> = {}
  for (const { type, line } of cartLines(cart, types)) {
    if (!type.requires_holder_name) continue
    for (let index = 0; index < line.quantity; index += 1) {
      if (!(line.holders[index] ?? '').trim()) issues[holderKey(type.id, index)] = 'Nome do portador.'
    }
  }
  return issues
}

export function purchasePayload(championshipId: string, cart: TicketCart, types: readonly CartType[], buyer: BuyerDraft): TicketPurchasePayload {
  return {
    championshipId,
    items: cartLines(cart, types).map(({ type, line }) => {
      const item: TicketPurchaseItem = { ticket_type_id: type.id, quantity: line.quantity }
      if (type.requires_holder_name) item.holder_names = holderSlots(line).map(name => name.trim())
      return item
    }),
    buyerName: buyer.name.trim(),
    buyerEmail: buyer.email.trim().toLowerCase(),
  }
}

export function purchaseSignature(payload: TicketPurchasePayload): string {
  return JSON.stringify(payload)
}

export function nextOperation(
  current: { signature: string; operationId: string } | null,
  signature: string,
  createId: () => string,
): { signature: string; operationId: string } {
  return current && current.signature === signature ? current : { signature, operationId: createId() }
}
