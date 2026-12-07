import { formatCents, toCents } from '@/modules/championships/ticket-fee'
import type { TicketOrder, TicketOrderStatus, TicketOrderTicket, TicketRefundReason } from '@/modules/championships/types'
import type { BuyerTicketOrder, MyRegistration } from './types'

export interface OrderTicketGroup {
  ticketTypeId: string
  label: string
  quantity: number
  unitCents: number
  amountCents: number
}

export const TICKET_ORDER_STATUS_LABEL: Record<TicketOrderStatus, string> = {
  paid: 'Ingressos emitidos',
  pending_payment: 'Aguardando pagamento',
  cancelled: 'Cancelado',
  expired: 'Expirado',
}

export const TICKET_ORDER_STATUS_CLASS: Record<TicketOrderStatus, string> = {
  paid: 'bg-emerald-50 text-emerald-700',
  pending_payment: 'bg-amber-50 text-amber-700',
  cancelled: 'bg-red-50 text-red-700',
  expired: 'bg-slate-100 text-slate-500',
}

export const TICKET_REFUND_CAUSE: Record<TicketRefundReason, string> = {
  arena_cancelled_order: 'A arena cancelou este pedido.',
  championship_cancelled: 'O campeonato foi cancelado.',
  order_cancelled: 'O pagamento chegou depois do cancelamento do pedido.',
  duplicate_paid_order: 'Recebemos um segundo pagamento para este pedido.',
  late_payment_closed: 'O pagamento chegou depois do fim das vendas.',
  late_payment_capacity_conflict: 'O pagamento chegou depois do prazo e os ingressos já tinham esgotado.',
  late_payment_buyer_limit: 'O pagamento chegou depois do prazo e você já tinha atingido o limite de ingressos por comprador.',
}

export function ticketTypeLabel(ticket: Pick<TicketOrderTicket, 'type_name' | 'category_label' | 'lot_label'>): string {
  return [ticket.type_name, ticket.category_label, ticket.lot_label].filter(part => part && part.trim()).join(' · ')
}

export function ticketPriceLabel(cents: number): string {
  return cents > 0 ? formatCents(cents) : 'Grátis'
}

export function ticketCountLabel(count: number): string {
  return count === 1 ? '1 ingresso' : `${count} ingressos`
}

export function groupOrderTickets(tickets: readonly TicketOrderTicket[]): OrderTicketGroup[] {
  const groups = new Map<string, OrderTicketGroup>()
  for (const ticket of [...tickets].sort((a, b) => a.position - b.position)) {
    const unitCents = toCents(Number(ticket.unit_price) || 0)
    const key = `${ticket.ticket_type_id}:${unitCents}`
    const group = groups.get(key)
    if (group) {
      group.quantity += 1
      group.amountCents += unitCents
    } else {
      groups.set(key, { ticketTypeId: ticket.ticket_type_id, label: ticketTypeLabel(ticket), quantity: 1, unitCents, amountCents: unitCents })
    }
  }
  return [...groups.values()]
}

export function ticketOrderItemsLabel(tickets: readonly TicketOrderTicket[]): string {
  return groupOrderTickets(tickets).map(group => `${group.quantity}× ${group.label}`).join(', ')
}

export function ticketOrderStatusAt(order: Pick<TicketOrder, 'status' | 'hold_expires_at'>, now: number): TicketOrderStatus {
  if (order.status !== 'pending_payment' || !order.hold_expires_at) return order.status
  return Date.parse(order.hold_expires_at) > now ? order.status : 'expired'
}

export function ticketOrderOnlinePayable(order: Pick<BuyerTicketOrder, 'status' | 'pix_available' | 'card_available'>): boolean {
  return order.status === 'pending_payment' && (order.pix_available || order.card_available)
}

export function boxOfficeDueCents(order: Pick<TicketOrder, 'subtotal'>): number {
  return toCents(Number(order.subtotal) || 0)
}

export type MyAreaEntry = { kind: 'registration'; createdAt: string; registration: MyRegistration } | { kind: 'order'; createdAt: string; order: BuyerTicketOrder }

export function myAreaEntries(registrations: readonly MyRegistration[], orders: readonly BuyerTicketOrder[]): MyAreaEntry[] {
  const entries: MyAreaEntry[] = [
    ...registrations.map(registration => ({ kind: 'registration' as const, createdAt: registration.created_at, registration })),
    ...orders.map(order => ({ kind: 'order' as const, createdAt: order.created_at, order })),
  ]
  return entries.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

export function registrantCredentialHolder(registration: Pick<MyRegistration, 'credential' | 'members'>): string | null {
  const position = Number(/-A(\d+)$/.exec(registration.credential?.code ?? '')?.[1])
  return registration.members.find(member => member.position === position)?.name ?? null
}

export type TicketValidity = 'checked_in' | 'valid' | 'pending' | 'void'

export function ticketValidity(ticket: Pick<TicketOrderTicket, 'checked_in_at'>, orderStatus: TicketOrderStatus): TicketValidity {
  if (orderStatus === 'cancelled' || orderStatus === 'expired') return 'void'
  if (orderStatus !== 'paid') return 'pending'
  return ticket.checked_in_at ? 'checked_in' : 'valid'
}
