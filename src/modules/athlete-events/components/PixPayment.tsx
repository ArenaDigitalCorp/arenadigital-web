'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, Clock, Copy, Loader2, QrCode, RotateCcw, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import type { RefundReason } from '@/modules/championships/types'
import { createRegistrationPixAction, readRegistrationPaymentAction, refreshRegistrationPixAction } from '../actions'
import { formatFee, memberNames } from '../format'
import { EVENTS_MY_REGISTRATIONS, championshipPath } from '../paths'
import { OPEN_CHARGE_PHASES, POLLING_PHASES, pixPhaseOf, timeMs, type PixPhase } from '../pix-phase'
import type { MyRegistration, RegistrationPaymentView } from '../types'
import { cardClass, errorBox, inputClass, mutedText, noticeBox, primaryButton, secondaryButton } from './styles'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'
const POLL_INTERVAL_MS = 5_000
const POLL_MAX_INTERVAL_MS = 30_000
const REMOTE_CHECK_EVERY = 6

const REFUND_CAUSE: Record<RefundReason, string> = {
  arena_cancelled_registration: 'A arena cancelou esta inscrição.',
  championship_cancelled: 'O campeonato foi cancelado.',
  registration_cancelled: 'O Pix foi pago depois do cancelamento da inscrição.',
  duplicate_paid_registration: 'Recebemos um segundo pagamento para esta inscrição.',
  late_payment_closed: 'O Pix chegou depois do fim das inscrições.',
  late_payment_capacity_conflict: 'O Pix chegou depois do prazo e a vaga já tinha sido ocupada.',
  late_payment_member_conflict: 'O Pix chegou depois do prazo e um dos atletas já estava inscrito na categoria com outra dupla.',
}

let clockNow = 0

function subscribeClock(onTick: () => void) {
  clockNow = Date.now()
  onTick()
  const id = setInterval(() => {
    clockNow = Date.now()
    onTick()
  }, 1_000)
  return () => clearInterval(id)
}

function readClock() {
  return clockNow
}

function readServerClock() {
  return 0
}

function countdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function refundNotice(registration: MyRegistration): string | null {
  const pix = registration.pix
  if (!pix?.refund_state) return null
  const cause = pix.refund_reason ? `${REFUND_CAUSE[pix.refund_reason]} ` : ''
  const amount = formatFee(pix.amount_cents / 100)
  return pix.refund_state === 'completed'
    ? `${cause}O valor de ${amount} foi estornado para a conta de origem do Pix.`
    : `${cause}O valor de ${amount} será estornado automaticamente para a conta de origem do Pix.`
}

function Outcome({ icon, title, children, registration }: { icon: ReactNode; title: string; children: ReactNode; registration: MyRegistration }) {
  return (
    <div className={cn(cardClass, 'space-y-5 p-6 text-center')}>
      {icon}
      <div className="space-y-2">
        <h2 className="font-heading text-xl font-bold text-arena-navy-800">{title}</h2>
        <div className={cn(mutedText, 'space-y-2')}>{children}</div>
      </div>
      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        <Link href={EVENTS_MY_REGISTRATIONS} className={primaryButton}>
          Ver minhas inscrições
        </Link>
        <Link href={championshipPath(registration.championship.id)} className={secondaryButton}>
          Voltar ao campeonato
        </Link>
      </div>
    </div>
  )
}

function TotalBox({ registration }: { registration: MyRegistration }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-arena-navy-800/45">Total</p>
      <p className="text-3xl font-black text-arena-navy-800">{formatFee(registration.fee)}</p>
      <p className="text-xs text-arena-navy-800/50">
        Inscrição · {registration.category.name} · {memberNames(registration.members)}
      </p>
    </div>
  )
}

export function PixPayment({ initial }: { initial: RegistrationPaymentView }) {
  const [view, setView] = useState(initial)
  const now = useSyncExternalStore(subscribeClock, readClock, readServerClock)
  const [creating, setCreating] = useState(false)
  const [checking, setChecking] = useState(false)
  const [failure, setFailure] = useState<{ phase: PixPhase; message: string } | null>(null)
  const expiredCheck = useRef<string | null>(null)
  const registrationId = initial.registration.id
  const { registration, payment } = view
  const phase = pixPhaseOf(view, now)
  const polling = POLLING_PHASES.has(phase)
  const error = failure?.phase === phase ? failure.message : null

  useEffect(() => {
    if (!polling) return
    let cancelled = false
    let delay = POLL_INTERVAL_MS
    let tick = 0
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      tick += 1
      const load = tick % REMOTE_CHECK_EVERY === 0 ? refreshRegistrationPixAction : readRegistrationPaymentAction
      const result = await load(registrationId).catch(() => null)
      if (cancelled) return
      if (result?.success) {
        setView(result.data)
        delay = POLL_INTERVAL_MS
      } else {
        delay = Math.min(POLL_MAX_INTERVAL_MS, delay * 2)
      }
      timer = setTimeout(poll, delay)
    }
    timer = setTimeout(poll, delay)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [polling, registrationId])

  const checkNow = useCallback(async () => {
    setChecking(true)
    const result = await refreshRegistrationPixAction(registrationId).catch(() => null)
    setChecking(false)
    if (result?.success) setView(result.data)
    return result
  }, [registrationId])

  useEffect(() => {
    if (!payment || payment.status !== 'pending' || registration.status !== 'pending_payment') return
    if (now === 0 || timeMs(payment.pix_expires_at) > now || expiredCheck.current === payment.id) return
    expiredCheck.current = payment.id
    void refreshRegistrationPixAction(registrationId)
      .catch(() => null)
      .then(result => {
        if (result?.success) setView(result.data)
      })
  }, [payment, registration.status, now, registrationId])

  async function generate() {
    setFailure(null)
    setCreating(true)
    const result = await createRegistrationPixAction(registrationId).catch(() => null)
    setCreating(false)
    if (result?.success) {
      setView(result.data)
      return
    }
    const latest = await readRegistrationPaymentAction(registrationId).catch(() => null)
    if (latest?.success) setView(latest.data)
    const shownPhase = latest?.success ? pixPhaseOf(latest.data, Date.now()) : phase
    if (OPEN_CHARGE_PHASES.has(shownPhase)) return
    setFailure({ phase: shownPhase, message: result ? result.error : CONNECTION_ERROR })
  }

  async function confirmPaid() {
    const result = await checkNow()
    if (result?.success && result.data.registration.status === 'pending_payment') {
      toast.info('Ainda não recebemos a confirmação do banco. A tela atualiza sozinha assim que o Pix for compensado.')
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code)
      toast.success('Código Pix copiado.')
    } catch {
      toast.error('Não foi possível copiar. Selecione o código e copie manualmente.')
    }
  }

  const refund = refundNotice(registration)
  const hold = registration.hold_expires_at ? formatChampionshipDateTime(registration.hold_expires_at) : null

  if (phase === 'confirmed') {
    return (
      <Outcome icon={<CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />} title={registration.payment_status === 'paid' ? 'Pagamento confirmado' : 'Inscrição confirmada'} registration={registration}>
        <p>
          Sua inscrição em <strong className="text-arena-navy-800">{registration.category.name}</strong> está confirmada.
        </p>
        {refund && <p className={noticeBox}>{refund}</p>}
      </Outcome>
    )
  }

  if (phase === 'cancelled') {
    return (
      <Outcome icon={<XCircle className="mx-auto h-12 w-12 text-slate-400" />} title="Inscrição cancelada" registration={registration}>
        {registration.cancel_reason && <p>Motivo: {registration.cancel_reason}</p>}
        {refund && <p className={noticeBox}>{refund}</p>}
      </Outcome>
    )
  }

  if (phase === 'expired') {
    return (
      <Outcome icon={<Clock className="mx-auto h-12 w-12 text-red-500" />} title="Prazo de pagamento encerrado" registration={registration}>
        <p>A vaga foi liberada. Se ainda houver vagas, você pode fazer uma nova inscrição.</p>
        {refund && <p className={noticeBox}>{refund}</p>}
      </Outcome>
    )
  }

  if (phase === 'unavailable') {
    return (
      <Outcome icon={<Clock className="mx-auto h-12 w-12 text-amber-600" />} title="Pagamento na arena" registration={registration}>
        <p>
          O pagamento por Pix não está disponível para esta inscrição. Pague {formatFee(registration.fee)} na arena{hold ? ` até ${hold}` : ''} para confirmar a vaga.
        </p>
      </Outcome>
    )
  }

  const qr = phase === 'qr' && payment?.pix_payload ? payment : null
  const remaining = qr ? timeMs(qr.pix_expires_at) - now : 0
  const hadCharge = payment !== null

  return (
    <div className={cn(cardClass, 'space-y-5 p-6')}>
      <TotalBox registration={registration} />

      <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-1 gap-2">
        <button
          type="button"
          role="radio"
          aria-checked
          className="flex items-center gap-2 rounded-lg border border-arena-button bg-arena-button/5 px-3 py-3 text-sm font-semibold text-arena-button"
        >
          <QrCode className="h-4 w-4" /> Pix
        </button>
      </div>

      {qr ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3">
            {qr.pix_qr_code_base64 && (
              <Image
                src={`data:image/png;base64,${qr.pix_qr_code_base64}`}
                alt="QR Code Pix da inscrição"
                width={220}
                height={220}
                unoptimized
                className="h-[220px] w-[220px] rounded-lg border border-arena-navy-800/10 bg-white p-2"
              />
            )}
            <p className="text-sm text-arena-navy-800/70">Escaneie o QR Code no app do seu banco ou use o Pix copia e cola.</p>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-sm font-semibold text-sky-800" aria-live="polite">
              <Clock className="h-4 w-4" /> {now === 0 ? 'Calculando validade…' : `Expira em ${countdown(remaining)}`}
            </p>
          </div>
          <div className="space-y-2">
            <label htmlFor="pix-payload" className="text-sm font-semibold text-arena-navy-800">
              Pix copia e cola
            </label>
            <textarea id="pix-payload" readOnly rows={3} value={qr.pix_payload ?? ''} onFocus={event => event.currentTarget.select()} className={cn(inputClass, 'h-auto resize-none break-all py-2 font-mono text-xs')} />
            <button type="button" onClick={() => copyCode(qr.pix_payload ?? '')} className={cn(primaryButton, 'w-full')}>
              <Copy className="h-4 w-4" /> Copiar código
            </button>
          </div>
          <p className="flex items-center justify-center gap-2 text-sm text-arena-navy-800/70" role="status">
            <Loader2 className="h-4 w-4 animate-spin" /> Aguardando a confirmação do pagamento…
          </p>
          <button type="button" onClick={confirmPaid} disabled={checking} className={cn(secondaryButton, 'w-full')}>
            {checking && <Loader2 className="h-4 w-4 animate-spin" />}
            Já paguei
          </button>
          {hold && <p className="text-center text-xs text-arena-navy-800/60">A vaga fica reservada até {hold}. Se o QR Code expirar, gere outro aqui.</p>}
        </div>
      ) : phase === 'retry' ? (
        <div className="space-y-3">
          <p className={noticeBox} role="status">
            Não conseguimos confirmar com o banco se o Pix foi criado. Tente de novo: se a cobrança já existir, o QR Code aparece na hora.
          </p>
          {error && (
            <p role="alert" className={errorBox}>
              {error}
            </p>
          )}
          <button type="button" onClick={generate} disabled={creating} className={cn(primaryButton, 'w-full')}>
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
            Tentar de novo
          </button>
          {hold && <p className="text-center text-xs text-arena-navy-800/60">Se continuar sem QR Code, pague na arena até {hold}. Depois desse prazo a vaga é liberada.</p>}
        </div>
      ) : phase === 'generating' ? (
        <p className="flex items-center justify-center gap-2 rounded-lg bg-sky-50 px-3 py-3 text-sm text-sky-800" role="status">
          <Loader2 className="h-4 w-4 animate-spin" /> Gerando o QR Code Pix…
        </p>
      ) : (
        <div className="space-y-3">
          {hadCharge && <p className={noticeBox}>O QR Code anterior expirou sem pagamento. Gere um novo para pagar.</p>}
          {error && (
            <p role="alert" className={errorBox}>
              {error}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <button type="button" onClick={generate} disabled={creating} className={cn(primaryButton, 'w-full')}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : hadCharge ? <RotateCcw className="h-4 w-4" /> : <QrCode className="h-4 w-4" />}
              {hadCharge ? 'Gerar novo QR Code' : 'Pagar com Pix'}
            </button>
            <Link href={EVENTS_MY_REGISTRATIONS} className={cn(secondaryButton, 'w-full')}>
              <Clock className="h-4 w-4" /> Reservar e pagar depois
            </Link>
            <Link href={championshipPath(registration.championship.id)} className="inline-flex h-10 items-center justify-center gap-1 text-sm font-semibold text-arena-navy-800/70 hover:text-arena-navy-800">
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Link>
          </div>
          {hold && <p className="text-center text-xs text-arena-navy-800/60">Se preferir, pague na arena até {hold}. Depois desse prazo a vaga é liberada.</p>}
        </div>
      )}
    </div>
  )
}
