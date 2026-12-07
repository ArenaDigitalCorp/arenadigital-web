import { z } from 'zod'
import type { TicketOrderStatus } from './types'

export const TICKET_ORDERS_PAGE_SIZE = 10
export const MAX_TICKET_TYPES = 20
export const MAX_TICKETS_PER_ITEM = 100
export const BUYER_EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const TICKET_ORDER_STATUSES: readonly [TicketOrderStatus, ...TicketOrderStatus[]] = ['pending_payment', 'paid', 'cancelled', 'expired']
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} deve ter no máximo ${max} caracteres.`)
    .nullable()
    .transform(value => value || null)

const searchText = z
  .string()
  .trim()
  .max(120, 'A busca deve ter no máximo 120 caracteres.')
  .nullable()
  .transform(value => value || null)

const centsExact = (value: number) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6

export const ticketTypePayloadSchema = z
  .object({
    id: z.guid().nullable(),
    name: z.string().trim().min(1, 'Dê um nome ao ingresso.').max(80, 'O nome do ingresso deve ter no máximo 80 caracteres.'),
    category_label: optionalText(40, 'O tipo do ingresso'),
    lot_label: optionalText(40, 'O lote'),
    description: optionalText(1000, 'A descrição'),
    usage_rules: optionalText(1000, 'As regras de utilização'),
    price: z
      .number({ error: 'Valor inválido.' })
      .min(0, 'Valor inválido.')
      .max(100000, 'Valor inválido.')
      .refine(centsExact, 'Valor inválido.')
      .transform(value => Math.round(value * 100) / 100),
    quantity: z
      .number({ error: 'Quantidade inválida.' })
      .int('Quantidade inválida.')
      .min(1, 'Quantidade mínima de 1.')
      .max(100000, 'A quantidade deve ser de no máximo 100000.'),
    per_buyer_limit: z
      .number({ error: 'Limite por comprador inválido.' })
      .int('Limite por comprador inválido.')
      .min(1, 'Limite mínimo de 1 por comprador.')
      .max(MAX_TICKETS_PER_ITEM, `O limite por comprador deve ser de no máximo ${MAX_TICKETS_PER_ITEM}.`),
    sales_starts_on: z.string().regex(DATE_ONLY, 'Informe o início das vendas.'),
    sales_ends_on: z.string().regex(DATE_ONLY, 'Informe o fim das vendas.'),
    requires_holder_name: z.boolean(),
    active: z.boolean(),
  })
  .refine(value => value.sales_starts_on <= value.sales_ends_on, { message: 'O fim das vendas é anterior ao início.' })

export const ticketingInputSchema = z
  .object({
    championshipId: z.guid(),
    expectedRevision: z.number().int().min(1),
    enabled: z.boolean(),
    forRegistrants: z.boolean(),
    types: z.array(ticketTypePayloadSchema).max(MAX_TICKET_TYPES, `Cadastre no máximo ${MAX_TICKET_TYPES} tipos de ingresso.`),
  })
  .refine(value => {
    const ids = value.types.flatMap(type => (type.id ? [type.id] : []))
    return new Set(ids).size === ids.length
  }, { message: 'Tipo de ingresso repetido.' })

const holderName = z.string().trim().max(120, 'O nome do portador deve ter no máximo 120 caracteres.')

export const ticketSaleItemSchema = z
  .object({
    ticket_type_id: z.guid('Ingresso inválido.'),
    quantity: z
      .number({ error: 'Quantidade inválida.' })
      .int('Quantidade inválida.')
      .min(1, 'Quantidade inválida.')
      .max(MAX_TICKETS_PER_ITEM, 'Quantidade inválida.'),
    holder_names: z.array(holderName).max(MAX_TICKETS_PER_ITEM).optional(),
  })
  .refine(value => (value.holder_names?.length ?? 0) <= value.quantity, { message: 'Há mais portadores do que ingressos.' })

const ticketSaleItemsSchema = z
  .array(ticketSaleItemSchema)
  .min(1, 'Escolha ao menos um ingresso.')
  .max(MAX_TICKET_TYPES, 'Escolha ao menos um ingresso.')
  .refine(items => new Set(items.map(item => item.ticket_type_id)).size === items.length, { message: 'Ingresso repetido no pedido.' })

const buyerName = z.string().trim().min(1, 'Informe o nome do comprador.').max(120, 'O nome do comprador deve ter no máximo 120 caracteres.')

const buyerEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(200, 'E-mail inválido.')
  .regex(BUYER_EMAIL_PATTERN, 'E-mail inválido.')

export const counterSaleInputSchema = z.object({
  championshipId: z.guid(),
  items: ticketSaleItemsSchema,
  buyerName,
  buyerEmail: z.union([buyerEmail, z.literal('')]).nullable().transform(value => value || null),
  paymentMethodId: z.guid('Escolha a forma de pagamento.').nullable(),
  operationId: z.guid(),
})

export const ticketPurchaseInputSchema = z.object({
  championshipId: z.guid(),
  items: ticketSaleItemsSchema,
  buyerName: z.string().trim().min(3, 'Informe o nome completo.').max(120, 'O nome do comprador deve ter no máximo 120 caracteres.'),
  buyerEmail,
  operationId: z.guid(),
})

export const confirmTicketCashInputSchema = z.object({
  orderId: z.guid(),
  paymentMethodId: z.guid('Escolha a forma de pagamento.'),
})

export const cancelTicketOrderInputSchema = z.object({
  orderId: z.guid(),
  reason: z.string().trim().min(1, 'Informe o motivo do cancelamento.').max(500, 'O motivo deve ter no máximo 500 caracteres.'),
})

export const ticketOrdersQuerySchema = z.object({
  championshipId: z.guid(),
  search: searchText,
  status: z.enum(TICKET_ORDER_STATUSES).nullable(),
  page: z.number().int().min(0).max(10000),
})

export const credentialInputSchema = z.object({
  championshipId: z.guid(),
  code: z.string().trim().min(1, 'Informe o código do ingresso.').max(200, 'Código inválido.'),
})

export const credentialListQuerySchema = z.object({
  championshipId: z.guid(),
  search: searchText,
})
