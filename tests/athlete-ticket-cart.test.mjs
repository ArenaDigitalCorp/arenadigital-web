import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const cart = loadTypescriptModule('src/modules/athlete-events/ticket-cart.ts')
const paymentPhase = loadTypescriptModule('src/modules/athlete-events/payment-phase.ts')

const CHAMPIONSHIP = '11111111-1111-4111-8111-111111111111'
const OTHER_CHAMPIONSHIP = '99999999-9999-4999-8999-999999999999'
const INTEIRA = '22222222-2222-4222-8222-222222222222'
const MEIA = '33333333-3333-4333-8333-333333333333'
const plain = value => JSON.parse(JSON.stringify(value))

function ticketType(overrides = {}) {
  return {
    id: INTEIRA,
    name: 'Arquibancada',
    category_label: 'Inteira',
    lot_label: '1º lote',
    description: null,
    usage_rules: null,
    price: '50.00',
    fee: '5.00',
    per_buyer_limit: 4,
    sales_starts_on: '2026-12-01',
    sales_ends_on: '2026-12-20',
    requires_holder_name: false,
    active: true,
    position: 1,
    available: 100,
    state: 'on_sale',
    ...overrides,
  }
}

function order(overrides = {}) {
  return {
    id: 'order',
    code: 'PED-AAAAAA',
    source: 'online',
    status: 'paid',
    payment_status: 'paid',
    hold_expires_at: null,
    championship: { id: CHAMPIONSHIP },
    tickets: [{ ticket_type_id: INTEIRA }, { ticket_type_id: INTEIRA }],
    pix_available: true,
    card_available: true,
    ...overrides,
  }
}

const inteira = ticketType()
const meia = ticketType({ id: MEIA, category_label: 'Meia', price: '25.00', fee: '2.50', requires_holder_name: true, per_buyer_limit: 2 })
const types = [inteira, meia]

test('unit price adds the buyer fee in exact cents', () => {
  assert.equal(cart.ticketUnitCents(inteira), 5500)
  assert.equal(cart.ticketUnitCents(meia), 2750)
  assert.equal(cart.ticketUnitCents(ticketType({ price: '0', fee: '0' })), 0)
  assert.equal(cart.ticketUnitCents(ticketType({ price: '10.10', fee: '1.01' })), 1111)
})

test('the public ticket price counts only types on sale and starts from the cheapest paid one', () => {
  const arquibancada = ticketType({ price: '20.00', fee: '2.00' })
  const camarote = ticketType({ id: MEIA, price: '25.00', fee: '2.50' })
  assert.equal(cart.onSaleTicketsPriceLabel([]), null)
  assert.equal(cart.onSaleTicketsPriceLabel([ticketType({ state: 'soon' }), ticketType({ id: MEIA, state: 'sold_out' })]), null)
  assert.match(cart.onSaleTicketsPriceLabel([arquibancada]), /^R\$\s?22,00$/)
  assert.match(cart.onSaleTicketsPriceLabel([arquibancada, { ...arquibancada, id: MEIA }]), /^R\$\s?22,00$/)
  assert.match(cart.onSaleTicketsPriceLabel([camarote, arquibancada]), /^a partir de R\$\s?22,00$/)
  assert.match(cart.onSaleTicketsPriceLabel([camarote, { ...arquibancada, state: 'soon' }]), /^R\$\s?27,50$/)
  assert.match(cart.onSaleTicketsPriceLabel([ticketType({ price: '0', fee: '0' }), camarote]), /^a partir de R\$\s?27,50$/)
  assert.equal(cart.onSaleTicketsPriceLabel([ticketType({ price: '0', fee: '0' })]), 'Grátis')
})

test('short dates come straight from the local date string, without a time zone shift', () => {
  assert.equal(cart.shortLocalDate('2026-12-01'), '01/12')
  assert.equal(cart.shortLocalDate('2027-01-31'), '31/01')
  assert.equal(cart.shortLocalDate(null), '—')
  assert.equal(cart.shortLocalDate('2026-12-01T03:00:00Z'), '—')
})

const NOW = Date.parse('2026-12-06T12:00:00Z')
const OPEN_HOLD = '2026-12-06T12:30:00Z'
const LAPSED_HOLD = '2026-12-06T11:59:59Z'

test('only online paid orders or pending orders with an open hold count toward the buyer limit', () => {
  const held = cart.ticketsHeldByType(
    [
      order(),
      order({ id: 'pending', status: 'pending_payment', hold_expires_at: OPEN_HOLD, tickets: [{ ticket_type_id: MEIA }] }),
      order({ id: 'lapsed', status: 'pending_payment', hold_expires_at: LAPSED_HOLD, tickets: [{ ticket_type_id: MEIA }] }),
      order({ id: 'no-hold', status: 'pending_payment', hold_expires_at: null, tickets: [{ ticket_type_id: MEIA }] }),
      order({ id: 'expired', status: 'expired', tickets: [{ ticket_type_id: INTEIRA }] }),
      order({ id: 'cancelled', status: 'cancelled', tickets: [{ ticket_type_id: INTEIRA }] }),
      order({ id: 'counter', source: 'counter', tickets: [{ ticket_type_id: INTEIRA }] }),
      order({ id: 'other', championship: { id: OTHER_CHAMPIONSHIP } }),
    ],
    CHAMPIONSHIP,
    NOW,
  )
  assert.equal(held.get(INTEIRA), 2)
  assert.equal(held.get(MEIA), 1)
  assert.equal(held.size, 2)
})

test('a hold ending exactly now no longer counts, matching the server comparison', () => {
  const held = cart.ticketsHeldByType([order({ status: 'pending_payment', hold_expires_at: '2026-12-06T12:00:00Z' })], CHAMPIONSHIP, NOW)
  assert.equal(held.size, 0)
})

test('pending orders with an open hold are listed only for the championship being viewed', () => {
  const pending = cart.pendingTicketOrders(
    [
      order({ id: 'a', status: 'pending_payment', hold_expires_at: OPEN_HOLD }),
      order({ id: 'b' }),
      order({ id: 'c', status: 'pending_payment', hold_expires_at: OPEN_HOLD, championship: { id: OTHER_CHAMPIONSHIP } }),
      order({ id: 'd', status: 'pending_payment', hold_expires_at: LAPSED_HOLD }),
    ],
    CHAMPIONSHIP,
    NOW,
  )
  assert.deepEqual(pending.map(item => item.id), ['a'])
})

test('max tickets is the smallest of stock, remaining buyer limit and the per-item cap, and zero off sale', () => {
  assert.equal(cart.maxTickets(inteira, 0), 4)
  assert.equal(cart.maxTickets(inteira, 3), 1)
  assert.equal(cart.maxTickets(inteira, 6), 0)
  assert.equal(cart.maxTickets(ticketType({ available: 2 }), 0), 2)
  assert.equal(cart.maxTickets(ticketType({ per_buyer_limit: 500, available: 900 }), 0), 100)
  for (const state of ['soon', 'sold_out', 'closed', 'inactive']) assert.equal(cart.maxTickets(ticketType({ state }), 0), 0, state)
})

test('quantity changes clamp to the limit, drop empty lines and truncate holders', () => {
  let current = cart.setTicketQuantity({}, MEIA, 2, 2)
  current = cart.setTicketHolder(current, MEIA, 0, 'Ana')
  current = cart.setTicketHolder(current, MEIA, 1, 'Bia')
  assert.deepEqual(plain(current[MEIA]), { quantity: 2, holders: ['Ana', 'Bia'] })
  current = cart.setTicketQuantity(current, MEIA, 9, 2)
  assert.equal(cart.quantityOf(current, MEIA), 2)
  current = cart.setTicketQuantity(current, MEIA, 1, 2)
  assert.deepEqual(plain(current[MEIA]), { quantity: 1, holders: ['Ana'] })
  current = cart.setTicketQuantity(current, MEIA, -3, 2)
  assert.equal(MEIA in current, false)
  assert.equal(cart.quantityOf(cart.setTicketQuantity({}, INTEIRA, 2.9, 4), INTEIRA), 2)
})

test('holder edits ignore lines and positions outside the cart', () => {
  const base = cart.setTicketQuantity({}, MEIA, 2, 2)
  assert.equal(cart.setTicketHolder(base, INTEIRA, 0, 'Ana'), base)
  assert.equal(cart.setTicketHolder(base, MEIA, 2, 'Ana'), base)
  assert.equal(cart.setTicketHolder(base, MEIA, -1, 'Ana'), base)
  assert.deepEqual(plain(cart.setTicketHolder(base, MEIA, 1, 'Bia')[MEIA].holders), ['', 'Bia'])
})

test('holder slots render one field per ticket, even before any name is typed', () => {
  let current = cart.setTicketQuantity({}, MEIA, 2, 2)
  assert.deepEqual(plain(cart.holderSlots(current[MEIA])), ['', ''])
  current = cart.setTicketHolder(current, MEIA, 0, 'Ana')
  current = cart.setTicketQuantity(current, MEIA, 1, 2)
  assert.deepEqual(plain(cart.holderSlots(current[MEIA])), ['Ana'])
})

test('a refreshed catalog clamps the cart to what is still allowed', () => {
  let current = cart.setTicketQuantity({}, INTEIRA, 4, 4)
  current = cart.setTicketQuantity(current, MEIA, 2, 2)
  const refreshed = [ticketType({ available: 1 }), { ...meia, state: 'sold_out' }]
  const clamped = cart.clampCart(current, refreshed, new Map())
  assert.equal(cart.quantityOf(clamped, INTEIRA), 1)
  assert.equal(MEIA in clamped, false)
  assert.equal(cart.quantityOf(cart.clampCart(current, [inteira], new Map()), MEIA), 0)
})

test('count and total follow catalog order and include the fee', () => {
  let current = cart.setTicketQuantity({}, MEIA, 1, 2)
  current = cart.setTicketQuantity(current, INTEIRA, 2, 4)
  assert.equal(cart.cartTicketCount(current, types), 3)
  assert.equal(cart.cartTotalCents(current, types), 2 * 5500 + 2750)
  assert.equal(cart.cartFeeCents(current, types), 2 * 500 + 250)
  assert.deepEqual(cart.cartLines(current, types).map(({ type }) => type.id), [INTEIRA, MEIA])
  assert.equal(cart.cartTotalCents({}, types), 0)
  assert.equal(cart.cartFeeCents({}, types), 0)
})

test('buyer issues reuse the purchase schema messages', () => {
  assert.deepEqual(plain(cart.buyerIssues({ name: 'Ana Souza', email: 'ana@example.com' })), {})
  assert.deepEqual(plain(cart.buyerIssues({ name: ' A ', email: 'ana@' })), { name: 'Informe o nome completo.', email: 'E-mail inválido.' })
})

test('holder issues flag every blank nominal holder and ignore non-nominal types', () => {
  let current = cart.setTicketQuantity({}, MEIA, 2, 2)
  current = cart.setTicketQuantity(current, INTEIRA, 3, 4)
  current = cart.setTicketHolder(current, MEIA, 0, '  ')
  assert.deepEqual(plain(cart.holderIssues(current, types)), {
    [cart.holderKey(MEIA, 0)]: 'Nome do portador.',
    [cart.holderKey(MEIA, 1)]: 'Nome do portador.',
  })
  current = cart.setTicketHolder(current, MEIA, 0, 'Ana')
  current = cart.setTicketHolder(current, MEIA, 1, 'Bia')
  assert.deepEqual(plain(cart.holderIssues(current, types)), {})
})

test('payload sends holder names only for nominal types, trimmed, with a normalized buyer', () => {
  let current = cart.setTicketQuantity({}, INTEIRA, 2, 4)
  current = cart.setTicketQuantity(current, MEIA, 2, 2)
  current = cart.setTicketHolder(current, MEIA, 0, '  Ana  ')
  current = cart.setTicketHolder(current, MEIA, 1, 'Bia')
  current = cart.setTicketHolder(current, INTEIRA, 0, 'Ignorado')
  assert.deepEqual(plain(cart.purchasePayload(CHAMPIONSHIP, current, types, { name: '  Ana Souza ', email: ' ANA@Example.com ' })), {
    championshipId: CHAMPIONSHIP,
    items: [
      { ticket_type_id: INTEIRA, quantity: 2 },
      { ticket_type_id: MEIA, quantity: 2, holder_names: ['Ana', 'Bia'] },
    ],
    buyerName: 'Ana Souza',
    buyerEmail: 'ana@example.com',
  })
})

test('the operation id survives retries of the same payload and changes when anything changes', () => {
  let counter = 0
  const createId = () => `op-${(counter += 1)}`
  const current = cart.setTicketQuantity({}, INTEIRA, 1, 4)
  const signature = cart.purchaseSignature(cart.purchasePayload(CHAMPIONSHIP, current, types, { name: 'Ana Souza', email: 'ana@example.com' }))
  const first = cart.nextOperation(null, signature, createId)
  assert.equal(first.operationId, 'op-1')
  assert.equal(cart.nextOperation(first, signature, createId), first)
  const changed = cart.purchaseSignature(cart.purchasePayload(CHAMPIONSHIP, cart.setTicketQuantity(current, INTEIRA, 2, 4), types, { name: 'Ana Souza', email: 'ana@example.com' }))
  assert.equal(cart.nextOperation(first, changed, createId).operationId, 'op-2')
  const otherBuyer = cart.purchaseSignature(cart.purchasePayload(CHAMPIONSHIP, current, types, { name: 'Ana Lima', email: 'ana@example.com' }))
  assert.notEqual(otherBuyer, signature)
})

test('state labels and classes follow the prototype badges', () => {
  assert.deepEqual(plain(cart.TICKET_STATE_LABEL), {
    soon: 'Em breve',
    on_sale: 'À venda',
    sold_out: 'Esgotado',
    closed: 'Vendas encerradas',
    inactive: 'Inativo',
  })
  assert.equal(cart.TICKET_STATE_CLASS.on_sale, 'bg-teal-50 text-teal-700')
  assert.equal(cart.TICKET_STATE_CLASS.sold_out, 'bg-orange-50 text-orange-700')
})

function ticketOrderView(status, payment = null, overrides = {}) {
  return {
    order: { status, pix_available: true, card_available: true, hold_expires_at: '2026-12-06T13:00:00Z', ...overrides },
    payment,
  }
}

test('ticket order phases map paid to confirmed and reuse the registration charge rules', () => {
  assert.equal(paymentPhase.ticketOrderPhaseOf(ticketOrderView('paid'), NOW), 'confirmed')
  assert.equal(paymentPhase.ticketOrderPhaseOf(ticketOrderView('cancelled'), NOW), 'cancelled')
  assert.equal(paymentPhase.ticketOrderPhaseOf(ticketOrderView('expired'), NOW), 'expired')
  assert.equal(paymentPhase.ticketOrderPhaseOf(ticketOrderView('pending_payment'), NOW), 'choose')
  assert.equal(paymentPhase.ticketOrderPhaseOf(ticketOrderView('pending_payment', null, { pix_available: false, card_available: false }), NOW), 'unavailable')
  const qr = { id: 'p', billing_type: 'PIX', status: 'pending', amount_cents: 5500, expires_at: '2026-12-06T12:30:00Z', pix_expires_at: null, paid_at: null, pix_payload: 'pix', pix_qr_code_base64: 'qr' }
  assert.equal(paymentPhase.ticketOrderPhaseOf(ticketOrderView('pending_payment', qr), NOW), 'qr')
  assert.equal(paymentPhase.ticketOrderPhaseOf(ticketOrderView('pending_payment', { ...qr, expires_at: '2026-12-06T11:59:00Z' }), NOW), 'choose')
  const card = { ...qr, billing_type: 'CREDIT_CARD', pix_payload: null, invoice_url: 'https://pay.example/i/1' }
  assert.equal(paymentPhase.ticketOrderPhaseOf(ticketOrderView('pending_payment', card), NOW), 'invoice')
  assert.equal(paymentPhase.defaultChargeMethod(paymentPhase.ticketOrderChargeView(ticketOrderView('pending_payment', card)), 'invoice'), 'card')
  assert.equal(paymentPhase.ticketOrderPhaseOf(ticketOrderView('pending_payment', { ...qr, status: 'retryable' }), NOW), 'retry')
})
