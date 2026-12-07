'use client'

import { useId, useRef, useState } from 'react'
import { ArrowLeft, CheckCircle2, Loader2, Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { StandardModal } from '@/components/ui/standard-modal'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { PurchaseField, StepProgress } from '@/modules/athlete-events/components/TicketPurchase'
import { TicketPassList } from '@/modules/athlete-events/components/TicketPassList'
import {
  cartLines,
  cartTicketCount,
  cartTotalCents,
  holderKey,
  holderSlots,
  nextOperation,
  quantityOf,
  setTicketHolder,
  setTicketQuantity,
  shortLocalDate,
  ticketUnitCents,
  type PurchaseIssues,
  type TicketCart,
} from '@/modules/athlete-events/ticket-cart'
import { boxOfficeDueCents, ticketCountLabel, ticketOrderItemsLabel, ticketPriceLabel } from '@/modules/athlete-events/ticket-orders'
import { formatChampionshipDateTime } from '../datetime'
import { formatCents } from '../ticket-fee'
import { cancelTicketOrderAction, confirmTicketOrderCashAction, sellTicketsAtCounterAction } from '../ticketing-actions'
import {
  counterIssues,
  counterMax,
  counterPayload,
  counterPaymentIssue,
  counterSignature,
  counterTypes,
  orderStatusAt,
  ticketRefundCents,
  ticketRefundRoute,
  type CounterBuyer,
} from '../ticketing-view'
import type { ArenaTicketOrder, PaymentMethodOption, TicketType } from '../types'
import { DialogActions, Field, selectClass, textareaClass } from './form'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Tente novamente.'
const FIELD_INPUT = 'h-11 rounded-lg border-arena-navy-800/15'

function OrderSummary({ order, children }: { order: ArenaTicketOrder; children?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
      <p className="text-sm font-semibold text-arena-navy-800">
        Pedido <span className="font-mono">{order.code}</span> · {order.buyer_name}
      </p>
      <p className="text-xs text-arena-navy-800/60">{ticketOrderItemsLabel(order.tickets)}</p>
      {children}
    </div>
  )
}

export function ConfirmTicketCashDialog({
  order,
  now,
  onOpenChange,
  arenaId,
  paymentMethods,
  onDone,
}: {
  order: ArenaTicketOrder | null
  now: number
  onOpenChange: (open: boolean) => void
  arenaId: string
  paymentMethods: PaymentMethodOption[]
  onDone: () => void
}) {
  return (
    <StandardModal open={order !== null} onOpenChange={onOpenChange} title="Confirmar pagamento" description="Registra o valor no caixa da arena e libera os ingressos do pedido.">
      {order && <ConfirmTicketCashForm key={order.id} order={order} now={now} onOpenChange={onOpenChange} arenaId={arenaId} paymentMethods={paymentMethods} onDone={onDone} />}
    </StandardModal>
  )
}

function ConfirmTicketCashForm({
  order,
  now,
  onOpenChange,
  arenaId,
  paymentMethods,
  onDone,
}: {
  order: ArenaTicketOrder
  now: number
  onOpenChange: (open: boolean) => void
  arenaId: string
  paymentMethods: PaymentMethodOption[]
  onDone: () => void
}) {
  const [paymentMethodId, setPaymentMethodId] = useState('')
  const [pending, setPending] = useState(false)
  const expired = orderStatusAt(order, now) === 'expired'
  const feeCents = Math.max(0, Math.round(Number(order.fee_total) * 100))

  async function submit() {
    if (pending) return
    if (!paymentMethodId) {
      toast.error('Escolha a forma de pagamento.')
      return
    }
    setPending(true)
    const result = await confirmTicketOrderCashAction(arenaId, { orderId: order.id, paymentMethodId }).catch(() => null)
    setPending(false)
    if (!result) {
      toast.error(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      toast.error(result.error)
      return
    }
    toast.success('Pagamento confirmado.')
    onDone()
    onOpenChange(false)
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      <OrderSummary order={order}>
        <p className="mt-2 text-lg font-bold text-arena-navy-800">{formatCents(boxOfficeDueCents(order))}</p>
        {feeCents > 0 && <p className="text-xs text-arena-navy-800/60">No balcão vale o valor do ingresso: a taxa do pagamento online não é cobrada.</p>}
        {expired && <p className="mt-1 text-xs text-amber-700">O prazo de reserva venceu. A confirmação só passa se a venda continuar aberta e ainda houver ingressos.</p>}
      </OrderSummary>
      <Field label="Forma de pagamento" htmlFor="ticket-cash-payment-method">
        <NativeSelect id="ticket-cash-payment-method" className={selectClass} value={paymentMethodId} disabled={pending} onChange={event => setPaymentMethodId(event.target.value)}>
          <option value="">Escolha a forma de pagamento</option>
          {paymentMethods.map(method => (
            <option key={method.id} value={method.id}>
              {method.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <DialogActions pending={pending} onCancel={() => onOpenChange(false)} label="Confirmar pagamento" />
    </form>
  )
}

export function CancelTicketOrderDialog({
  order,
  onOpenChange,
  arenaId,
  onDone,
}: {
  order: ArenaTicketOrder | null
  onOpenChange: (open: boolean) => void
  arenaId: string
  onDone: () => void
}) {
  const refunds = order ? ticketRefundRoute(order) !== 'none' : false
  return (
    <StandardModal
      open={order !== null}
      onOpenChange={onOpenChange}
      title={refunds ? 'Cancelar e reembolsar' : 'Cancelar pedido'}
      description="Os ingressos do pedido deixam de valer na hora e o histórico fica registrado."
    >
      {order && <CancelTicketOrderForm key={order.id} order={order} onOpenChange={onOpenChange} arenaId={arenaId} onDone={onDone} />}
    </StandardModal>
  )
}

function CancelTicketOrderForm({
  order,
  onOpenChange,
  arenaId,
  onDone,
}: {
  order: ArenaTicketOrder
  onOpenChange: (open: boolean) => void
  arenaId: string
  onDone: () => void
}) {
  const route = ticketRefundRoute(order)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)

  async function submit() {
    if (pending) return
    if (!reason.trim()) {
      toast.error('Informe o motivo do cancelamento.')
      return
    }
    setPending(true)
    const result = await cancelTicketOrderAction(arenaId, { orderId: order.id, reason }).catch(() => null)
    setPending(false)
    if (!result) {
      toast.error(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      toast.error(result.error)
      return
    }
    if (result.data.payment_status === 'refund_pending') toast.success('Pedido cancelado. O estorno foi pedido ao Asaas.')
    else if (result.data.payment_status === 'refunded') toast.success('Pedido cancelado e reembolso lançado no caixa.')
    else toast.success('Pedido cancelado.')
    onDone()
    onOpenChange(false)
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      <OrderSummary order={order} />
      <Field label="Motivo" htmlFor="ticket-cancel-reason">
        <Textarea
          id="ticket-cancel-reason"
          className={textareaClass}
          value={reason}
          maxLength={500}
          disabled={pending}
          placeholder="Ex.: pedido do comprador"
          onChange={event => setReason(event.target.value)}
        />
      </Field>
      {route === 'online' && (
        <p className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-sm text-arena-navy-800">
          Estorno de {formatCents(ticketRefundCents(order))} pelo Asaas
          <span className="block text-xs text-arena-navy-800/60">O valor volta ao comprador pela conta Asaas da arena. Fica em Estornos online pendentes até o Asaas confirmar.</span>
        </p>
      )}
      {route === 'cash' && (
        <p className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-sm text-arena-navy-800">
          Reembolso de {formatCents(ticketRefundCents(order))} no caixa
          <span className="block text-xs text-arena-navy-800/60">Lança a saída no financeiro da arena. A devolução ao comprador é feita pela própria arena.</span>
        </p>
      )}
      <DialogActions pending={pending} onCancel={() => onOpenChange(false)} label={route === 'none' ? 'Cancelar pedido' : 'Cancelar e reembolsar'} destructive />
    </form>
  )
}

type CounterStep = 'selecao' | 'dados' | 'pagamento' | 'fim'
type CounterOrder = ArenaTicketOrder & { replayed?: boolean }

function newOperationId() {
  return crypto.randomUUID()
}

function withoutIssue(issues: PurchaseIssues, key: string): PurchaseIssues {
  return Object.fromEntries(Object.entries(issues).filter(([name]) => name !== key))
}

function counterDetails(type: TicketType): string {
  const parts = [type.category_label, `${Math.max(0, type.available)} disponíveis`, `até ${type.per_buyer_limit} por pessoa`]
  if (type.state === 'soon') parts.push(`venda online a partir de ${shortLocalDate(type.sales_starts_on)}`)
  if (type.state === 'closed') parts.push('venda online encerrada')
  return parts.filter(Boolean).join(' · ')
}

function CounterTicketRow({ type, quantity, onChange }: { type: TicketType; quantity: number; onChange: (quantity: number) => void }) {
  const max = counterMax(type)
  const sellable = max > 0
  return (
    <li className={cn('flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5', sellable ? 'border-slate-200' : 'border-slate-100 bg-slate-50 opacity-70')}>
      <div className="min-w-0">
        <p className="text-sm font-bold text-arena-navy-800">
          {type.name}
          {type.lot_label && <span className="font-medium text-arena-navy-800/50"> · {type.lot_label}</span>}
        </p>
        <p className="text-xs text-arena-navy-800/55">{counterDetails(type)}</p>
        {type.description && <p className="mt-0.5 text-xs text-arena-navy-800/45">{type.description}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-sm font-bold text-arena-navy-800">{ticketPriceLabel(ticketUnitCents(type))}</span>
        {sellable ? (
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
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Esgotado</span>
        )}
      </div>
    </li>
  )
}

export function CounterSaleDialog({
  open,
  onOpenChange,
  arenaId,
  championship,
  types,
  paymentMethods,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  arenaId: string
  championship: { id: string; name: string }
  types: TicketType[]
  paymentMethods: PaymentMethodOption[]
  onDone: () => void
}) {
  const inFlightRef = useRef(false)
  const [session, setSession] = useState(0)

  function changeOpen(next: boolean) {
    if (!next && inFlightRef.current) return
    if (next) setSession(value => value + 1)
    onOpenChange(next)
  }

  return (
    <StandardModal open={open} onOpenChange={changeOpen} title="Venda no balcão" description="O valor é registrado no caixa da arena e os ingressos saem pagos, com QR Code.">
      {open && (
        <CounterSaleFlow
          key={session}
          arenaId={arenaId}
          championship={championship}
          types={types}
          paymentMethods={paymentMethods}
          inFlightRef={inFlightRef}
          onClose={() => changeOpen(false)}
          onDone={onDone}
        />
      )}
    </StandardModal>
  )
}

function CounterSaleFlow({
  arenaId,
  championship,
  types,
  paymentMethods,
  inFlightRef,
  onClose,
  onDone,
}: {
  arenaId: string
  championship: { id: string; name: string }
  types: TicketType[]
  paymentMethods: PaymentMethodOption[]
  inFlightRef: React.MutableRefObject<boolean>
  onClose: () => void
  onDone: () => void
}) {
  const fieldId = useId()
  const catalog = counterTypes(types)
  const [step, setStep] = useState<CounterStep>('selecao')
  const [cart, setCart] = useState<TicketCart>({})
  const [buyer, setBuyer] = useState<CounterBuyer>({ name: '', email: '' })
  const [paymentMethodId, setPaymentMethodId] = useState('')
  const [issues, setIssues] = useState<PurchaseIssues>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [order, setOrder] = useState<CounterOrder | null>(null)
  const operation = useRef<{ signature: string; operationId: string } | null>(null)

  const count = cartTicketCount(cart, catalog)
  const totalCents = cartTotalCents(cart, catalog)
  const totalSteps = totalCents > 0 ? 4 : 3
  const currentStep = step === 'selecao' ? 0 : step === 'dados' ? 1 : step === 'pagamento' ? 2 : totalSteps - 1
  const nominalLines = cartLines(cart, catalog).filter(({ type }) => type.requires_holder_name)

  function changeQuantity(type: TicketType, quantity: number) {
    setCart(current => setTicketQuantity(current, type.id, quantity, counterMax(type)))
    setError(null)
  }

  function changeBuyer(field: keyof CounterBuyer, value: string) {
    setBuyer(current => ({ ...current, [field]: value }))
    if (issues[field]) setIssues(current => withoutIssue(current, field))
  }

  function changeHolder(typeId: string, index: number, value: string) {
    setCart(current => setTicketHolder(current, typeId, index, value))
    const key = holderKey(typeId, index)
    if (issues[key]) setIssues(current => withoutIssue(current, key))
  }

  function goToPayment() {
    const found = counterIssues(cart, catalog, buyer)
    setIssues(found)
    if (Object.keys(found).length > 0) return
    if (totalCents > 0) {
      setError(null)
      setStep('pagamento')
      return
    }
    void submit()
  }

  async function submit() {
    if (inFlightRef.current) return
    const found = counterIssues(cart, catalog, buyer)
    setIssues(found)
    if (Object.keys(found).length > 0) {
      setStep('dados')
      return
    }
    const paymentIssue = counterPaymentIssue(totalCents, paymentMethodId)
    if (paymentIssue) {
      setError(paymentIssue)
      return
    }
    const payload = counterPayload(championship.id, cart, catalog, buyer, paymentMethodId, totalCents)
    operation.current = nextOperation(operation.current, counterSignature(payload), newOperationId)
    inFlightRef.current = true
    setSubmitting(true)
    setError(null)
    const result = await sellTicketsAtCounterAction(arenaId, { ...payload, operationId: operation.current.operationId }).catch(() => null)
    inFlightRef.current = false
    setSubmitting(false)
    if (!result) {
      setError(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      if (result.code) operation.current = null
      setError(result.error)
      return
    }
    operation.current = null
    setOrder(result.data)
    setStep('fim')
    onDone()
  }

  const errorLine = error && (
    <p className="text-sm font-medium text-red-600" role="alert">
      {error}
    </p>
  )

  return (
    <div className="space-y-5">
      <StepProgress current={currentStep} total={totalSteps} />

      {step === 'selecao' && (
        <div className="space-y-4">
          {catalog.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-sm text-arena-navy-800/60">Nenhum ingresso ativo para vender. Ative um tipo de ingresso na configuração da bilheteria.</p>
          ) : (
            <ul className="space-y-2">
              {catalog.map(type => (
                <CounterTicketRow key={type.id} type={type} quantity={quantityOf(cart, type.id)} onChange={quantity => changeQuantity(type, quantity)} />
              ))}
            </ul>
          )}
          {errorLine}
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
            <span className="text-sm text-arena-navy-800/60">{ticketCountLabel(count)}</span>
            <span className="text-lg font-black text-arena-navy-800">{formatCents(totalCents)}</span>
          </div>
          <Button
            type="button"
            className="h-11 w-full bg-arena-button text-white hover:bg-arena-button-hover"
            disabled={count === 0}
            onClick={() => {
              setError(null)
              setStep('dados')
            }}
          >
            Continuar
          </Button>
        </div>
      )}

      {step === 'dados' && (
        <div className="space-y-4">
          <PurchaseField label="Nome do comprador" htmlFor={`${fieldId}-name`} required error={issues.name}>
            <Input
              id={`${fieldId}-name`}
              autoComplete="off"
              value={buyer.name}
              maxLength={120}
              aria-invalid={issues.name ? true : undefined}
              onChange={event => changeBuyer('name', event.target.value)}
              className={cn(FIELD_INPUT, issues.name && 'border-red-300')}
            />
          </PurchaseField>
          <PurchaseField label="E-mail" htmlFor={`${fieldId}-email`} error={issues.email}>
            <Input
              id={`${fieldId}-email`}
              type="email"
              autoComplete="off"
              value={buyer.email}
              maxLength={200}
              aria-invalid={issues.email ? true : undefined}
              onChange={event => changeBuyer('email', event.target.value)}
              className={cn(FIELD_INPUT, issues.email && 'border-red-300')}
            />
            <p className="text-xs text-arena-navy-800/55">Opcional. Fica no pedido para contato com o comprador.</p>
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
                  Usar o nome do comprador no 1º ingresso
                </button>
              )}
            </fieldset>
          ))}
          {errorLine}
          <div className="flex flex-col gap-2">
            <Button type="button" className="h-11 bg-arena-button text-white hover:bg-arena-button-hover" disabled={submitting} onClick={goToPayment}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {totalCents > 0 ? 'Ir para o pagamento' : 'Emitir ingressos'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => {
                setError(null)
                setStep('selecao')
              }}
            >
              <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
            </Button>
          </div>
        </div>
      )}

      {step === 'pagamento' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-arena-navy-800/45">Total</p>
            <p className="text-3xl font-black text-arena-navy-800">{formatCents(totalCents)}</p>
            <p className="text-xs text-arena-navy-800/50">
              {ticketCountLabel(count)} — {championship.name}
            </p>
          </div>
          {paymentMethods.length === 0 ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">Cadastre uma forma de pagamento no financeiro da arena para registrar vendas no balcão.</p>
          ) : (
            <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2">
              {paymentMethods.map(method => (
                <button
                  key={method.id}
                  type="button"
                  role="radio"
                  aria-checked={paymentMethodId === method.id}
                  disabled={submitting}
                  onClick={() => {
                    setPaymentMethodId(method.id)
                    setError(null)
                  }}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border px-3 py-3 text-left text-sm font-semibold',
                    paymentMethodId === method.id ? 'border-arena-button bg-arena-button/5 text-arena-button' : 'border-slate-200 text-arena-navy-800',
                  )}
                >
                  {method.name}
                </button>
              ))}
            </div>
          )}
          {errorLine}
          <div className="flex flex-col gap-2">
            <Button type="button" className="h-11 bg-arena-button text-white hover:bg-arena-button-hover" disabled={submitting || paymentMethods.length === 0} onClick={() => void submit()}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Registrar pagamento e emitir
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => {
                setError(null)
                setStep('dados')
              }}
            >
              <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
            </Button>
          </div>
        </div>
      )}

      {step === 'fim' && order && (
        <div className="space-y-4">
          <div className="text-center">
            <CheckCircle2 className={cn('mx-auto h-10 w-10', order.status === 'paid' ? 'text-emerald-600' : 'text-amber-500')} />
            <p className="mt-2 font-heading text-xl font-bold text-arena-navy-800">{order.status === 'paid' ? 'Ingressos emitidos' : 'Pedido reservado'}</p>
            <p className="text-sm text-arena-navy-800/60">
              {order.replayed ? 'Esta venda já estava registrada. ' : ''}
              Pedido {order.code}: {ticketCountLabel(order.tickets.length)}
              {order.paid_at ? ` em ${formatChampionshipDateTime(order.paid_at)}` : ''}. Mostre ou envie o QR Code de cada ingresso ao comprador.
            </p>
          </div>
          <TicketPassList order={order} />
          <Button type="button" variant="outline" className="w-full" onClick={onClose}>
            Fechar
          </Button>
        </div>
      )}
    </div>
  )
}
