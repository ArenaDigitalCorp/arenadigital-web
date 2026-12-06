'use client'

import { useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Clock, Loader2, Search, UserRound, Wallet, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import { COMPOSITION_LABEL } from '@/modules/championships/labels'
import { findPartnerAction, registerEntryAction } from '../actions'
import { categoryDetails, feeAmount, formatFee } from '../format'
import { EVENTS_MY_REGISTRATIONS, championshipPath, paymentPath } from '../paths'
import { onlinePaymentAvailable, paymentOptionsLabel } from '../payment-phase'
import type { ChampionshipPartner, MyRegistration, PublicCategory, RegistrationWriteResult } from '../types'
import { validatePartnerEmail } from '../validation'
import { cardClass, errorBox, inputClass, labelClass, mutedText, noticeBox, primaryButton, secondaryButton } from './styles'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'

function newOperationId() {
  return crypto.randomUUID()
}

export function RegistrationStatusCard({ championshipId, registration }: { championshipId: string; registration: MyRegistration }) {
  const pending = registration.status === 'pending_payment'
  const payOnline = pending && onlinePaymentAvailable(registration)
  return (
    <div className={cn(cardClass, 'space-y-5 p-6 text-center')}>
      {pending ? <Clock className="mx-auto h-12 w-12 text-amber-600" /> : <CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />}
      <div className="space-y-2">
        <h2 className="font-heading text-xl font-bold text-arena-navy-800">{pending ? 'Vaga reservada' : 'Inscrição confirmada'}</h2>
        <p className={mutedText}>
          {pending
            ? `Pague ${formatFee(registration.fee)} ${paymentOptionsLabel(registration)}${registration.hold_expires_at ? ` até ${formatChampionshipDateTime(registration.hold_expires_at)}` : ''} para confirmar. Depois desse prazo a vaga é liberada.`
            : `${registration.category.name} · ${registration.members.map(member => member.name).join(' e ')}`}
        </p>
      </div>
      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        {payOnline && (
          <Link href={paymentPath(registration.id)} className={primaryButton}>
            <Wallet className="h-4 w-4" /> Pagar agora
          </Link>
        )}
        <Link href={EVENTS_MY_REGISTRATIONS} className={payOnline ? secondaryButton : primaryButton}>
          Ver minhas inscrições
        </Link>
        <Link href={championshipPath(championshipId)} className={secondaryButton}>
          Voltar ao campeonato
        </Link>
      </div>
    </div>
  )
}

export function RegistrationForm({ championshipId, category }: { championshipId: string; category: PublicCategory }) {
  const router = useRouter()
  const operationId = useRef<string>('')
  const [partnerEmail, setPartnerEmail] = useState('')
  const [partner, setPartner] = useState<ChampionshipPartner | null>(null)
  const [searching, setSearching] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<RegistrationWriteResult | null>(null)
  const needsPartner = category.composition === 'double'
  const paid = feeAmount(category.fee) > 0

  function resetOperation() {
    operationId.current = ''
  }

  async function searchPartner(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const emailError = validatePartnerEmail(partnerEmail)
    if (emailError) {
      setError(emailError)
      return
    }
    setSearching(true)
    const result = await findPartnerAction(category.id, partnerEmail).catch(() => null)
    setSearching(false)
    if (!result) {
      setError(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      setError(result.error)
      return
    }
    resetOperation()
    setPartner(result.data)
  }

  function clearPartner() {
    resetOperation()
    setPartner(null)
    setError(null)
  }

  async function submit() {
    if (needsPartner && !partner) {
      setError('Busque o parceiro pelo e-mail antes de confirmar.')
      return
    }
    setError(null)
    setSubmitting(true)
    if (!operationId.current) operationId.current = newOperationId()
    const result = await registerEntryAction({
      championshipId,
      categoryId: category.id,
      partnerId: partner?.athlete_id ?? null,
      operationId: operationId.current,
    }).catch(() => null)
    setSubmitting(false)
    if (!result) {
      setError(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      if (result.code) resetOperation()
      setError(result.error)
      return
    }
    if (result.data.status === 'pending_payment' && onlinePaymentAvailable(result.data)) {
      router.push(paymentPath(result.data.id))
      return
    }
    setDone(result.data)
  }

  if (done) return <RegistrationStatusCard championshipId={championshipId} registration={done} />

  const details = categoryDetails(category)

  return (
    <div className={cn(cardClass, 'space-y-6 p-6')}>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">{COMPOSITION_LABEL[category.composition]}</p>
        <h2 className="font-heading text-xl font-bold text-arena-navy-800">{category.name}</h2>
        {details.length > 0 && <p className={mutedText}>{details.join(' · ')}</p>}
      </div>

      {needsPartner && (
        <div className="space-y-3">
          <p className={labelClass}>Parceiro da dupla</p>
          {partner ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-3">
              <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-teal-800">
                <UserRound className="h-4 w-4 shrink-0" />
                <span className="truncate">{partner.name}</span>
              </span>
              <button type="button" onClick={clearPartner} disabled={submitting} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline disabled:opacity-60">
                <X className="h-3.5 w-3.5" />
                Trocar
              </button>
            </div>
          ) : (
            <form onSubmit={searchPartner} className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="partner-email" className="sr-only">
                E-mail do parceiro
              </label>
              <input
                id="partner-email"
                type="email"
                autoComplete="off"
                inputMode="email"
                placeholder="E-mail da conta do parceiro"
                value={partnerEmail}
                onChange={event => setPartnerEmail(event.target.value)}
                className={inputClass}
                disabled={searching}
              />
              <button type="submit" className={cn(secondaryButton, 'shrink-0')} disabled={searching || !partnerEmail.trim()}>
                {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Buscar
              </button>
            </form>
          )}
          <p className="text-xs text-arena-navy-800/60">
            O parceiro precisa ter conta de atleta na Arena Digital. Ele verá a inscrição em “Minhas inscrições” e pode recusá-la enquanto as inscrições estiverem abertas.
          </p>
        </div>
      )}

      <dl className="space-y-2 rounded-lg bg-arena-navy-800/[0.03] p-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-arena-navy-800/60">Valor da inscrição</dt>
          <dd className="font-semibold text-arena-navy-800">{formatFee(category.fee)}</dd>
        </div>
        {paid && (
          <div className="flex justify-between gap-3">
            <dt className="text-arena-navy-800/60">Pagamento</dt>
            <dd className="text-right font-semibold text-arena-navy-800">
              Depois da reserva{category.cash_hold_hours ? `, em até ${category.cash_hold_hours} h` : ''}
            </dd>
          </div>
        )}
      </dl>

      {paid && <p className={noticeBox}>A vaga fica reservada até o prazo de pagamento. Pague online, com Pix ou cartão, logo após reservar, quando a arena aceitar, ou na arena. Sem pagamento no prazo, a vaga é liberada automaticamente.</p>}

      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}

      <button type="button" onClick={submit} className={cn(primaryButton, 'w-full')} disabled={submitting || (needsPartner && !partner)}>
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {paid ? 'Reservar vaga' : 'Confirmar inscrição'}
      </button>
    </div>
  )
}
