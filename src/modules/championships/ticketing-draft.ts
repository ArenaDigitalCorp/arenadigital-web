import { formatDecimalInput, parseBrazilianDecimal } from '@/lib/format'
import { instantToLocalDate, shiftLocalDate, splitLocalInput } from './datetime'
import { ticketTypePayloadSchema } from './ticketing-payload'
import type { Championship, TicketType, TicketTypePayload, TicketingPayload } from './types'

export interface TicketTypeDraft {
  key: string
  id: string | null
  name: string
  categoryLabel: string
  lotLabel: string
  description: string
  usageRules: string
  price: string
  quantity: string
  perBuyerLimit: string
  salesStartsOn: string
  salesEndsOn: string
  requiresHolderName: boolean
  active: boolean
  sold: number
  hasSales: boolean
}

export interface TicketingDraft {
  enabled: boolean
  forRegistrants: boolean
  types: TicketTypeDraft[]
}

export interface TicketingIssue {
  key: string | null
  message: string
}

const DEFAULT_SALES_DAYS = 25
const NEXT_LOT_INCREASE = 1.2

let draftSequence = 0

function nextDraftKey(): string {
  draftSequence += 1
  return `novo-${draftSequence}`
}

function integerFrom(value: string): number {
  const trimmed = value.trim()
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

function ticketTypeDraftFrom(type: TicketType): TicketTypeDraft {
  return {
    key: type.id,
    id: type.id,
    name: type.name,
    categoryLabel: type.category_label ?? '',
    lotLabel: type.lot_label ?? '',
    description: type.description ?? '',
    usageRules: type.usage_rules ?? '',
    price: formatDecimalInput(Number(type.price)),
    quantity: String(type.quantity),
    perBuyerLimit: String(type.per_buyer_limit),
    salesStartsOn: type.sales_starts_on,
    salesEndsOn: type.sales_ends_on,
    requiresHolderName: type.requires_holder_name,
    active: type.active,
    sold: Number(type.paid ?? 0) + Number(type.reserved ?? 0),
    hasSales: Boolean(type.has_sales),
  }
}

export function ticketingDraftFrom(championship: Championship | null): TicketingDraft {
  const ticketing = championship?.ticketing
  return {
    enabled: Boolean(ticketing?.enabled ?? championship?.ticketing_enabled),
    forRegistrants: Boolean(ticketing?.tickets_for_registrants ?? championship?.tickets_for_registrants),
    types: (ticketing?.types ?? []).map(ticketTypeDraftFrom),
  }
}

export function ticketTypePayloadFrom(type: TicketTypeDraft): TicketTypePayload {
  return {
    id: type.id,
    name: type.name,
    category_label: type.categoryLabel,
    lot_label: type.lotLabel,
    description: type.description,
    usage_rules: type.usageRules,
    price: parseBrazilianDecimal(type.price) ?? Number.NaN,
    quantity: integerFrom(type.quantity),
    per_buyer_limit: integerFrom(type.perBuyerLimit),
    sales_starts_on: type.salesStartsOn,
    sales_ends_on: type.salesEndsOn,
    requires_holder_name: type.requiresHolderName,
    active: type.active,
  }
}

export function ticketingPayloadFrom(draft: TicketingDraft): TicketingPayload {
  return { enabled: draft.enabled, for_registrants: draft.forRegistrants, types: draft.types.map(ticketTypePayloadFrom) }
}

export function sameTicketing(left: TicketingDraft, right: TicketingDraft): boolean {
  return JSON.stringify(ticketingPayloadFrom(left)) === JSON.stringify(ticketingPayloadFrom(right))
}

export function eventLastDay(startsAt: string | null | undefined, endsAt: string | null | undefined): string | null {
  return instantToLocalDate(endsAt || startsAt) || null
}

export function draftLastDay(draft: { startsAt: string; endsAt: string }): string | null {
  const day = splitLocalInput(draft.endsAt).date || splitLocalInput(draft.startsAt).date
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null
}

function typeLabel(type: TicketTypeDraft, index: number): string {
  return type.name.trim() || `Ingresso ${index + 1}`
}

export function ticketingIssues(draft: TicketingDraft, lastDay: string | null): TicketingIssue[] {
  const issues: TicketingIssue[] = []
  draft.types.forEach((type, index) => {
    const label = typeLabel(type, index)
    const parsed = ticketTypePayloadSchema.safeParse(ticketTypePayloadFrom(type))
    if (!parsed.success) {
      issues.push({ key: type.key, message: `${label}: ${parsed.error.issues[0]?.message ?? 'Revise os dados do ingresso.'}` })
      return
    }
    if (lastDay && type.salesEndsOn > lastDay) {
      issues.push({ key: type.key, message: `${label}: as vendas precisam terminar até o último dia do evento.` })
      return
    }
    if (parsed.data.quantity < type.sold) {
      issues.push({ key: type.key, message: `${label}: a quantidade não pode ser menor que os ${type.sold} já vendidos ou reservados.` })
    }
  })
  return issues
}

export function publishTicketingIssues(draft: TicketingDraft, lastDay: string | null): TicketingIssue[] {
  if (!draft.enabled) return []
  const issues = ticketingIssues(draft, lastDay)
  if (!draft.types.some(type => type.active)) issues.unshift({ key: null, message: 'Cadastre ao menos um ingresso ativo.' })
  return issues
}

export function newTicketTypeDraft({ today, lastDay }: { today: string; lastDay: string | null }): TicketTypeDraft {
  const start = lastDay && today > lastDay ? lastDay : today
  return {
    key: nextDraftKey(),
    id: null,
    name: 'Arquibancada',
    categoryLabel: 'Inteira',
    lotLabel: '1º lote',
    description: '',
    usageRules: '',
    price: '',
    quantity: '100',
    perBuyerLimit: '4',
    salesStartsOn: start,
    salesEndsOn: lastDay ?? shiftLocalDate(start, DEFAULT_SALES_DAYS),
    requiresHolderName: false,
    active: true,
    sold: 0,
    hasSales: false,
  }
}

export function nextLotLabel(label: string): string {
  const trimmed = label.trim()
  if (!trimmed) return '2º lote'
  const match = /^(\d+)º/.exec(trimmed)
  if (match) return `${Number(match[1]) + 1}º lote`
  return `${trimmed} (2)`
}

export function nextLotDraft(source: TicketTypeDraft, lastDay: string | null): TicketTypeDraft {
  const dayAfter = shiftLocalDate(source.salesEndsOn, 1)
  const start = lastDay && dayAfter > lastDay ? lastDay : dayAfter
  const price = parseBrazilianDecimal(source.price)
  return {
    ...source,
    key: nextDraftKey(),
    id: null,
    lotLabel: nextLotLabel(source.lotLabel),
    price: price === null ? '' : formatDecimalInput(Math.round(price * NEXT_LOT_INCREASE)),
    salesStartsOn: start,
    salesEndsOn: lastDay ?? shiftLocalDate(start, DEFAULT_SALES_DAYS),
    active: true,
    sold: 0,
    hasSales: false,
  }
}
