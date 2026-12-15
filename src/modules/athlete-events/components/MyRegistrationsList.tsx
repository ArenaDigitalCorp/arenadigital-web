'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, Ticket, Users } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { ChampionshipStatusBadge } from '@/modules/championships/components/ChampionshipStatusBadge'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import {
  ONLINE_PAYMENT_STATUS_TONE,
  PAYMENT_DISPLAY_LABEL,
  PAYMENT_DISPLAY_TONE,
  REFUND_REASON_LABEL,
  REGISTRATION_STATUS_LABEL,
  REGISTRATION_STATUS_TONE,
  onlinePaymentStatusLabel,
} from '@/modules/championships/labels'
import { paymentDisplayStatus } from '@/modules/championships/registrations'
import { formatCents } from '@/modules/championships/ticket-fee'
import { cancelRegistrationAction } from '../actions'
import { entryNames, formatShortPeriod, splitRegistrations } from '../format'
import { EVENTS_HOME, championshipPath, paymentPath, registrationBracketPath, ticketOrderPaymentPath } from '../paths'
import { onlinePaymentAvailable, paysAtVenue } from '../payment-phase'
import {
  TICKET_ORDER_STATUS_CLASS,
  TICKET_ORDER_STATUS_LABEL,
  boxOfficeDueCents,
  myAreaEntries,
  registrantCredentialHolder,
  ticketOrderItemsLabel,
  ticketOrderOnlinePayable,
  ticketOrderStatusAt,
} from '../ticket-orders'
import type { BuyerTicketOrder, MyRegistration } from '../types'
import { ChampionshipCover } from './ChampionshipCover'
import { EmptyState } from './EmptyState'
import { GuestInvites } from './GuestInvites'
import { ticketOrderRefundNotice } from './TicketOrderPayment'
import { RegistrantPass, TicketPassList } from './TicketPassList'
import { errorBox, inputClass, labelClass, primaryButton, secondaryButton } from './styles'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'

function CancelPanel({ registration, onClose }: { registration: MyRegistration; onClose: () => void }) {
  const router = useRouter()
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const declining = !registration.registered_by_me
  const group = registration.category.composition === 'team' ? 'equipe' : 'dupla'

  async function confirm() {
    setError(null)
    setPending(true)
    const result = await cancelRegistrationAction(registration.id, reason.trim() || null).catch(() => null)
    setPending(false)
    if (!result) {
      setError(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      setError(result.error)
      return
    }
    toast.success(declining ? 'Inscrição recusada.' : 'Inscrição cancelada.')
    onClose()
    router.refresh()
  }

  return (
    <div className="space-y-3 rounded-lg border border-red-200 bg-red-50/50 p-4">
      <p className="text-sm font-semibold text-arena-navy-800">
        {declining
          ? `Recusar esta inscrição? A ${group} inteira é cancelada e a vaga é liberada.`
          : entryNames(registration).length > 1
            ? `Cancelar esta inscrição? A ${group} inteira sai da categoria e a vaga é liberada.`
            : 'Cancelar esta inscrição? A vaga é liberada.'}
      </p>
      <div className="space-y-1.5">
        <label htmlFor={`cancel-reason-${registration.id}`} className={labelClass}>
          Motivo (opcional)
        </label>
        <textarea
          id={`cancel-reason-${registration.id}`}
          rows={2}
          maxLength={500}
          value={reason}
          onChange={event => setReason(event.target.value)}
          className={cn(inputClass, 'h-auto py-2')}
        />
      </div>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className={secondaryButton} disabled={pending}>
          Voltar
        </button>
        <button type="button" onClick={confirm} className={cn(primaryButton, 'bg-red-600 hover:bg-red-700')} disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {declining ? 'Recusar inscrição' : 'Cancelar inscrição'}
        </button>
      </div>
    </div>
  )
}

const chipClass = 'inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold'
const linkAction = 'text-xs font-semibold text-arena-button hover:underline'

function RegistrationCard({ registration, active, now }: { registration: MyRegistration; active: boolean; now: number }) {
  const [cancelling, setCancelling] = useState(false)
  const { championship, category } = registration
  const pending = registration.status === 'pending_payment' && active
  const status = registration.status === 'pending_payment' && !active ? 'expired' : registration.status
  const payment = paymentDisplayStatus({ ...registration, status }, now)
  const place = [formatShortPeriod(championship.starts_at, championship.ends_at), championship.arena_name].filter(Boolean).join(' · ')
  const bracketHref = registrationBracketPath(registration)

  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm sm:flex-row">
      <ChampionshipCover name={championship.name} bannerUrl={championship.banner_url} className="h-24 shrink-0 sm:h-auto sm:w-40" iconClassName="h-10 w-10" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={championshipPath(championship.id)} className="font-heading text-lg font-bold text-arena-navy-800 hover:text-arena-button">
              {championship.name}
            </Link>
            <p className="text-sm text-arena-navy-800/55">{place}</p>
          </div>
          <ChampionshipStatusBadge
            status={championship.status}
            startsAt={championship.starts_at}
            registrationState={category.registration_state}
            now={now}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Users className="h-4 w-4 text-arena-navy-800/40" aria-hidden />
          <span className="font-mono font-bold">{registration.code}</span>
          <span className="text-arena-navy-800/60">
            {category.name} · {registration.team_name ? `${registration.team_name}: ` : ''}
            {entryNames(registration).join(' / ')}
          </span>
          <span className={cn(chipClass, REGISTRATION_STATUS_TONE[status])}>{REGISTRATION_STATUS_LABEL[status]}</span>
          <span className={cn(chipClass, PAYMENT_DISPLAY_TONE[payment])}>{PAYMENT_DISPLAY_LABEL[payment]}</span>
          {pending && onlinePaymentAvailable(registration) && (
            <Link href={paymentPath(registration.id)} className={linkAction}>
              Pagar agora
            </Link>
          )}
        </div>
        {registration.pix && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-arena-navy-800/60">
            <span className={cn(chipClass, ONLINE_PAYMENT_STATUS_TONE[registration.pix.status])}>{onlinePaymentStatusLabel(registration.pix)}</span>
            {registration.pix.refund_reason && <span>{REFUND_REASON_LABEL[registration.pix.refund_reason]}</span>}
          </p>
        )}
        {pending && registration.hold_expires_at && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Pague {onlinePaymentAvailable(registration) ? (paysAtVenue(registration) ? 'pelo site, com Pix ou cartão, ou na arena' : 'pelo site, com Pix ou cartão') : 'na arena'} até {formatChampionshipDateTime(registration.hold_expires_at)} para garantir a vaga.
          </p>
        )}
        {!registration.registered_by_me && active && registration.can_cancel && (
          <p className="text-xs text-arena-navy-800/55">
            {category.composition === 'team'
              ? 'Você foi incluído nesta equipe pelo responsável. Se não combinou, recuse a inscrição: a recusa cancela a equipe inteira.'
              : 'Você foi incluído nesta dupla pelo seu parceiro. Se não combinou, recuse a inscrição.'}
          </p>
        )}
        {registration.cancel_reason && registration.status === 'cancelled' && (
          <p className="text-xs text-arena-navy-800/55">Motivo: {registration.cancel_reason}</p>
        )}
        {registration.credential && (
          <RegistrantPass credential={registration.credential} holder={registrantCredentialHolder(registration) ?? registration.code} category={category.name} />
        )}
        {registration.registered_by_me &&
          registration.guests?.map(guest =>
            guest.credential ? <RegistrantPass key={guest.position} credential={guest.credential} holder={guest.name} category={category.name} /> : null,
          )}
        {registration.registered_by_me && active && <GuestInvites registration={registration} />}
        {cancelling ? (
          <CancelPanel registration={registration} onClose={() => setCancelling(false)} />
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {bracketHref && (
              <Link href={bracketHref} className={linkAction}>
                Ver chave
              </Link>
            )}
            {active && registration.can_cancel && (
              <button type="button" onClick={() => setCancelling(true)} className="text-xs font-semibold text-red-600 hover:underline">
                {registration.registered_by_me ? 'Cancelar inscrição' : 'Recusar inscrição'}
              </button>
            )}
            {active && !registration.can_cancel && registration.status !== 'cancelled' && (
              <p className="text-xs text-arena-navy-800/55">Para cancelar, fale com a arena.</p>
            )}
          </div>
        )}
      </div>
    </li>
  )
}

function orderNotice(order: BuyerTicketOrder, online: boolean): string | null {
  if (!order.hold_expires_at) return null
  const hold = formatChampionshipDateTime(order.hold_expires_at)
  return online
    ? `Pague pelo site, com Pix ou cartão, até ${hold} para garantir os ingressos.`
    : `Pague ${formatCents(boxOfficeDueCents(order))} na bilheteria da arena até ${hold} informando o pedido ${order.code}.`
}

function TicketOrderCard({ order, now }: { order: BuyerTicketOrder; now: number }) {
  const { championship } = order
  const status = ticketOrderStatusAt(order, now)
  const pending = status === 'pending_payment'
  const online = pending && ticketOrderOnlinePayable(order)
  const notice = pending ? orderNotice(order, online) : null
  const refund = ticketOrderRefundNotice(order)
  const place = [formatShortPeriod(championship.starts_at, championship.ends_at), championship.arena_name].filter(Boolean).join(' · ')

  return (
    <li id={`pedido-${order.id}`} className="flex scroll-mt-24 flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm sm:flex-row">
      <ChampionshipCover name={championship.name} bannerUrl={championship.banner_url} className="h-24 shrink-0 sm:h-auto sm:w-40" iconClassName="h-10 w-10" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={championshipPath(championship.id)} className="font-heading text-lg font-bold text-arena-navy-800 hover:text-arena-button">
              {championship.name}
            </Link>
            <p className="text-sm text-arena-navy-800/55">{place}</p>
          </div>
          <ChampionshipStatusBadge status={championship.status} startsAt={championship.starts_at} now={now} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Ticket className="h-4 w-4 text-arena-navy-800/40" aria-hidden />
          <span className="font-mono font-bold">{order.code}</span>
          <span className="text-arena-navy-800/60">{ticketOrderItemsLabel(order.tickets)}</span>
          <span className={cn(chipClass, TICKET_ORDER_STATUS_CLASS[status])}>{TICKET_ORDER_STATUS_LABEL[status]}</span>
          {online && (
            <Link href={ticketOrderPaymentPath(order.id)} className={linkAction}>
              Pagar agora
            </Link>
          )}
        </div>
        {notice && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{notice}</p>}
        {refund && <p className="text-xs text-arena-navy-800/60">{refund}</p>}
        {order.cancel_reason && status === 'cancelled' && <p className="text-xs text-arena-navy-800/55">Motivo: {order.cancel_reason}</p>}
        <TicketPassList order={{ ...order, status }} compact />
      </div>
    </li>
  )
}

export function MyRegistrationsList({ registrations, orders, now }: { registrations: MyRegistration[]; orders: BuyerTicketOrder[]; now: number }) {
  if (!registrations.length && !orders.length) {
    return (
      <div className="rounded-2xl bg-white">
        <EmptyState
          icon={Ticket}
          title="Nada por aqui ainda"
          text="Inscreva-se num evento ou compre um ingresso para vê-lo aqui."
          action={
            <Link href={EVENTS_HOME} className="font-semibold text-arena-button hover:underline">
              Ver eventos
            </Link>
          }
        />
      </div>
    )
  }
  const activeIds = new Set(splitRegistrations(registrations, now).active.map(registration => registration.id))
  return (
    <ul className="space-y-4">
      {myAreaEntries(registrations, orders).map(entry =>
        entry.kind === 'registration' ? (
          <RegistrationCard key={entry.registration.id} registration={entry.registration} active={activeIds.has(entry.registration.id)} now={now} />
        ) : (
          <TicketOrderCard key={entry.order.id} order={entry.order} now={now} />
        ),
      )}
    </ul>
  )
}
