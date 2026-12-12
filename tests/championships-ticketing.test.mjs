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

const fee = loadTypescriptModule('src/modules/championships/ticket-fee.ts')
const ticketingDraft = loadTypescriptModule('src/modules/championships/ticketing-draft.ts')
const datetime = loadTypescriptModule('src/modules/championships/datetime.ts')

const plain = value => JSON.parse(JSON.stringify(value))
const normalizeSpaces = value => value.replace(/\s/g, ' ')

test('ticket fee matches the database rounding in integer cents', () => {
  const percent = value => ({ fee_mode: 'percent', fee_value: value })
  const fixed = value => ({ fee_mode: 'fixed', fee_value: value })
  assert.equal(fee.ticketFeeCents(2500, percent(10)), 250)
  assert.equal(fee.ticketFeeCents(1999, percent(7.5)), 150)
  assert.equal(fee.ticketFeeCents(1005, percent(10)), 101)
  assert.equal(fee.ticketFeeCents(1004, percent(10)), 100)
  assert.equal(fee.ticketFeeCents(1, percent(10)), 0)
  assert.equal(fee.ticketFeeCents(5, percent(10)), 1)
  assert.equal(fee.ticketFeeCents(0, percent(10)), 0)
  assert.equal(fee.ticketFeeCents(0, fixed(3.5)), 0)
  assert.equal(fee.ticketFeeCents(100, fixed(3.5)), 350)
  assert.equal(fee.ticketFeeCents(2500, percent(0)), 0)
  assert.equal(fee.ticketFeeCents(2500, null), 0)
  assert.equal(fee.buyerTotalCents(2500, percent(10)), 2750)
  assert.equal(fee.toCents(19.99), 1999)
  assert.equal(fee.toCents(0.29), 29)
})

test('fee label follows the prototype wording', () => {
  assert.equal(fee.feeLabel({ fee_mode: 'percent', fee_value: 10 }), '10% sobre o valor do ingresso')
  assert.equal(fee.feeLabel({ fee_mode: 'percent', fee_value: 7.5 }), '7,5% sobre o valor do ingresso')
  assert.equal(normalizeSpaces(fee.feeLabel({ fee_mode: 'fixed', fee_value: 2 })), 'R$ 2,00 por ingresso')
  assert.equal(fee.feeLabel({ fee_mode: 'fixed', fee_value: 0 }), 'Sem taxa')
  assert.equal(fee.feeLabel(null), 'Sem taxa')
})

test('local dates follow São Paulo and shift across months', () => {
  assert.equal(datetime.todayInSaoPaulo(new Date('2026-12-07T02:30:00Z')), '2026-12-06')
  assert.equal(datetime.todayInSaoPaulo(new Date('2026-12-07T03:00:00Z')), '2026-12-07')
  assert.equal(datetime.shiftLocalDate('2026-12-31', 1), '2027-01-01')
  assert.equal(datetime.shiftLocalDate('2027-03-01', -1), '2027-02-28')
  assert.equal(datetime.formatLocalDate('2027-01-05'), '05/01/2027')
  assert.equal(datetime.formatLocalDate(''), '—')
})

test('ticketing draft round-trips the backoffice json into the save payload', () => {
  const championship = {
    ticketing_enabled: true,
    tickets_for_registrants: true,
    ticketing: {
      enabled: true,
      tickets_for_registrants: true,
      types: [
        {
          id: TYPE_A,
          name: 'Arquibancada',
          category_label: 'Meia',
          lot_label: null,
          description: null,
          usage_rules: 'Documento na entrada.',
          price: 12.5,
          quantity: 80,
          per_buyer_limit: 4,
          sales_starts_on: '2026-12-10',
          sales_ends_on: '2026-12-20',
          requires_holder_name: true,
          active: false,
          paid: 3,
          reserved: 2,
          has_sales: true,
        },
      ],
    },
  }
  const draft = ticketingDraft.ticketingDraftFrom(championship)
  assert.equal(draft.types[0].price, '12,50')
  assert.equal(draft.types[0].sold, 5)
  assert.equal(draft.types[0].hasSales, true)
  const payloadOut = ticketingDraft.ticketingPayloadFrom(draft)
  assert.deepEqual(plain(payloadOut), {
    enabled: true,
    for_registrants: true,
    types: [
      {
        id: TYPE_A,
        name: 'Arquibancada',
        category_label: 'Meia',
        lot_label: '',
        description: '',
        usage_rules: 'Documento na entrada.',
        price: 12.5,
        quantity: 80,
        per_buyer_limit: 4,
        sales_starts_on: '2026-12-10',
        sales_ends_on: '2026-12-20',
        requires_holder_name: true,
        active: false,
      },
    ],
  })
  const parsed = payload.ticketingInputSchema.safeParse({ championshipId: CHAMPIONSHIP, expectedRevision: 1, enabled: true, forRegistrants: true, types: payloadOut.types })
  assert.equal(parsed.success, true)
  assert.equal(parsed.data.types[0].lot_label, null)
  assert.equal(ticketingDraft.sameTicketing(draft, ticketingDraft.ticketingDraftFrom(championship)), true)
  assert.equal(ticketingDraft.sameTicketing(draft, { ...draft, forRegistrants: false }), false)
  assert.deepEqual(plain(ticketingDraft.ticketingDraftFrom(null)), { enabled: false, forRegistrants: false, types: [] })
})

test('ticketing draft rejects blank or non-integer amounts before calling the database', () => {
  const draft = ticketingDraft.newTicketTypeDraft({ today: '2026-12-06', lastDay: '2026-12-20' })
  const out = ticketingDraft.ticketTypePayloadFrom({ ...draft, quantity: '', perBuyerLimit: '2.5', price: '10,999' })
  assert.equal(Number.isNaN(out.quantity), true)
  assert.equal(Number.isNaN(out.per_buyer_limit), true)
  assert.equal(Number.isNaN(out.price), true)
  assert.deepEqual(
    plain(ticketingDraft.ticketingIssues({ enabled: true, forRegistrants: false, types: [draft] }, '2026-12-20').map(issue => issue.message)),
    ['Arquibancada: Valor inválido.'],
  )
  assert.deepEqual(plain(ticketingDraft.ticketingIssues({ enabled: true, forRegistrants: false, types: [{ ...draft, price: '0' }] }, '2026-12-20')), [])
})

test('new ticket types default to today and close on the last event day', () => {
  const first = ticketingDraft.newTicketTypeDraft({ today: '2026-12-06', lastDay: '2026-12-20' })
  assert.equal(first.id, null)
  assert.equal(first.name, 'Arquibancada')
  assert.equal(first.categoryLabel, 'Inteira')
  assert.equal(first.lotLabel, '1º lote')
  assert.equal(first.price, '')
  assert.equal(first.salesStartsOn, '2026-12-06')
  assert.equal(first.salesEndsOn, '2026-12-20')
  const second = ticketingDraft.newTicketTypeDraft({ today: '2026-12-06', lastDay: '2026-12-20' })
  assert.notEqual(first.key, second.key)

  const past = ticketingDraft.newTicketTypeDraft({ today: '2026-12-25', lastDay: '2026-12-20' })
  assert.equal(past.salesStartsOn, '2026-12-20')
  assert.equal(past.salesEndsOn, '2026-12-20')

  const undated = ticketingDraft.newTicketTypeDraft({ today: '2026-12-06', lastDay: null })
  assert.equal(undated.salesEndsOn, '2026-12-31')
})

test('next lot continues after the source lot and raises the price', () => {
  const source = { ...ticketingDraft.newTicketTypeDraft({ today: '2026-12-01', lastDay: '2026-12-20' }), id: TYPE_B, key: TYPE_B, price: '25,00', salesEndsOn: '2026-12-10', sold: 9, hasSales: true, active: false }
  const next = ticketingDraft.nextLotDraft(source, '2026-12-20')
  assert.equal(next.id, null)
  assert.notEqual(next.key, source.key)
  assert.equal(next.lotLabel, '2º lote')
  assert.equal(next.price, '30,00')
  assert.equal(next.salesStartsOn, '2026-12-11')
  assert.equal(next.salesEndsOn, '2026-12-20')
  assert.equal(next.sold, 0)
  assert.equal(next.hasSales, false)
  assert.equal(next.active, true)

  const atEnd = ticketingDraft.nextLotDraft({ ...source, salesEndsOn: '2026-12-20' }, '2026-12-20')
  assert.equal(atEnd.salesStartsOn, '2026-12-20')
  assert.equal(ticketingDraft.nextLotDraft({ ...source, price: '' }, '2026-12-20').price, '')

  assert.equal(ticketingDraft.nextLotLabel('1º lote'), '2º lote')
  assert.equal(ticketingDraft.nextLotLabel('3º lote promocional'), '4º lote')
  assert.equal(ticketingDraft.nextLotLabel(''), '2º lote')
  assert.equal(ticketingDraft.nextLotLabel('Promocional'), 'Promocional (2)')
})

test('last event day is the São Paulo date of the end, or of the start without an end', () => {
  assert.equal(ticketingDraft.eventLastDay('2026-12-10T12:00:00Z', '2026-12-21T02:00:00Z'), '2026-12-20')
  assert.equal(ticketingDraft.eventLastDay('2026-12-11T01:00:00Z', null), '2026-12-10')
  assert.equal(ticketingDraft.eventLastDay(null, null), null)
  assert.equal(ticketingDraft.draftLastDay({ startsAt: '2026-12-10T09:00', endsAt: '2026-12-12T18:00' }), '2026-12-12')
  assert.equal(ticketingDraft.draftLastDay({ startsAt: '2026-12-10T09:00', endsAt: '' }), '2026-12-10')
  assert.equal(ticketingDraft.draftLastDay({ startsAt: '', endsAt: '' }), null)
  assert.equal(ticketingDraft.draftLastDay({ startsAt: '2026-12-10T09:00', endsAt: '2026-12-12T' }), '2026-12-12')
  assert.equal(ticketingDraft.draftLastDay({ startsAt: '2026-12-10T09:00', endsAt: 'T18:00' }), '2026-12-10')
  assert.equal(ticketingDraft.draftLastDay({ startsAt: 'T09:00', endsAt: '' }), null)
})

test('pending refunds list registrations and ticket orders together, oldest request first', () => {
  const payments = loadTypescriptModule('src/modules/championships/payments.ts')
  const labels = loadTypescriptModule('src/modules/championships/labels.ts')
  const registrationRefund = {
    payment_id: 'p1',
    registration_id: 'r1',
    amount_cents: 6000,
    reason: 'arena_cancelled_registration',
    state: 'requested',
    attempt_count: 1,
    requested_at: '2027-01-04T12:00:00Z',
    last_error_code: null,
  }
  const ticketRefund = {
    payment_id: 'p2',
    order_id: 'o1',
    order_code: 'PED-ABC123',
    amount_cents: 5500,
    reason: 'late_payment_buyer_limit',
    state: 'retryable',
    attempt_count: 2,
    requested_at: '2027-01-04T11:59:00Z',
    last_error_code: 'timeout',
  }
  const rows = payments.pendingRefundRows([registrationRefund, { ...registrationRefund, payment_id: 'p3', registration_id: 'gone', requested_at: '2027-01-04T12:01:00Z' }], [ticketRefund], new Map([['r1', 'Ana / Bia']]))
  assert.deepEqual(JSON.parse(JSON.stringify(rows)), [
    { key: 'ticket:p2', subject: 'Pedido PED-ABC123', reason: 'Pago depois do prazo, limite por comprador atingido', amountCents: 5500, state: 'retryable', attemptCount: 2, requestedAt: '2027-01-04T11:59:00Z' },
    { key: 'registration:p1', subject: 'Ana / Bia', reason: 'Inscrição cancelada pela arena', amountCents: 6000, state: 'requested', attemptCount: 1, requestedAt: '2027-01-04T12:00:00Z' },
    { key: 'registration:p3', subject: '—', reason: 'Inscrição cancelada pela arena', amountCents: 6000, state: 'requested', attemptCount: 1, requestedAt: '2027-01-04T12:01:00Z' },
  ])
  assert.deepEqual(JSON.parse(JSON.stringify(payments.pendingRefundRows([], [], new Map()))), [])
  for (const reason of ['arena_cancelled_order', 'championship_cancelled', 'order_cancelled', 'duplicate_paid_order', 'late_payment_closed', 'late_payment_capacity_conflict', 'late_payment_buyer_limit']) {
    assert.ok(labels.TICKET_REFUND_REASON_LABEL[reason], reason)
  }
})
