'use client'

import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import { formatCents, toCents } from '@/modules/championships/ticket-fee'
import { createTicketOrderPaymentAction, readTicketOrderPaymentAction, refreshTicketOrderPaymentAction } from '../actions'
import { EVENTS_MY_REGISTRATIONS, championshipPath } from '../paths'
import { ticketOrderChargeView } from '../payment-phase'
import { TICKET_REFUND_CAUSE, groupOrderTickets, ticketCountLabel } from '../ticket-orders'
import type { BuyerTicketOrder, TicketOrderPaymentView } from '../types'
import { ChargeCheckout, ChargeOutcome, refundNotice, type ChargeActions, type ChargeCopy, type ChargeOutcomePhase } from './ChargeCheckout'
import { noticeBox } from './styles'

const TICKET_ORDER_ACTIONS: ChargeActions<TicketOrderPaymentView> = {
  read: readTicketOrderPaymentAction,
  refresh: refreshTicketOrderPaymentAction,
  create: createTicketOrderPaymentAction,
}

const TICKET_ORDER_COPY: ChargeCopy = {
  qrAlt: 'QR Code Pix do pedido de ingressos',
  reserved: 'Os ingressos ficam reservados',
  released: 'os ingressos são liberados',
}

const MY_TICKETS_LINK = { href: EVENTS_MY_REGISTRATIONS, label: 'Ver meus ingressos' }

export function ticketOrderRefundNotice(order: Pick<BuyerTicketOrder, 'payment'>) {
  const payment = order.payment
  return refundNotice(payment, payment?.refund_reason ? TICKET_REFUND_CAUSE[payment.refund_reason] : null)
}

function OrderSummary({ order }: { order: BuyerTicketOrder }) {
  const groups = groupOrderTickets(order.tickets)
  const feeCents = toCents(order.fee_total)
  return (
    <div className="space-y-3 rounded-xl bg-slate-50 p-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-arena-navy-800/45">Total</p>
        <p className="text-3xl font-black text-arena-navy-800">{formatCents(toCents(order.total))}</p>
        <p className="text-xs text-arena-navy-800/50">
          Pedido {order.code} · {ticketCountLabel(order.tickets.length)}
        </p>
      </div>
      <ul className="space-y-1 border-t border-arena-navy-800/10 pt-3 text-sm text-arena-navy-800/80">
        {groups.map(group => (
          <li key={`${group.ticketTypeId}:${group.unitCents}`} className="flex items-start justify-between gap-3">
            <span>
              {group.quantity}× {group.label}
            </span>
            <span className="shrink-0 tabular-nums">{formatCents(group.amountCents)}</span>
          </li>
        ))}
        {feeCents > 0 && (
          <li className="flex items-start justify-between gap-3 text-arena-navy-800/60">
            <span>Taxa de serviço</span>
            <span className="shrink-0 tabular-nums">{formatCents(feeCents)}</span>
          </li>
        )}
      </ul>
    </div>
  )
}

function TicketOrderOutcome({ phase, order }: { phase: ChargeOutcomePhase; order: BuyerTicketOrder }) {
  const refund = ticketOrderRefundNotice(order)
  const backHref = championshipPath(order.championship.id)
  const hold = order.hold_expires_at ? formatChampionshipDateTime(order.hold_expires_at) : null
  const count = ticketCountLabel(order.tickets.length)

  if (phase === 'confirmed') {
    return (
      <ChargeOutcome icon={<CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />} title="Ingressos emitidos" primary={MY_TICKETS_LINK} backHref={backHref}>
        <p>
          Pedido <strong className="text-arena-navy-800">{order.code}</strong> confirmado: {count} para {order.championship.name}. O QR Code de cada ingresso está em Minhas inscrições e ingressos.
        </p>
        {refund && <p className={noticeBox}>{refund}</p>}
      </ChargeOutcome>
    )
  }

  if (phase === 'cancelled') {
    return (
      <ChargeOutcome icon={<XCircle className="mx-auto h-12 w-12 text-slate-400" />} title="Pedido cancelado" primary={MY_TICKETS_LINK} backHref={backHref}>
        {order.cancel_reason && <p>Motivo: {order.cancel_reason}</p>}
        {refund && <p className={noticeBox}>{refund}</p>}
      </ChargeOutcome>
    )
  }

  if (phase === 'expired') {
    return (
      <ChargeOutcome icon={<Clock className="mx-auto h-12 w-12 text-red-500" />} title="Prazo de pagamento encerrado" primary={MY_TICKETS_LINK} backHref={backHref}>
        <p>Os ingressos foram liberados. Se ainda houver ingressos à venda, você pode fazer um novo pedido.</p>
        {refund && <p className={noticeBox}>{refund}</p>}
      </ChargeOutcome>
    )
  }

  return (
    <ChargeOutcome icon={<Clock className="mx-auto h-12 w-12 text-amber-600" />} title="Pagamento na bilheteria" primary={MY_TICKETS_LINK} backHref={backHref}>
      <p>
        O pagamento online não está disponível para este pedido. Pague {formatCents(toCents(order.total))} na bilheteria da arena{hold ? ` até ${hold}` : ''} informando o pedido {order.code}.
      </p>
    </ChargeOutcome>
  )
}

function renderSummary(view: TicketOrderPaymentView) {
  return <OrderSummary order={view.order} />
}

function renderOutcome(phase: ChargeOutcomePhase, view: TicketOrderPaymentView) {
  return <TicketOrderOutcome phase={phase} order={view.order} />
}

export function TicketOrderPayment({ initial }: { initial: TicketOrderPaymentView }) {
  return (
    <ChargeCheckout
      initial={initial}
      subjectId={initial.order.id}
      toCharge={ticketOrderChargeView}
      actions={TICKET_ORDER_ACTIONS}
      summary={renderSummary}
      outcome={renderOutcome}
      copy={TICKET_ORDER_COPY}
      laterHref={EVENTS_MY_REGISTRATIONS}
      backHref={championshipPath(initial.order.championship.id)}
    />
  )
}
