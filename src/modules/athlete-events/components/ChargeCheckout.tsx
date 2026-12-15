'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, Clock, Copy, CreditCard, ExternalLink, Loader2, QrCode, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import type { OnlineBillingType, RefundState } from '@/modules/championships/types'
import { formatFee } from '../format'
import {
  LOCKED_METHOD_PHASES,
  OPEN_CHARGE_PHASES,
  POLLING_PHASES,
  availableMethods,
  billingTypeOf,
  chargeExpiresAt,
  chargePhaseOf,
  defaultChargeMethod,
  methodOfCharge,
  safeInvoiceUrl,
  timeMs,
  type ChargeView,
  type PaymentMethod,
  type PaymentPhase,
} from '../payment-phase'
import type { AthleteActionResult, RegistrationPixCharge } from '../types'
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

export type ChargeOutcomePhase = 'confirmed' | 'cancelled' | 'expired' | 'unavailable'

export interface ChargeActions<V> {
  read: (id: string) => Promise<AthleteActionResult<V>>
  refresh: (id: string) => Promise<AthleteActionResult<V>>
  create: (id: string, method: PaymentMethod) => Promise<AthleteActionResult<V>>
}

export interface ChargeCopy {
  qrAlt: string
  reserved: string
  released: string
}

interface ChargeCheckoutProps<V extends { payment: RegistrationPixCharge | null }> {
  initial: V
  subjectId: string
  toCharge: (view: V) => ChargeView
  actions: ChargeActions<V>
  summary: (view: V) => ReactNode
  outcome: (phase: ChargeOutcomePhase, view: V) => ReactNode
  copy: ChargeCopy
  laterHref: string
  backHref: string
  payAtVenue?: boolean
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

function expiredChargeNotice(method: PaymentMethod) {
  return method === 'card'
    ? 'A cobrança anterior no cartão expirou sem confirmação. Se você já pagou, aguarde alguns minutos antes de tentar de novo: a aprovação do cartão pode demorar.'
    : 'O QR Code anterior expirou sem pagamento. Gere um novo para pagar.'
}

export function refundNotice(
  refund: { refund_state: RefundState | null; amount_cents: number; billing_type?: OnlineBillingType } | null | undefined,
  cause: string | null,
): string | null {
  if (!refund?.refund_state) return null
  const prefix = cause ? `${cause} ` : ''
  const amount = formatFee(refund.amount_cents / 100)
  const destination = billingTypeOf(refund) === 'CREDIT_CARD' ? 'no cartão usado no pagamento' : 'para a conta de origem do Pix'
  return refund.refund_state === 'completed'
    ? `${prefix}O valor de ${amount} foi estornado ${destination}.`
    : `${prefix}O valor de ${amount} será estornado automaticamente ${destination}.`
}

export function ChargeOutcome({
  icon,
  title,
  children,
  primary,
  backHref,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
  primary: { href: string; label: string }
  backHref: string
}) {
  return (
    <div className={cn(cardClass, 'space-y-5 p-6 text-center')}>
      {icon}
      <div className="space-y-2">
        <h2 className="font-heading text-xl font-bold text-arena-navy-800">{title}</h2>
        <div className={cn(mutedText, 'space-y-2')}>{children}</div>
      </div>
      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        <Link href={primary.href} className={primaryButton}>
          {primary.label}
        </Link>
        <Link href={backHref} className={secondaryButton}>
          Voltar ao campeonato
        </Link>
      </div>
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

export function ChargeCheckout<V extends { payment: RegistrationPixCharge | null }>({
  initial,
  subjectId,
  toCharge,
  actions,
  summary,
  outcome,
  copy,
  laterHref,
  backHref,
  payAtVenue = true,
}: ChargeCheckoutProps<V>) {
  const [view, setView] = useState(initial)
  const now = useSyncExternalStore(subscribeClock, readClock, readServerClock)
  const [creating, setCreating] = useState(false)
  const [checking, setChecking] = useState(false)
  const [chosen, setChosen] = useState<PaymentMethod | null>(null)
  const [failure, setFailure] = useState<{ phase: PaymentPhase; message: string } | null>(null)
  const expiredCheck = useRef<string | null>(null)
  const charge = toCharge(view)
  const { subject, payment } = charge
  const phase = chargePhaseOf(charge, now)
  const polling = POLLING_PHASES.has(phase)
  const error = failure?.phase === phase ? failure.message : null
  const available = availableMethods(subject)
  const methodLocked = LOCKED_METHOD_PHASES.has(phase) || creating
  const chargeMethod = payment ? methodOfCharge(payment) : null
  const selected = methodLocked && chargeMethod ? chargeMethod : (chosen ?? defaultChargeMethod(charge, phase))

  useEffect(() => {
    if (!polling) return
    let cancelled = false
    let delay = POLL_INTERVAL_MS
    let tick = 0
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      tick += 1
      const load = tick % REMOTE_CHECK_EVERY === 0 ? actions.refresh : actions.read
      const result = await load(subjectId).catch(() => null)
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
  }, [polling, subjectId, actions])

  useEffect(() => {
    if (!polling) return
    function reloadWhenVisible() {
      if (document.visibilityState !== 'visible') return
      void actions
        .read(subjectId)
        .catch(() => null)
        .then(result => {
          if (result?.success) setView(result.data)
        })
    }
    document.addEventListener('visibilitychange', reloadWhenVisible)
    return () => document.removeEventListener('visibilitychange', reloadWhenVisible)
  }, [polling, subjectId, actions])

  const checkNow = useCallback(async () => {
    setChecking(true)
    const result = await actions.refresh(subjectId).catch(() => null)
    setChecking(false)
    if (result?.success) setView(result.data)
    return result
  }, [subjectId, actions])

  useEffect(() => {
    if (!payment || payment.status !== 'pending' || subject.status !== 'pending_payment') return
    if (now === 0 || timeMs(chargeExpiresAt(payment)) > now || expiredCheck.current === payment.id) return
    expiredCheck.current = payment.id
    void actions
      .refresh(subjectId)
      .catch(() => null)
      .then(result => {
        if (result?.success) setView(result.data)
      })
  }, [payment, subject.status, now, subjectId, actions])

  function choose(method: PaymentMethod) {
    setFailure(null)
    setChosen(method)
  }

  async function generate(method: PaymentMethod) {
    setFailure(null)
    setCreating(true)
    const result = await actions.create(subjectId, method).catch(() => null)
    setCreating(false)
    if (result?.success) {
      setView(result.data)
      setChosen(null)
      return
    }
    const latest = await actions.read(subjectId).catch(() => null)
    if (latest?.success) setView(latest.data)
    const shownView = latest?.success ? latest.data : view
    const shownPhase = chargePhaseOf(toCharge(shownView), Date.now())
    if (OPEN_CHARGE_PHASES.has(shownPhase) && shownView.payment && methodOfCharge(shownView.payment) === method) {
      setChosen(null)
      return
    }
    setFailure({ phase: shownPhase, message: result ? result.error : CONNECTION_ERROR })
  }

  async function confirmPaid(method: PaymentMethod) {
    const result = await checkNow()
    if (result?.success && toCharge(result.data).subject.status === 'pending_payment') toast.info(PENDING_CONFIRMATION_TOAST[method])
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code)
      toast.success('Código Pix copiado.')
    } catch {
      toast.error('Não foi possível copiar. Selecione o código e copie manualmente.')
    }
  }

  if (phase === 'confirmed' || phase === 'cancelled' || phase === 'expired' || phase === 'unavailable') return outcome(phase, view)

  const hold = subject.hold_expires_at ? formatChampionshipDateTime(subject.hold_expires_at) : null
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
      {summary(view)}

      <MethodPicker selected={selected} enabled={enabledMethods} onSelect={choose} />

      {qr ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3">
            {qr.pix_qr_code_base64 && (
              <Image
                src={`data:image/png;base64,${qr.pix_qr_code_base64}`}
                alt={copy.qrAlt}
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
          {hold && <p className="text-center text-xs text-arena-navy-800/60">{copy.reserved} até {hold}. Se o QR Code expirar, gere outro aqui.</p>}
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
          {hold && <p className="text-center text-xs text-arena-navy-800/60">{copy.reserved} até {hold}. Se a cobrança expirar, gere outra aqui.</p>}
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
          {hold && (
            <p className="text-center text-xs text-arena-navy-800/60">
              {payAtVenue ? `Se a cobrança continuar sem aparecer, pague na arena até ${hold}.` : `Se a cobrança continuar sem aparecer, tente de novo até ${hold}.`} Depois desse prazo {copy.released}.
            </p>
          )}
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
            {payAtVenue && (
              <Link href={laterHref} className={cn(secondaryButton, 'w-full')}>
                <Clock className="h-4 w-4" /> Reservar e pagar depois
              </Link>
            )}
            <Link href={backHref} className="inline-flex h-10 items-center justify-center gap-1 text-sm font-semibold text-arena-navy-800/70 hover:text-arena-navy-800">
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Link>
          </div>
          {hold && (
            <p className="text-center text-xs text-arena-navy-800/60">
              {payAtVenue ? `Se preferir, pague na arena até ${hold}.` : `Pague até ${hold}.`} Depois desse prazo {copy.released}.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
