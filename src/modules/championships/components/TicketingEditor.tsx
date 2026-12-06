'use client'

import { CopyPlus, Plus, Ticket, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DecimalInput } from '@/components/ui/decimal-input'
import { Input } from '@/components/ui/input'
import { parseBrazilianDecimal } from '@/lib/format'
import { cn } from '@/lib/utils'
import { todayInSaoPaulo } from '../datetime'
import { buyerTotalCents, feeLabel, formatCents, ticketFeeCents, toCents } from '../ticket-fee'
import {
  newTicketTypeDraft,
  nextLotDraft,
  ticketingIssues,
  type TicketingDraft,
  type TicketTypeDraft,
} from '../ticketing-draft'
import { MAX_TICKET_TYPES } from '../ticketing-payload'
import type { TicketFee } from '../types'
import { Field, inputClass } from './form'

const TICKET_CATEGORY_SUGGESTIONS = ['Inteira', 'Meia-entrada', 'VIP', 'Antecipado', 'Passaporte', 'Ingresso diário', 'Ingresso de atleta', 'Cortesia']

function priceCentsOf(type: TicketTypeDraft): number {
  const price = parseBrazilianDecimal(type.price)
  return price === null || price <= 0 ? 0 : toCents(price)
}

function quantityOf(type: TicketTypeDraft): number {
  const quantity = Number(type.quantity)
  return Number.isInteger(quantity) && quantity > 0 ? quantity : 0
}

function FeeBreakdown({ priceCents, fee }: { priceCents: number; fee: TicketFee | null }) {
  return (
    <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-slate-200 text-center text-xs md:col-span-12">
      <div className="bg-white px-2 py-2">
        <p className="text-arena-navy-800/50">Você recebe</p>
        <p className="text-sm font-bold text-arena-navy-800">{formatCents(priceCents)}</p>
      </div>
      <div className="border-x border-slate-200 bg-slate-50 px-2 py-2">
        <p className="text-arena-navy-800/50">Taxa Arena Digital</p>
        <p className="text-sm font-bold text-arena-navy-800/70">+ {formatCents(ticketFeeCents(priceCents, fee))}</p>
      </div>
      <div className="bg-arena-button/5 px-2 py-2">
        <p className="font-semibold text-arena-button">Cliente paga</p>
        <p className="text-sm font-black text-arena-button">{formatCents(buyerTotalCents(priceCents, fee))}</p>
      </div>
    </div>
  )
}

function TicketTypeCard({
  type,
  fee,
  lastEventDay,
  issue,
  disabled,
  canAddLot,
  onChange,
  onNextLot,
  onRemove,
}: {
  type: TicketTypeDraft
  fee: TicketFee | null
  lastEventDay: string | null
  issue: string | null
  disabled: boolean
  canAddLot: boolean
  onChange: (patch: Partial<TicketTypeDraft>) => void
  onNextLot: () => void
  onRemove: () => void
}) {
  const id = (field: string) => `ticket-${type.key}-${field}`
  const priceCents = priceCentsOf(type)
  const title = [type.name.trim() || 'Sem nome', type.lotLabel.trim()].filter(Boolean).join(' · ')
  return (
    <div className={cn('rounded-lg border bg-white p-4', issue ? 'border-red-300' : 'border-slate-200', !type.active && 'opacity-60')}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Ticket className="h-4 w-4 shrink-0 text-arena-button" />
          <p className="truncate font-heading text-sm font-bold text-arena-navy-800">{title}</p>
          {type.sold > 0 && (
            <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700">
              {type.sold} {type.sold === 1 ? 'vendido' : 'vendidos'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-arena-navy-800/70">
            <Checkbox checked={type.active} disabled={disabled} onCheckedChange={value => onChange({ active: value === true })} aria-label={`Ingresso ${title} ativo`} />
            Ativo
          </label>
          <Button type="button" variant="ghost" size="sm" disabled={disabled || !canAddLot} onClick={onNextLot}>
            <CopyPlus className="mr-1 h-4 w-4" />
            Próximo lote
          </Button>
          <Button type="button" variant="ghost" size="icon" disabled={disabled} onClick={onRemove} aria-label="Remover ingresso" className="text-red-600 hover:bg-red-50 hover:text-red-700">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {issue && <p className="mb-3 text-xs font-medium text-red-600">{issue}</p>}
      <div className="grid gap-4 md:grid-cols-12">
        <Field label="Nome" htmlFor={id('name')} className="md:col-span-4">
          <Input id={id('name')} value={type.name} maxLength={80} disabled={disabled} placeholder="Ex.: Arquibancada" onChange={event => onChange({ name: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Tipo" htmlFor={id('category')} className="md:col-span-3">
          <Input id={id('category')} list={id('categories')} value={type.categoryLabel} maxLength={40} disabled={disabled} onChange={event => onChange({ categoryLabel: event.target.value })} className={inputClass} />
          <datalist id={id('categories')}>
            {TICKET_CATEGORY_SUGGESTIONS.map(option => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </Field>
        <Field label="Lote" htmlFor={id('lot')} className="md:col-span-2">
          <Input id={id('lot')} value={type.lotLabel} maxLength={40} disabled={disabled} onChange={event => onChange({ lotLabel: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Valor que você recebe (R$)" htmlFor={id('price')} className="md:col-span-3">
          <DecimalInput id={id('price')} value={type.price} disabled={disabled} placeholder="0,00" onChange={event => onChange({ price: event.target.value })} className={inputClass} />
        </Field>
        {priceCents > 0 && <FeeBreakdown priceCents={priceCents} fee={fee} />}
        <Field label="Quantidade" htmlFor={id('quantity')} hint={type.sold > 0 ? `${type.sold} já vendidos ou reservados` : undefined} className="md:col-span-2">
          <Input id={id('quantity')} type="number" inputMode="numeric" min={Math.max(1, type.sold)} max={100000} value={type.quantity} disabled={disabled} onChange={event => onChange({ quantity: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Limite por comprador" htmlFor={id('limit')} className="md:col-span-2">
          <Input id={id('limit')} type="number" inputMode="numeric" min={1} max={100} value={type.perBuyerLimit} disabled={disabled} onChange={event => onChange({ perBuyerLimit: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Vendas de" htmlFor={id('starts')} className="md:col-span-2">
          <Input id={id('starts')} type="date" value={type.salesStartsOn} max={lastEventDay ?? undefined} disabled={disabled} onChange={event => onChange({ salesStartsOn: event.target.value })} className={inputClass} />
        </Field>
        <Field label="até" htmlFor={id('ends')} className="md:col-span-2">
          <Input id={id('ends')} type="date" value={type.salesEndsOn} min={type.salesStartsOn || undefined} max={lastEventDay ?? undefined} disabled={disabled} onChange={event => onChange({ salesEndsOn: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Descrição" htmlFor={id('description')} className="md:col-span-6">
          <Input id={id('description')} value={type.description} maxLength={1000} disabled={disabled} placeholder="O que o ingresso inclui" onChange={event => onChange({ description: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Regras de utilização" htmlFor={id('rules')} className="md:col-span-6">
          <Input id={id('rules')} value={type.usageRules} maxLength={1000} disabled={disabled} placeholder="Ex.: meia-entrada mediante comprovação" onChange={event => onChange({ usageRules: event.target.value })} className={inputClass} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-arena-navy-800/70 md:col-span-12">
          <Checkbox checked={type.requiresHolderName} disabled={disabled} onCheckedChange={value => onChange({ requiresHolderName: value === true })} aria-label="Exigir o nome de cada portador" />
          Exigir o nome de cada portador (ingresso nominal)
        </label>
      </div>
    </div>
  )
}

export function TicketingEditor({
  value,
  onChange,
  fee,
  lastEventDay,
  onlinePayment,
  showIssues,
  disabled = false,
}: {
  value: TicketingDraft
  onChange: (value: TicketingDraft) => void
  fee: TicketFee | null
  lastEventDay: string | null
  onlinePayment: boolean
  showIssues: boolean
  disabled?: boolean
}) {
  const issues = showIssues ? ticketingIssues(value, lastEventDay) : []
  const issueByKey = new Map(issues.flatMap(issue => (issue.key ? [[issue.key, issue.message] as const] : [])))
  const canAdd = value.types.length < MAX_TICKET_TYPES
  const active = value.types.filter(type => type.active)
  const totalQuantity = active.reduce((sum, type) => sum + quantityOf(type), 0)
  const arenaTotal = active.reduce((sum, type) => sum + quantityOf(type) * priceCentsOf(type), 0)
  const buyerTotal = active.reduce((sum, type) => sum + quantityOf(type) * buyerTotalCents(priceCentsOf(type), fee), 0)

  const setTypes = (types: TicketTypeDraft[]) => onChange({ ...value, types })
  const patchType = (key: string, patch: Partial<TicketTypeDraft>) => setTypes(value.types.map(type => (type.key === key ? { ...type, ...patch } : type)))
  const removeType = (type: TicketTypeDraft) => {
    if (type.hasSales) {
      toast.error('Este ingresso já tem vendas.', { description: 'Desative-o para parar de vender.' })
      return
    }
    setTypes(value.types.filter(item => item.key !== type.key))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-heading text-lg font-bold text-arena-navy-800">
          Bilheteria ({value.types.length} {value.types.length === 1 ? 'tipo' : 'tipos'})
        </h3>
        <Button
          type="button"
          disabled={disabled || !canAdd}
          onClick={() => setTypes([...value.types, newTicketTypeDraft({ today: todayInSaoPaulo(), lastDay: lastEventDay })])}
          className="bg-arena-navy-800 font-semibold text-white hover:bg-arena-navy-800/90"
        >
          <Plus className="mr-1 h-4 w-4" />
          Novo ingresso
        </Button>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Sobre cada ingresso vendido incide a <strong>taxa de serviço da Arena Digital: {feeLabel(fee)}</strong>, somada ao valor que você definir e paga pelo comprador. Na página pública aparece só o preço final.
      </div>

      {!onlinePayment && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-arena-navy-800/70">
          A arena ainda não recebe pagamentos online. O comprador reserva o ingresso pelo site e paga no caixa da arena dentro do prazo da reserva.
        </div>
      )}

      <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-arena-navy-800">
        <Checkbox checked={value.forRegistrants} disabled={disabled} onCheckedChange={checked => onChange({ ...value, forRegistrants: checked === true })} aria-label="Inscritos entram com credencial própria" className="mt-0.5" />
        <span>
          <span className="font-semibold">Inscritos entram com credencial própria</span>
          <span className="block text-xs text-arena-navy-800/60">Cada atleta com inscrição confirmada recebe uma credencial de entrada, sem precisar comprar ingresso.</span>
        </span>
      </label>

      {issues.some(issue => issue.key === null) && (
        <p className="text-xs font-medium text-red-600">{issues.find(issue => issue.key === null)?.message}</p>
      )}

      {value.types.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
          <Ticket className="mx-auto mb-2 h-6 w-6 text-arena-navy-800/40" />
          <p className="font-heading text-sm font-bold text-arena-navy-800">Nenhum ingresso</p>
          <p className="mt-1 text-sm text-arena-navy-800/60">Crie tipos como Inteira, Meia-entrada, VIP ou Passaporte — a nomenclatura é livre.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {value.types.map(type => (
            <TicketTypeCard
              key={type.key}
              type={type}
              fee={fee}
              lastEventDay={lastEventDay}
              issue={issueByKey.get(type.key) ?? null}
              disabled={disabled}
              canAddLot={canAdd}
              onChange={patch => patchType(type.key, patch)}
              onNextLot={() => {
                const index = value.types.findIndex(item => item.key === type.key)
                const next = [...value.types]
                next.splice(index + 1, 0, nextLotDraft(type, lastEventDay))
                setTypes(next)
              }}
              onRemove={() => removeType(type)}
            />
          ))}
          <p className="text-right text-xs text-arena-navy-800/50">
            Total à venda: {totalQuantity} ingressos · se esgotar, você recebe {formatCents(arenaTotal)} e os compradores pagam {formatCents(buyerTotal)} (estimativa)
          </p>
        </div>
      )}
    </div>
  )
}
