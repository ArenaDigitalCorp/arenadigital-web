'use client'

import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import type { RefundReason } from '@/modules/championships/types'
import { createRegistrationPaymentAction, readRegistrationPaymentAction, refreshRegistrationPaymentAction } from '../actions'
import { entryNames, formatFee } from '../format'
import { EVENTS_MY_REGISTRATIONS, championshipPath } from '../paths'
import { paysAtVenue, registrationChargeView } from '../payment-phase'
import type { MyRegistration, RegistrationPaymentView } from '../types'
import { ChargeCheckout, ChargeOutcome, refundNotice, type ChargeActions, type ChargeCopy, type ChargeOutcomePhase } from './ChargeCheckout'
import { noticeBox } from './styles'

const REFUND_CAUSE: Record<RefundReason, string> = {
  arena_cancelled_registration: 'A arena cancelou esta inscrição.',
  championship_cancelled: 'O campeonato foi cancelado.',
  registration_cancelled: 'O pagamento chegou depois do cancelamento da inscrição.',
  duplicate_paid_registration: 'Recebemos um segundo pagamento para esta inscrição.',
  late_payment_closed: 'O pagamento chegou depois do fim das inscrições.',
  late_payment_capacity_conflict: 'O pagamento chegou depois do prazo e a vaga já tinha sido ocupada.',
  late_payment_member_conflict: 'O pagamento chegou depois do prazo e a inscrição não pôde voltar: um dos atletas já estava inscrito na categoria ou a composição da categoria mudou.',
}

const REGISTRATION_ACTIONS: ChargeActions<RegistrationPaymentView> = {
  read: readRegistrationPaymentAction,
  refresh: refreshRegistrationPaymentAction,
  create: createRegistrationPaymentAction,
}

const REGISTRATION_COPY: ChargeCopy = {
  qrAlt: 'QR Code Pix da inscrição',
  reserved: 'A vaga fica reservada',
  released: 'a vaga é liberada',
}

const MY_REGISTRATIONS_LINK = { href: EVENTS_MY_REGISTRATIONS, label: 'Ver minhas inscrições' }

function registrationRefund(registration: MyRegistration) {
  const summary = registration.pix
  return refundNotice(summary, summary?.refund_reason ? REFUND_CAUSE[summary.refund_reason] : null)
}

function TotalBox({ registration }: { registration: MyRegistration }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-arena-navy-800/45">Total</p>
      <p className="text-3xl font-black text-arena-navy-800">{formatFee(registration.fee)}</p>
      <p className="text-xs text-arena-navy-800/50">
        Inscrição · {registration.category.name} · {entryNames(registration).join(' e ')}
      </p>
    </div>
  )
}

function RegistrationOutcome({ phase, registration }: { phase: ChargeOutcomePhase; registration: MyRegistration }) {
  const refund = registrationRefund(registration)
  const backHref = championshipPath(registration.championship.id)
  const hold = registration.hold_expires_at ? formatChampionshipDateTime(registration.hold_expires_at) : null

  if (phase === 'confirmed') {
    return (
      <ChargeOutcome icon={<CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />} title={registration.payment_status === 'paid' ? 'Pagamento confirmado' : 'Inscrição confirmada'} primary={MY_REGISTRATIONS_LINK} backHref={backHref}>
        <p>
          Sua inscrição em <strong className="text-arena-navy-800">{registration.category.name}</strong> está confirmada.
        </p>
        {refund && <p className={noticeBox}>{refund}</p>}
      </ChargeOutcome>
    )
  }

  if (phase === 'cancelled') {
    return (
      <ChargeOutcome icon={<XCircle className="mx-auto h-12 w-12 text-slate-400" />} title="Inscrição cancelada" primary={MY_REGISTRATIONS_LINK} backHref={backHref}>
        {registration.cancel_reason && <p>Motivo: {registration.cancel_reason}</p>}
        {refund && <p className={noticeBox}>{refund}</p>}
      </ChargeOutcome>
    )
  }

  if (phase === 'expired') {
    return (
      <ChargeOutcome icon={<Clock className="mx-auto h-12 w-12 text-red-500" />} title="Prazo de pagamento encerrado" primary={MY_REGISTRATIONS_LINK} backHref={backHref}>
        <p>A vaga foi liberada. Se ainda houver vagas, você pode fazer uma nova inscrição.</p>
        {refund && <p className={noticeBox}>{refund}</p>}
      </ChargeOutcome>
    )
  }

  return (
    <ChargeOutcome icon={<Clock className="mx-auto h-12 w-12 text-amber-600" />} title="Pagamento na arena" primary={MY_REGISTRATIONS_LINK} backHref={backHref}>
      <p>
        O pagamento online não está disponível para esta inscrição. Pague {formatFee(registration.fee)} na arena{hold ? ` até ${hold}` : ''} para confirmar a vaga.
      </p>
    </ChargeOutcome>
  )
}

function renderSummary(view: RegistrationPaymentView) {
  return <TotalBox registration={view.registration} />
}

function renderOutcome(phase: ChargeOutcomePhase, view: RegistrationPaymentView) {
  return <RegistrationOutcome phase={phase} registration={view.registration} />
}

export function RegistrationPayment({ initial }: { initial: RegistrationPaymentView }) {
  return (
    <ChargeCheckout
      initial={initial}
      subjectId={initial.registration.id}
      toCharge={registrationChargeView}
      actions={REGISTRATION_ACTIONS}
      summary={renderSummary}
      outcome={renderOutcome}
      copy={REGISTRATION_COPY}
      laterHref={EVENTS_MY_REGISTRATIONS}
      backHref={championshipPath(initial.registration.championship.id)}
      payAtVenue={paysAtVenue(initial.registration)}
    />
  )
}
