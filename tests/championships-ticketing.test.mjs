import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const payload = loadTypescriptModule('src/modules/championships/ticketing-payload.ts')

const CHAMPIONSHIP = '11111111-1111-4111-8111-111111111111'
const TYPE_A = '22222222-2222-4222-8222-222222222222'
const TYPE_B = '33333333-3333-4333-8333-333333333333'
const OPERATION = '44444444-4444-4444-8444-444444444444'
const METHOD = '55555555-5555-4555-8555-555555555555'

function ticketType(overrides = {}) {
  return {
    id: null,
    name: ' Arquibancada ',
    category_label: 'Inteira',
    lot_label: '1º lote',
    description: '',
    usage_rules: null,
    price: 25,
    quantity: 100,
    per_buyer_limit: 4,
    sales_starts_on: '2026-12-10',
    sales_ends_on: '2026-12-20',
    requires_holder_name: false,
    active: true,
    ...overrides,
  }
}

function ticketing(types, overrides = {}) {
  return { championshipId: CHAMPIONSHIP, expectedRevision: 3, enabled: true, forRegistrants: true, types, ...overrides }
}

function firstMessage(result) {
  return result.success ? null : result.error.issues[0]?.message
}

test('ticket type payload trims text, blanks empty optionals and keeps cents exact', () => {
  const parsed = payload.ticketingInputSchema.parse(ticketing([ticketType({ price: 10.1 })]))
  const [type] = parsed.types
  assert.equal(type.name, 'Arquibancada')
  assert.equal(type.description, null)
  assert.equal(type.usage_rules, null)
  assert.equal(type.price, 10.1)
  assert.equal(JSON.stringify(type.price), '10.1')
})

test('ticket type payload rejects fractions of a cent, zero quantity and inverted sales windows', () => {
  assert.equal(firstMessage(payload.ticketingInputSchema.safeParse(ticketing([ticketType({ price: 10.005 })]))), 'Valor inválido.')
  assert.equal(firstMessage(payload.ticketingInputSchema.safeParse(ticketing([ticketType({ price: -1 })]))), 'Valor inválido.')
  assert.equal(firstMessage(payload.ticketingInputSchema.safeParse(ticketing([ticketType({ quantity: 0 })]))), 'Quantidade mínima de 1.')
  assert.equal(firstMessage(payload.ticketingInputSchema.safeParse(ticketing([ticketType({ per_buyer_limit: 0 })]))), 'Limite mínimo de 1 por comprador.')
  assert.equal(firstMessage(payload.ticketingInputSchema.safeParse(ticketing([ticketType({ name: '   ' })]))), 'Dê um nome ao ingresso.')
  assert.equal(
    firstMessage(payload.ticketingInputSchema.safeParse(ticketing([ticketType({ sales_starts_on: '2026-12-21' })]))),
    'O fim das vendas é anterior ao início.',
  )
})

test('ticketing payload allows the same-day sales window, a free ticket and an empty draft list', () => {
  assert.equal(payload.ticketingInputSchema.safeParse(ticketing([ticketType({ price: 0, sales_starts_on: '2026-12-20' })])).success, true)
  assert.equal(payload.ticketingInputSchema.safeParse(ticketing([])).success, true)
})

test('ticketing payload rejects repeated type ids and more than 20 types', () => {
  assert.equal(
    firstMessage(payload.ticketingInputSchema.safeParse(ticketing([ticketType({ id: TYPE_A }), ticketType({ id: TYPE_A })]))),
    'Tipo de ingresso repetido.',
  )
  const many = Array.from({ length: 21 }, () => ticketType())
  assert.equal(firstMessage(payload.ticketingInputSchema.safeParse(ticketing(many))), 'Cadastre no máximo 20 tipos de ingresso.')
})

function counterSale(overrides = {}) {
  return {
    championshipId: CHAMPIONSHIP,
    items: [{ ticket_type_id: TYPE_A, quantity: 2 }],
    buyerName: ' Maria Souza ',
    buyerEmail: '',
    paymentMethodId: METHOD,
    operationId: OPERATION,
    ...overrides,
  }
}

test('counter sale turns a blank e-mail into null and lower-cases a filled one', () => {
  assert.equal(payload.counterSaleInputSchema.parse(counterSale()).buyerEmail, null)
  assert.equal(payload.counterSaleInputSchema.parse(counterSale({ buyerEmail: null })).buyerEmail, null)
  assert.equal(payload.counterSaleInputSchema.parse(counterSale({ buyerEmail: ' Maria@Exemplo.COM ' })).buyerEmail, 'maria@exemplo.com')
  assert.equal(firstMessage(payload.counterSaleInputSchema.safeParse(counterSale({ buyerEmail: 'maria@exemplo' }))), 'E-mail inválido.')
  assert.equal(payload.counterSaleInputSchema.parse(counterSale()).buyerName, 'Maria Souza')
})

test('sale items reject repeated types, more holders than tickets and quantities outside 1 to 100', () => {
  const twice = [{ ticket_type_id: TYPE_A, quantity: 1 }, { ticket_type_id: TYPE_A, quantity: 1 }]
  assert.equal(firstMessage(payload.counterSaleInputSchema.safeParse(counterSale({ items: twice }))), 'Ingresso repetido no pedido.')
  const holders = [{ ticket_type_id: TYPE_A, quantity: 1, holder_names: ['Ana', 'Bia'] }]
  assert.equal(firstMessage(payload.counterSaleInputSchema.safeParse(counterSale({ items: holders }))), 'Há mais portadores do que ingressos.')
  assert.equal(firstMessage(payload.counterSaleInputSchema.safeParse(counterSale({ items: [] }))), 'Escolha ao menos um ingresso.')
  for (const quantity of [0, 101, 1.5]) {
    assert.equal(
      firstMessage(payload.counterSaleInputSchema.safeParse(counterSale({ items: [{ ticket_type_id: TYPE_B, quantity }] }))),
      'Quantidade inválida.',
    )
  }
})

test('online purchase requires a full name and a valid e-mail', () => {
  const base = { championshipId: CHAMPIONSHIP, items: [{ ticket_type_id: TYPE_A, quantity: 1 }], operationId: OPERATION }
  assert.equal(firstMessage(payload.ticketPurchaseInputSchema.safeParse({ ...base, buyerName: 'Al', buyerEmail: 'a@b.co' })), 'Informe o nome completo.')
  assert.equal(firstMessage(payload.ticketPurchaseInputSchema.safeParse({ ...base, buyerName: 'Alice', buyerEmail: '' })), 'E-mail inválido.')
  assert.equal(payload.ticketPurchaseInputSchema.parse({ ...base, buyerName: 'Alice', buyerEmail: 'A@B.CO' }).buyerEmail, 'a@b.co')
})

test('order queries blank an empty search and only accept known statuses', () => {
  const parsed = payload.ticketOrdersQuerySchema.parse({ championshipId: CHAMPIONSHIP, search: '  ', status: null, page: 0 })
  assert.equal(parsed.search, null)
  assert.equal(payload.ticketOrdersQuerySchema.safeParse({ championshipId: CHAMPIONSHIP, search: null, status: 'refunded', page: 0 }).success, false)
  assert.equal(payload.TICKET_ORDERS_PAGE_SIZE, 10)
})

test('credential codes are trimmed and capped at 200 characters, like the database', () => {
  assert.equal(payload.credentialInputSchema.parse({ championshipId: CHAMPIONSHIP, code: ' ARENADIGITAL:ABC:XYZ ' }).code, 'ARENADIGITAL:ABC:XYZ')
  assert.equal(firstMessage(payload.credentialInputSchema.safeParse({ championshipId: CHAMPIONSHIP, code: ' ' })), 'Informe o código do ingresso.')
  assert.equal(firstMessage(payload.credentialInputSchema.safeParse({ championshipId: CHAMPIONSHIP, code: 'x'.repeat(201) })), 'Código inválido.')
})

test('cancelling an order needs a reason of up to 500 characters', () => {
  const order = '66666666-6666-4666-8666-666666666666'
  assert.equal(firstMessage(payload.cancelTicketOrderInputSchema.safeParse({ orderId: order, reason: ' ' })), 'Informe o motivo do cancelamento.')
  assert.equal(
    firstMessage(payload.cancelTicketOrderInputSchema.safeParse({ orderId: order, reason: 'x'.repeat(501) })),
    'O motivo deve ter no máximo 500 caracteres.',
  )
})
