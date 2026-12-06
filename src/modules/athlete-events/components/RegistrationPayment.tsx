'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, Clock, Copy, CreditCard, ExternalLink, Loader2, QrCode, RotateCcw, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import type { RefundReason } from '@/modules/championships/types'
import { createRegistrationPaymentAction, readRegistrationPaymentAction, refreshRegistrationPaymentAction } from '../actions'
import { formatFee, memberNames } from '../format'
import { EVENTS_MY_REGISTRATIONS, championshipPath } from '../paths'
import {
  LOCKED_METHOD_PHASES,
  OPEN_CHARGE_PHASES,
  POLLING_PHASES,
  availableMethods,
  billingTypeOf,
  chargeExpiresAt,
  defaultPaymentMethod,
  methodOfCharge,
  paymentPhaseOf,
  safeInvoiceUrl,
  timeMs,
  type PaymentMethod,
  type PaymentPhase,
} from '../payment-phase'
import type { MyRegistration, RegistrationPaymentView } from '../types'
import { cardClass, errorBox, inputClass, mutedText, noticeBox, primaryButton, secondaryButton } from './styles'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'
const POLL_INTERVAL_MS = 5_000
const POLL_MAX_INTERVAL_MS = 30_000
const REMOTE_CHECK_EVERY = 6

const METHOD_LABEL: Record<PaymentMethod, string> = { pix: 'Pix', card: 'Cartão' }
const METHOD_CHARGE_LABEL: Record<PaymentMethod, string> = { pix: 'Pix', card: 'no cartão' }
const PENDING_CONFIRMATION_TOAST: Record<PaymentMethod, string> = {
  pix: 'Ainda não recebemos a confirmação do banco. A tela atualiza sozinha assim que o Pix for compensado.',
  card: 'Ainda não recebemos a confirmação do cartão. A tela atualiza sozinha assim que o pagamento for aprovado.',
}

const REFUND_CAUSE: Record<RefundReason, string> = {
  arena_cancelled_registration: 'A arena cancelou esta inscrição.',
  championship_cancelled: 'O campeonato foi cancelado.',
  registration_cancelled: 'O pagamento chegou depois do cancelamento da inscrição.',
  duplicate_paid_registration: 'Recebemos um segundo pagamento para esta inscrição.',
  late_payment_closed: 'O pagamento chegou depois do fim das inscrições.',
  late_payment_capacity_conflict: 'O pagamento chegou depois do prazo e a vaga já tinha sido ocupada.',
  late_payment_member_conflict: 'O pagamento chegou depois do prazo e um dos atletas já estava inscrito na categoria com outra dupla.',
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
  const summary = registration.pix
  if (!summary?.refund_state) return null
  const cause = summary.refund_reason ? `${REFUND_CAUSE[summary.refund_reason]} ` : ''
  const amount = formatFee(summary.amount_cents / 100)
  const destination = billingTypeOf(summary) === 'CREDIT_CARD' ? 'no cartão usado no pagamento' : 'para a conta de origem do Pix'
  return summary.refund_state === 'completed'
    ? `${cause}O valor de ${amount} foi estornado ${destination}.`
    : `${cause}O valor de ${amount} será estornado automaticamente ${destination}.`
}

function expiredChargeNotice(method: PaymentMethod) {
  return method === 'card'
    ? 'A cobrança anterior no cartão expirou sem confirmação. Se você já pagou, aguarde alguns minutos antes de tentar de novo: a aprovação do cartão pode demorar.'
    : 'O QR Code anterior expirou sem pagamento. Gere um novo para pagar.'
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

function MethodPicker({
  selected,
  enabled,
  onSelect,
}: {
  selected: PaymentMethod
  enabled: ReadonlySet<PaymentMethod>
  onSelect: (method: PaymentMethod) => void
}) {
  return (
    <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2">
      {(['pix', 'card'] as const).map(method => {
        const active = selected === method
        const Icon = method === 'pix' ? QrCode : CreditCard
        return (
          <button
            key={method}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={!enabled.has(method) && !active}
            onClick={() => onSelect(method)}
            className={cn(
              'flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
              active ? 'border-arena-button bg-arena-button/5 text-arena-button' : 'border-arena-navy-800/15 text-arena-navy-800 hover:bg-arena-navy-800/5',
            )}
          >
            <Icon className="h-4 w-4" /> {METHOD_LABEL[method]}
          </button>
        )
      })}
    </div>
  )
}

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className={errorBox}>
      {message}
    </p>
  )
}

export function RegistrationPayment({ initial }: { initial: RegistrationPaymentView }) {
  const [view, setView] = useState(initial)
  const now = useSyncExternalStore(subscribeClock, readClock, readServerClock)
  const [creating, setCreating] = useState(false)
  const [checking, setChecking] = useState(false)
  const [chosen, setChosen] = useState<PaymentMethod | null>(null)
  const [failure, setFailure] = useState<{ phase: PaymentPhase; message: string } | null>(null)
  const expiredCheck = useRef<string | null>(null)
  const registrationId = initial.registration.id
  const { registration, payment } = view
  const phase = paymentPhaseOf(view, now)
  const polling = POLLING_PHASES.has(phase)
  const error = failure?.phase === phase ? failure.message : null
  const available = availableMethods(registration)
  const methodLocked = LOCKED_METHOD_PHASES.has(phase) || creating
  const chargeMethod = payment ? methodOfCharge(payment) : null
  const selected = methodLocked && chargeMethod ? chargeMethod : (chosen ?? defaultPaymentMethod(view, phase))

  useEffect(() => {
    if (!polling) return
    let cancelled = false
    let delay = POLL_INTERVAL_MS
    let tick = 0
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      tick += 1
      const load = tick % REMOTE_CHECK_EVERY === 0 ? refreshRegistrationPaymentAction : readRegistrationPaymentAction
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

  useEffect(() => {
    if (!polling) return
    function reloadWhenVisible() {
      if (document.visibilityState !== 'visible') return
      void readRegistrationPaymentAction(registrationId)
        .catch(() => null)
        .then(result => {
          if (result?.success) setView(result.data)
        })
    }
    document.addEventListener('visibilitychange', reloadWhenVisible)
    return () => document.removeEventListener('visibilitychange', reloadWhenVisible)
  }, [polling, registrationId])

  const checkNow = useCallback(async () => {
    setChecking(true)
    const result = await refreshRegistrationPaymentAction(registrationId).catch(() => null)
    setChecking(false)
    if (result?.success) setView(result.data)
    return result
  }, [registrationId])

  useEffect(() => {
    if (!payment || payment.status !== 'pending' || registration.status !== 'pending_payment') return
    if (now === 0 || timeMs(chargeExpiresAt(payment)) > now || expiredCheck.current === payment.id) return
    expiredCheck.current = payment.id
    void refreshRegistrationPaymentAction(registrationId)
      .catch(() => null)
      .then(result => {
        if (result?.success) setView(result.data)
      })
  }, [payment, registration.status, now, registrationId])

  function choose(method: PaymentMethod) {
    setFailure(null)
    setChosen(method)
  }

  async function generate(method: PaymentMethod) {
    setFailure(null)
    setCreating(true)
    const result = await createRegistrationPaymentAction(registrationId, method).catch(() => null)
    setCreating(false)
    if (result?.success) {
      setView(result.data)
      setChosen(null)
      return
    }
    const latest = await readRegistrationPaymentAction(registrationId).catch(() => null)
    if (latest?.success) setView(latest.data)
    const shownView = latest?.success ? latest.data : view
    const shownPhase = paymentPhaseOf(shownView, Date.now())
    if (OPEN_CHARGE_PHASES.has(shownPhase) && shownView.payment && methodOfCharge(shownView.payment) === method) {
      setChosen(null)
      return
    }
    setFailure({ phase: shownPhase, message: result ? result.error : CONNECTION_ERROR })
  }

  async function confirmPaid(method: PaymentMethod) {
    const result = await checkNow()
    if (result?.success && result.data.registration.status === 'pending_payment') toast.info(PENDING_CONFIRMATION_TOAST[method])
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
          O pagamento online não está disponível para esta inscrição. Pague {formatFee(registration.fee)} na arena{hold ? ` até ${hold}` : ''} para confirmar a vaga.
        </p>
      </Outcome>
    )
  }

  const openCharge = OPEN_CHARGE_PHASES.has(phase) && phase !== 'generating' && payment && chargeMethod ? { payment, method: chargeMethod } : null
  const switching = openCharge !== null && selected !== openCharge.method
  const qr = !switching && phase === 'qr' && payment?.pix_payload ? payment : null
  const invoiceUrl = !switching && phase === 'invoice' ? safeInvoiceUrl(payment?.invoice_url) : null
  const remaining = payment ? timeMs(chargeExpiresAt(payment)) - now : 0
  const expiresLabel = now === 0 ? 'Calculando validade…' : `Expira em ${countdown(remaining)}`
  const enabledMethods = new Set<PaymentMethod>(methodLocked ? [] : available)
  const previousMethod = payment ? methodOfCharge(payment) : null
  const startLabel = selected === 'card' ? 'Pagar com cartão' : previousMethod === 'pix' ? 'Gerar novo QR Code' : 'Pagar com Pix'

  return (
    <div className={cn(cardClass, 'space-y-5 p-6')}>
      <TotalBox registration={registration} />

      <MethodPicker selected={selected} enabled={enabledMethods} onSelect={choose} />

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
              <Clock className="h-4 w-4" /> {expiresLabel}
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
          <ErrorLine message={error} />
          <p className="flex items-center justify-center gap-2 text-sm text-arena-navy-800/70" role="status">
            <Loader2 className="h-4 w-4 animate-spin" /> Aguardando a confirmação do pagamento…
          </p>
          <button type="button" onClick={() => confirmPaid('pix')} disabled={checking} className={cn(secondaryButton, 'w-full')}>
            {checking && <Loader2 className="h-4 w-4 animate-spin" />}
            Já paguei
          </button>
          {hold && <p className="text-center text-xs text-arena-navy-800/60">A vaga fica reservada até {hold}. Se o QR Code expirar, gere outro aqui.</p>}
        </div>
      ) : invoiceUrl ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3 text-center">
            <CreditCard className="h-10 w-10 text-arena-button" />
            <p className="text-sm text-arena-navy-800/70">O pagamento com cartão é feito na página segura do Asaas, que abre em outra aba. Depois de pagar, volte para esta tela.</p>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-sm font-semibold text-sky-800" aria-live="polite">
              <Clock className="h-4 w-4" /> {expiresLabel}
            </p>
          </div>
          <a href={invoiceUrl} target="_blank" rel="noopener noreferrer" className={cn(primaryButton, 'w-full')}>
            <ExternalLink className="h-4 w-4" /> Abrir pagamento com cartão
          </a>
          <ErrorLine message={error} />
          <p className="flex items-center justify-center gap-2 text-sm text-arena-navy-800/70" role="status">
            <Loader2 className="h-4 w-4 animate-spin" /> Aguardando a confirmação do pagamento…
          </p>
          <button type="button" onClick={() => confirmPaid('card')} disabled={checking} className={cn(secondaryButton, 'w-full')}>
            {checking && <Loader2 className="h-4 w-4 animate-spin" />}
            Já paguei
          </button>
          {hold && <p className="text-center text-xs text-arena-navy-800/60">A vaga fica reservada até {hold}. Se a cobrança expirar, gere outra aqui.</p>}
        </div>
      ) : switching && openCharge ? (
        <div className="space-y-3">
          <p className={noticeBox} role="status">
            Você já tem uma cobrança {METHOD_CHARGE_LABEL[openCharge.method]} em aberto. Ao pagar com {selected === 'card' ? 'cartão' : 'Pix'}, essa cobrança será cancelada.
          </p>
          <ErrorLine message={error} />
          <button type="button" onClick={() => generate(selected)} disabled={creating} className={cn(primaryButton, 'w-full')}>
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : selected === 'card' ? <CreditCard className="h-4 w-4" /> : <QrCode className="h-4 w-4" />}
            {selected === 'card' ? 'Pagar com cartão' : 'Pagar com Pix'}
          </button>
          <button type="button" onClick={() => choose(openCharge.method)} disabled={creating} className={cn(secondaryButton, 'w-full')}>
            Continuar com {openCharge.method === 'card' ? 'o cartão' : 'o Pix'}
          </button>
        </div>
      ) : phase === 'retry' ? (
        <div className="space-y-3">
          <p className={noticeBox} role="status">
            Não conseguimos confirmar com o banco se a cobrança foi criada. Tente de novo: se ela já existir, aparece na hora.
          </p>
          <ErrorLine message={error} />
          <button type="button" onClick={() => generate(selected)} disabled={creating} className={cn(primaryButton, 'w-full')}>
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
            Tentar de novo
          </button>
          {hold && <p className="text-center text-xs text-arena-navy-800/60">Se a cobrança continuar sem aparecer, pague na arena até {hold}. Depois desse prazo a vaga é liberada.</p>}
        </div>
      ) : phase === 'generating' ? (
        <p className="flex items-center justify-center gap-2 rounded-lg bg-sky-50 px-3 py-3 text-sm text-sky-800" role="status">
          <Loader2 className="h-4 w-4 animate-spin" /> {selected === 'card' ? 'Preparando o pagamento com cartão…' : 'Gerando o QR Code Pix…'}
        </p>
      ) : (
        <div className="space-y-3">
          {previousMethod && <p className={noticeBox}>{expiredChargeNotice(previousMethod)}</p>}
          <ErrorLine message={error} />
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => generate(selected)} disabled={creating || !available.includes(selected)} className={cn(primaryButton, 'w-full')}>
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : selected === 'card' ? (
                <CreditCard className="h-4 w-4" />
              ) : previousMethod === 'pix' ? (
                <RotateCcw className="h-4 w-4" />
              ) : (
                <QrCode className="h-4 w-4" />
              )}
              {startLabel}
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
