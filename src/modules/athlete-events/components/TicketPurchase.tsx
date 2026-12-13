'use client'

import { createContext, useContext, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Loader2, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StandardModal } from '@/components/ui/standard-modal'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import { formatCents, toCents } from '@/modules/championships/ticket-fee'
import type { PublicTicketType } from '@/modules/championships/types'
import { purchaseTicketsAction } from '../actions'
import { EVENTS_MY_REGISTRATIONS, signInPath, ticketOrderPaymentPath } from '../paths'
import {
  buyerIssues,
  cartFeeCents,
  cartLines,
  cartTicketCount,
  cartTotalCents,
  clampCart,
  holderIssues,
  holderKey,
  holderSlots,
  maxTickets,
  nextOperation,
  purchasePayload,
  purchaseSignature,
  quantityOf,
  setTicketHolder,
  setTicketQuantity,
  shortLocalDate,
  ticketUnitCents,
  type BuyerDraft,
  type PurchaseIssues,
  type TicketCart,
} from '../ticket-cart'
import { boxOfficeDueCents, ticketCountLabel, ticketOrderOnlinePayable, ticketPriceLabel } from '../ticket-orders'
import type { BuyerTicketOrder } from '../types'
import { labelClass, noticeBox } from './styles'
import { TicketPassList } from './TicketPassList'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'
const FIELD_INPUT = 'h-11 rounded-lg border-arena-navy-800/15'

type PurchaseStep = 'select' | 'details' | 'done'

export interface PendingTicketOrderLink {
  id: string
  code: string
}

export interface TicketPurchaseProviderProps {
  championshipId: string
  championshipHref: string
  types: readonly PublicTicketType[]
  isAthlete: boolean
  held: Readonly<Record<string, number>>
  buyer: BuyerDraft
  pendingOrders: readonly PendingTicketOrderLink[]
  children: ReactNode
}

interface TicketPurchaseContextValue {
  isAthlete: boolean
  signInHref: string
  openPurchase: () => void
}

const TicketPurchaseContext = createContext<TicketPurchaseContextValue | null>(null)

export function TicketPurchaseTrigger({ className, children }: { className: string; children: ReactNode }) {
  const context = useContext(TicketPurchaseContext)
  if (!context) return null
  if (!context.isAthlete) {
    return (
      <Link href={context.signInHref} className={className}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" className={className} onClick={context.openPurchase}>
      {children}
    </button>
  )
}

function newOperationId() {
  return crypto.randomUUID()
}

function unavailableLabel(type: PublicTicketType) {
  if (type.state === 'sold_out') return 'Esgotado'
  if (type.state === 'soon') return `Vendas a partir de ${shortLocalDate(type.sales_starts_on)}`
  return 'Indisponível'
}

export function StepProgress({ current, total }: { current: number; total: number }) {
  const steps: number[] = []
  for (let index = 0; index < total; index += 1) steps.push(index)
  return (
    <div className="flex gap-1.5" aria-label={`Passo ${current + 1} de ${total}`}>
      {steps.map(index => (
        <span key={index} className={cn('h-1.5 flex-1 rounded-full', index <= current ? 'bg-arena-button' : 'bg-slate-200')} />
      ))}
    </div>
  )
}

export function PurchaseField({ label, htmlFor, required, error, children }: { label: string; htmlFor: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
        {required && (
          <span className="ml-0.5 text-arena-button" aria-hidden>
            *
          </span>
        )}
      </label>
      {children}
      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function TicketRow({
  type,
  quantity,
  max,
  held,
  onChange,
}: {
  type: PublicTicketType
  quantity: number
  max: number
  held: number
  onChange: (quantity: number) => void
}) {
  const onSale = type.state === 'on_sale'
  const details = [type.category_label, onSale && `${type.available} disponíveis`, onSale && `até ${type.per_buyer_limit} por pessoa`, onSale && held > 0 && `você já tem ${held}`]
    .filter(Boolean)
    .join(' · ')
  return (
    <li className={cn('flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5', onSale ? 'border-slate-200' : 'border-slate-100 bg-slate-50 opacity-70')}>
      <div className="min-w-0">
        <p className="text-sm font-bold text-arena-navy-800">
          {type.name}
          {type.lot_label && <span className="font-medium text-arena-navy-800/50"> · {type.lot_label}</span>}
        </p>
        {details && <p className="text-xs text-arena-navy-800/55">{details}</p>}
        {type.description && <p className="mt-0.5 text-xs text-arena-navy-800/45">{type.description}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-sm font-bold text-arena-navy-800">{ticketPriceLabel(ticketUnitCents(type))}</span>
        {onSale ? (
          <div className="flex items-center gap-1.5">
            <Button type="button" variant="outline" size="icon" className="h-7 w-7" aria-label={`Menos ${type.name}`} disabled={quantity === 0} onClick={() => onChange(quantity - 1)}>
              <Minus className="h-3 w-3" />
            </Button>
            <span className="w-6 text-center text-sm font-bold text-arena-navy-800" aria-live="polite">
              {quantity}
            </span>
            <Button type="button" variant="outline" size="icon" className="h-7 w-7" aria-label={`Mais ${type.name}`} disabled={quantity >= max} onClick={() => onChange(quantity + 1)}>
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        ) : (
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{unavailableLabel(type)}</span>
        )}
      </div>
    </li>
  )
}

function PendingOrdersNotice({ orders }: { orders: readonly PendingTicketOrderLink[] }) {
  if (orders.length === 0) return null
  const [first] = orders
  return (
    <p className={noticeBox}>
      {orders.length === 1 ? (
        <>
          O pedido <strong>{first.code}</strong> está aguardando pagamento.{' '}
          <Link href={ticketOrderPaymentPath(first.id)} className="font-semibold underline">
            Pagar agora
          </Link>
        </>
      ) : (
        <>
          Você tem {orders.length} pedidos aguardando pagamento.{' '}
          <Link href={EVENTS_MY_REGISTRATIONS} className="font-semibold underline">
            Ver pedidos
          </Link>
        </>
      )}
    </p>
  )
}

function DoneStep({ order, onClose }: { order: BuyerTicketOrder; onClose: () => void }) {
  const paid = order.status === 'paid'
  const hold = order.hold_expires_at ? formatChampionshipDateTime(order.hold_expires_at) : null
  const message = paid
    ? `Pedido ${order.code} confirmado: ${ticketCountLabel(order.tickets.length)}. Apresente o QR Code de cada ingresso na entrada.`
    : `Pague ${formatCents(boxOfficeDueCents(order))} na bilheteria da arena${hold ? ` até ${hold}` : ''} informando o pedido ${order.code}. O QR Code é liberado assim que o pagamento for confirmado.`
  return (
    <div className="space-y-4">
      <div className="text-center">
        <CheckCircle2 className={cn('mx-auto h-10 w-10', paid ? 'text-emerald-600' : 'text-amber-500')} />
        <p className="mt-2 font-heading text-xl font-bold text-arena-navy-800">{paid ? 'Ingressos emitidos' : 'Pedido reservado'}</p>
        <p className="text-sm text-arena-navy-800/60">{message}</p>
      </div>
      <TicketPassList order={order} />
      <div className="flex flex-col gap-2">
        <Button asChild className="h-11 bg-arena-navy-800 text-white hover:bg-arena-navy-700">
          <Link href={EVENTS_MY_REGISTRATIONS}>Ver meus ingressos</Link>
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Fechar
        </Button>
      </div>
    </div>
  )
}

export function TicketPurchaseProvider({ championshipId, championshipHref, types, isAthlete, held, buyer: defaultBuyer, pendingOrders, children }: TicketPurchaseProviderProps) {
  const router = useRouter()
  const fieldId = useId()
  const operation = useRef<{ signature: string; operationId: string } | null>(null)
  const inFlight = useRef(false)
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<PurchaseStep>('select')
  const [draftCart, setDraftCart] = useState<TicketCart>({})
  const [buyer, setBuyer] = useState<BuyerDraft>(defaultBuyer)
  const [issues, setIssues] = useState<PurchaseIssues>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [order, setOrder] = useState<BuyerTicketOrder | null>(null)

  const catalog = useMemo(() => [...types].filter(type => type.active).sort((a, b) => a.position - b.position), [types])
  const heldByType = useMemo(() => new Map(Object.entries(held)), [held])
  const cart = useMemo(() => clampCart(draftCart, catalog, heldByType), [draftCart, catalog, heldByType])
  const lines = cartLines(cart, catalog)
  const count = cartTicketCount(cart, catalog)
  const totalCents = cartTotalCents(cart, catalog)
  const feeCents = cartFeeCents(cart, catalog)
  const signInHref = signInPath(`${championshipHref}#ingressos`)
  const context = useMemo<TicketPurchaseContextValue>(() => ({ isAthlete, signInHref, openPurchase: () => setOpen(true) }), [isAthlete, signInHref])

  function reset() {
    setStep('select')
    setDraftCart({})
    setIssues({})
    setError(null)
    setOrder(null)
  }

  function changeOpen(next: boolean) {
    if (!next && inFlight.current) return
    setOpen(next)
    if (!next && step === 'done') reset()
  }

  function changeQuantity(type: PublicTicketType, quantity: number) {
    setError(null)
    setDraftCart(setTicketQuantity(cart, type.id, quantity, maxTickets(type, heldByType.get(type.id) ?? 0)))
  }

  function changeHolder(typeId: string, index: number, name: string) {
    setDraftCart(setTicketHolder(cart, typeId, index, name))
    const key = holderKey(typeId, index)
    if (issues[key]) setIssues(current => withoutIssue(current, key))
  }

  function changeBuyer(field: keyof BuyerDraft, value: string) {
    setBuyer(current => ({ ...current, [field]: value }))
    if (issues[field]) setIssues(current => withoutIssue(current, field))
  }

  async function submit() {
    if (inFlight.current) return
    const found = { ...buyerIssues(buyer), ...holderIssues(cart, catalog) }
    setIssues(found)
    if (Object.keys(found).length > 0) return
    const payload = purchasePayload(championshipId, cart, catalog, buyer)
    operation.current = nextOperation(operation.current, purchaseSignature(payload), newOperationId)
    inFlight.current = true
    setSubmitting(true)
    setError(null)
    const result = await purchaseTicketsAction({ ...payload, operationId: operation.current.operationId }).catch(() => null)
    if (!result || !result.success) {
      inFlight.current = false
      setSubmitting(false)
      if (!result) {
        setError(CONNECTION_ERROR)
        return
      }
      if (result.code) {
        operation.current = null
        setStep('select')
        router.refresh()
      }
      setError(result.error)
      return
    }
    operation.current = null
    if (ticketOrderOnlinePayable(result.data)) {
      router.push(ticketOrderPaymentPath(result.data.id))
      return
    }
    inFlight.current = false
    setSubmitting(false)
    setOrder(result.data)
    setStep('done')
    router.refresh()
  }

  const shownTotal = step === 'done' && order ? toCents(order.total) : totalCents
  const totalSteps = shownTotal > 0 ? 4 : 3
  const currentStep = step === 'select' ? 0 : step === 'details' ? 1 : totalSteps - 1
  const nominalLines = lines.filter(({ type }) => type.requires_holder_name)

  return (
    <TicketPurchaseContext.Provider value={context}>
      {children}
      {isAthlete && catalog.length > 0 && (
        <StandardModal
          open={open}
          onOpenChange={changeOpen}
          title="Comprar ingressos"
          description="Escolha os ingressos, informe os dados do comprador e conclua o pedido."
          className="gap-5 p-5 sm:gap-[30px] sm:p-10"
        >
          <div className="space-y-4">
            <StepProgress current={currentStep} total={totalSteps} />

            {step === 'select' && (
              <div className="space-y-4">
                <PendingOrdersNotice orders={pendingOrders} />
                <ul className="space-y-2">
                  {catalog.map(type => (
                    <TicketRow
                      key={type.id}
                      type={type}
                      quantity={quantityOf(cart, type.id)}
                      max={maxTickets(type, heldByType.get(type.id) ?? 0)}
                      held={heldByType.get(type.id) ?? 0}
                      onChange={quantity => changeQuantity(type, quantity)}
                    />
                  ))}
                </ul>
                {error && (
                  <p className="text-sm font-medium text-red-600" role="alert">
                    {error}
                  </p>
                )}
                <div className="space-y-1">
                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span className="text-sm text-arena-navy-800/60">{ticketCountLabel(count)}</span>
                    <span className="text-lg font-black text-arena-navy-800">{formatCents(totalCents)}</span>
                  </div>
                  {feeCents > 0 && <p className="px-1 text-xs text-arena-navy-800/50">Inclui {formatCents(feeCents)} de taxa de serviço.</p>}
                </div>
                <Button
                  type="button"
                  className="h-11 w-full bg-arena-button text-white hover:bg-arena-button-hover"
                  disabled={count === 0}
                  onClick={() => {
                    setError(null)
                    setStep('details')
                  }}
                >
                  Continuar
                </Button>
              </div>
            )}

            {step === 'details' && (
              <div className="space-y-4">
                <PurchaseField label="Nome do comprador" htmlFor={`${fieldId}-name`} required error={issues.name}>
                  <Input
                    id={`${fieldId}-name`}
                    autoComplete="name"
                    value={buyer.name}
                    aria-invalid={issues.name ? true : undefined}
                    onChange={event => changeBuyer('name', event.target.value)}
                    className={cn(FIELD_INPUT, issues.name && 'border-red-300')}
                  />
                </PurchaseField>
                <PurchaseField label="E-mail" htmlFor={`${fieldId}-email`} required error={issues.email}>
                  <Input
                    id={`${fieldId}-email`}
                    type="email"
                    autoComplete="email"
                    value={buyer.email}
                    aria-invalid={issues.email ? true : undefined}
                    onChange={event => changeBuyer('email', event.target.value)}
                    className={cn(FIELD_INPUT, issues.email && 'border-red-300')}
                  />
                </PurchaseField>
                {nominalLines.map(({ type, line }) => (
                  <fieldset key={type.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
                    <legend className="px-1 text-xs font-bold uppercase tracking-wider text-[#007793]">Portadores — {type.name}</legend>
                    <p className="text-xs text-arena-navy-800/50">Ingresso nominal: informe quem vai usar cada um (pode ser outra pessoa).</p>
                    {holderSlots(line).map((holder, index) => {
                      const key = holderKey(type.id, index)
                      return (
                        <div key={key} className="space-y-1">
                          <Input
                            aria-label={`Portador ${index + 1} de ${type.name}`}
                            placeholder={index === 0 ? buyer.name.trim() || 'Portador 1' : `Portador ${index + 1}`}
                            value={holder}
                            maxLength={120}
                            aria-invalid={issues[key] ? true : undefined}
                            onChange={event => changeHolder(type.id, index, event.target.value)}
                            className={cn(FIELD_INPUT, issues[key] && 'border-red-300')}
                          />
                          {issues[key] && (
                            <p className="text-xs font-medium text-red-600" role="alert">
                              {issues[key]}
                            </p>
                          )}
                        </div>
                      )
                    })}
                    {line.quantity > 0 && !line.holders[0]?.trim() && buyer.name.trim() && (
                      <button type="button" className="text-xs font-semibold text-arena-button hover:underline" onClick={() => changeHolder(type.id, 0, buyer.name.trim())}>
                        Usar meu nome no 1º ingresso
                      </button>
                    )}
                  </fieldset>
                ))}
                {error && (
                  <p className="text-sm font-medium text-red-600" role="alert">
                    {error}
                  </p>
                )}
                <div className="flex flex-col gap-2">
                  <Button type="button" className="h-11 bg-arena-button text-white hover:bg-arena-button-hover" disabled={submitting} onClick={submit}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {totalCents > 0 ? 'Ir para o pagamento' : 'Emitir ingressos'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={submitting}
                    onClick={() => {
                      setError(null)
                      setStep('select')
                    }}
                  >
                    <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
                  </Button>
                </div>
              </div>
            )}

            {step === 'done' && order && <DoneStep order={order} onClose={() => changeOpen(false)} />}
          </div>
        </StandardModal>
      )}
    </TicketPurchaseContext.Provider>
  )
}

function withoutIssue(issues: PurchaseIssues, key: string): PurchaseIssues {
  const next: Record<string, string> = {}
  for (const [name, message] of Object.entries(issues)) if (name !== key) next[name] = message
  return next
}
