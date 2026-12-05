'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarDays, Loader2, MapPin, QrCode, Trophy, Users } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime, formatChampionshipPeriod } from '@/modules/championships/datetime'
import {
  COMPOSITION_LABEL,
  DIVISION_LABEL,
  PAYMENT_STATUS_LABEL,
  PIX_STATUS_LABEL,
  PIX_STATUS_TONE,
  REFUND_REASON_LABEL,
  REGISTRATION_STATUS_LABEL,
  REGISTRATION_STATUS_TONE,
} from '@/modules/championships/labels'
import { cancelRegistrationAction } from '../actions'
import { bannerStyle, formatFee, isActiveRegistration, memberNames, splitRegistrations } from '../format'
import { EVENTS_HOME, bracketPath, championshipPath, paymentPath } from '../paths'
import type { MyRegistration } from '../types'
import { cardClass, errorBox, inputClass, labelClass, mutedText, pillClass, primaryButton, secondaryButton } from './styles'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'

function CancelPanel({ registration, onClose }: { registration: MyRegistration; onClose: () => void }) {
  const router = useRouter()
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const declining = !registration.registered_by_me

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
          ? 'Recusar esta inscrição? A dupla é cancelada e a vaga é liberada.'
          : registration.members.length > 1
            ? 'Cancelar esta inscrição? A dupla inteira sai da categoria e a vaga é liberada.'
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

function RegistrationCard({ registration, active }: { registration: MyRegistration; active: boolean }) {
  const [cancelling, setCancelling] = useState(false)
  const { championship, category } = registration
  const period = formatChampionshipPeriod(championship.starts_at, championship.ends_at)
  const pending = registration.status === 'pending_payment' && active
  const status = registration.status === 'pending_payment' && !active ? 'expired' : registration.status
  const categoryLabel = [category.sport_name, category.name, category.division ? DIVISION_LABEL[category.division] : null, COMPOSITION_LABEL[category.composition]]
    .filter(Boolean)
    .join(' · ')
  const banner = bannerStyle(championship.banner_url)

  return (
    <li className={cn(cardClass, 'overflow-hidden')}>
      <div className="flex flex-col sm:flex-row">
        <div
          className="flex h-28 shrink-0 items-center justify-center bg-arena-navy-800 bg-cover bg-center sm:h-auto sm:w-40"
          style={banner}
          aria-hidden
        >
          {!banner && <Trophy className="h-8 w-8 text-white/40" />}
        </div>
        <div className="min-w-0 flex-1 space-y-3 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <Link href={championshipPath(championship.id)} className="font-heading text-lg font-bold text-arena-navy-800 hover:underline">
                {championship.name}
              </Link>
              <p className={mutedText}>{categoryLabel}</p>
            </div>
            <span className={cn(pillClass, REGISTRATION_STATUS_TONE[status])}>{REGISTRATION_STATUS_LABEL[status]}</span>
          </div>
          <ul className="space-y-1 text-sm text-arena-navy-800/70">
            {period && (
              <li className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 shrink-0" />
                {period}
              </li>
            )}
            {championship.arena_name && (
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0" />
                {championship.arena_name}
              </li>
            )}
            <li className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0" />
              {memberNames(registration.members)}
            </li>
          </ul>
          <p className="text-sm text-arena-navy-800/70">
            Inscrição: <strong className="text-arena-navy-800">{formatFee(registration.fee)}</strong>
            {registration.payment_status !== 'not_required' && <> · Pagamento: {PAYMENT_STATUS_LABEL[registration.payment_status]}</>}
          </p>
          {registration.pix && (
            <p className="flex flex-wrap items-center gap-2 text-xs text-arena-navy-800/70">
              <span className={cn(pillClass, PIX_STATUS_TONE[registration.pix.status])}>{PIX_STATUS_LABEL[registration.pix.status]}</span>
              {registration.pix.refund_reason && <span>{REFUND_REASON_LABEL[registration.pix.refund_reason]}</span>}
            </p>
          )}
          {pending && registration.hold_expires_at && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Pague {registration.pix_available ? 'com Pix ou na arena' : 'na arena'} até {formatChampionshipDateTime(registration.hold_expires_at)} para confirmar a vaga.
            </p>
          )}
          {!registration.registered_by_me && active && registration.can_cancel && (
            <p className="text-xs text-arena-navy-800/60">Você foi incluído nesta dupla pelo seu parceiro. Se não combinou, recuse a inscrição.</p>
          )}
          {registration.cancel_reason && registration.status === 'cancelled' && <p className="text-xs text-arena-navy-800/60">Motivo: {registration.cancel_reason}</p>}
          {cancelling ? (
            <CancelPanel registration={registration} onClose={() => setCancelling(false)} />
          ) : (
            <div className="flex flex-wrap gap-2">
              {pending && registration.pix_available && (
                <Link href={paymentPath(registration.id)} className={cn(primaryButton, 'h-9 px-3 text-xs')}>
                  <QrCode className="h-4 w-4" /> Pagar com Pix
                </Link>
              )}
              {championship.status !== 'published' && championship.status !== 'draft' && (
                <Link href={bracketPath(championship.id, category.id)} className={cn(secondaryButton, 'h-9 px-3 text-xs')}>
                  Ver chave
                </Link>
              )}
              {active && registration.can_cancel && (
                <button type="button" onClick={() => setCancelling(true)} className={cn(secondaryButton, 'h-9 px-3 text-xs text-red-700')}>
                  {registration.registered_by_me ? 'Cancelar inscrição' : 'Recusar inscrição'}
                </button>
              )}
              {active && !registration.can_cancel && registration.status !== 'cancelled' && (
                <p className="text-xs text-arena-navy-800/60">Para cancelar, fale com a arena.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

export function MyRegistrationsList({ registrations }: { registrations: MyRegistration[] }) {
  const { active, past } = splitRegistrations(registrations)
  if (!registrations.length) {
    return (
      <div className={cn(cardClass, 'space-y-4 p-8 text-center')}>
        <Trophy className="mx-auto h-10 w-10 text-arena-navy-800/30" />
        <p className={mutedText}>Você ainda não tem inscrições.</p>
        <Link href={EVENTS_HOME} className={primaryButton}>
          Ver campeonatos
        </Link>
      </div>
    )
  }
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="font-heading text-lg font-bold text-arena-navy-800">Ativas</h2>
        {active.length ? (
          <ul className="space-y-4">
            {active.map(registration => (
              <RegistrationCard key={registration.id} registration={registration} active={isActiveRegistration(registration)} />
            ))}
          </ul>
        ) : (
          <p className={mutedText}>Nenhuma inscrição ativa.</p>
        )}
      </section>
      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-heading text-lg font-bold text-arena-navy-800">Anteriores</h2>
          <ul className="space-y-4">
            {past.map(registration => (
              <RegistrationCard key={registration.id} registration={registration} active={false} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
