import { REFUND_REASON_LABEL, TICKET_REFUND_REASON_LABEL } from './labels'
import type { ChampionshipRegistration, PendingRefund, PendingTicketRefund } from './types'

export interface PendingRefundRow {
  key: string
  subject: string
  reason: string
  amountCents: number
  state: PendingRefund['state']
  attemptCount: number
  requestedAt: string
}

export function isPaidOnline(registration: Pick<ChampionshipRegistration, 'payment_status' | 'pix'>): boolean {
  return registration.payment_status === 'paid' && registration.pix?.status === 'paid' && !registration.pix.refund_state
}

export function onlineRefundChannel(registration: Pick<ChampionshipRegistration, 'pix'>): string {
  return registration.pix?.billing_type === 'CREDIT_CARD' ? 'no cartão' : 'pelo Pix'
}

export function refundableAmount(registration: Pick<ChampionshipRegistration, 'payment_status' | 'pix' | 'fee'>): number {
  return isPaidOnline(registration) && registration.pix ? registration.pix.amount_cents / 100 : Number(registration.fee)
}

export function pendingRefundRows(
  refunds: readonly PendingRefund[],
  ticketRefunds: readonly PendingTicketRefund[],
  registrationLabels: ReadonlyMap<string, string>,
): PendingRefundRow[] {
  const rows: PendingRefundRow[] = [
    ...refunds.map(refund => ({
      key: `registration:${refund.payment_id}`,
      subject: registrationLabels.get(refund.registration_id) ?? '—',
      reason: REFUND_REASON_LABEL[refund.reason],
      amountCents: refund.amount_cents,
      state: refund.state,
      attemptCount: refund.attempt_count,
      requestedAt: refund.requested_at,
    })),
    ...ticketRefunds.map(refund => ({
      key: `ticket:${refund.payment_id}`,
      subject: `Pedido ${refund.order_code}`,
      reason: TICKET_REFUND_REASON_LABEL[refund.reason],
      amountCents: refund.amount_cents,
      state: refund.state,
      attemptCount: refund.attempt_count,
      requestedAt: refund.requested_at,
    })),
  ]
  return rows.sort((a, b) => Date.parse(a.requestedAt) - Date.parse(b.requestedAt))
}
