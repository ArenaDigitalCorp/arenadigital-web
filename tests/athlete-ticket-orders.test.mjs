import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { create } from 'qrcode'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const orders = loadTypescriptModule('src/modules/athlete-events/ticket-orders.ts')
const qr = loadTypescriptModule('src/modules/athlete-events/ticket-qr.ts')
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const plain = value => JSON.parse(JSON.stringify(value))

const INTEIRA = '22222222-2222-4222-8222-222222222222'
const MEIA = '33333333-3333-4333-8333-333333333333'

function ticket(overrides = {}) {
  return {
    id: 't1',
    code: 'PED-ABC123-1',
    position: 1,
    ticket_type_id: INTEIRA,
    type_name: 'Arquibancada',
    category_label: 'Inteira',
    lot_label: '1º lote',
    unit_price: '50.00',
    holder_name: null,
    checked_in_at: null,
    ...overrides,
  }
}

test('ticket validity follows the order status and the check-in', () => {
  assert.equal(orders.ticketValidity(ticket(), 'paid'), 'valid')
  assert.equal(orders.ticketValidity(ticket({ checked_in_at: '2027-01-04T13:00:00Z' }), 'paid'), 'checked_in')
  assert.equal(orders.ticketValidity(ticket(), 'pending_payment'), 'pending')
  assert.equal(orders.ticketValidity(ticket({ checked_in_at: '2027-01-04T13:00:00Z' }), 'cancelled'), 'void')
  assert.equal(orders.ticketValidity(ticket(), 'expired'), 'void')
})

test('order tickets group by type and paid price, in ticket order', () => {
  const groups = orders.groupOrderTickets([
    ticket({ id: 't3', position: 3, ticket_type_id: MEIA, type_name: 'Arquibancada', category_label: 'Meia', unit_price: '25.00' }),
    ticket({ id: 't1', position: 1 }),
    ticket({ id: 't2', position: 2 }),
    ticket({ id: 't4', position: 4, unit_price: '60.00', lot_label: '2º lote' }),
  ])
  assert.deepEqual(plain(groups), [
    { ticketTypeId: INTEIRA, label: 'Arquibancada · Inteira · 1º lote', quantity: 2, unitCents: 5000, amountCents: 10000 },
    { ticketTypeId: MEIA, label: 'Arquibancada · Meia · 1º lote', quantity: 1, unitCents: 2500, amountCents: 2500 },
    { ticketTypeId: INTEIRA, label: 'Arquibancada · Inteira · 2º lote', quantity: 1, unitCents: 6000, amountCents: 6000 },
  ])
  assert.deepEqual(plain(orders.groupOrderTickets([])), [])
})

test('ticket labels skip blank parts and free tickets read "Grátis"', () => {
  assert.equal(orders.ticketTypeLabel({ type_name: 'Infantil', category_label: ' ', lot_label: null }), 'Infantil')
  assert.equal(orders.ticketPriceLabel(0), 'Grátis')
  assert.match(orders.ticketPriceLabel(2750), /^R\$\s27,50$/)
  assert.equal(orders.ticketCountLabel(1), '1 ingresso')
  assert.equal(orders.ticketCountLabel(3), '3 ingressos')
})

test('every order status and refund reason has wording', () => {
  for (const status of ['paid', 'pending_payment', 'cancelled', 'expired']) {
    assert.ok(orders.TICKET_ORDER_STATUS_LABEL[status])
    assert.ok(orders.TICKET_ORDER_STATUS_CLASS[status])
  }
  for (const reason of ['arena_cancelled_order', 'championship_cancelled', 'order_cancelled', 'duplicate_paid_order', 'late_payment_closed', 'late_payment_capacity_conflict', 'late_payment_buyer_limit']) {
    assert.ok(orders.TICKET_REFUND_CAUSE[reason])
  }
})

test('a pending order past its hold reads as expired, and only open online orders are payable on the site', () => {
  const now = Date.parse('2027-01-04T12:00:00Z')
  assert.equal(orders.ticketOrderStatusAt({ status: 'pending_payment', hold_expires_at: '2027-01-04T12:00:01Z' }, now), 'pending_payment')
  assert.equal(orders.ticketOrderStatusAt({ status: 'pending_payment', hold_expires_at: '2027-01-04T12:00:00Z' }, now), 'expired')
  assert.equal(orders.ticketOrderStatusAt({ status: 'pending_payment', hold_expires_at: null }, now), 'pending_payment')
  assert.equal(orders.ticketOrderStatusAt({ status: 'paid', hold_expires_at: '2027-01-01T00:00:00Z' }, now), 'paid')
  assert.equal(orders.ticketOrderStatusAt({ status: 'cancelled', hold_expires_at: '2027-01-01T00:00:00Z' }, now), 'cancelled')
  assert.equal(orders.ticketOrderOnlinePayable({ status: 'pending_payment', pix_available: false, card_available: true }), true)
  assert.equal(orders.ticketOrderOnlinePayable({ status: 'pending_payment', pix_available: false, card_available: false }), false)
  assert.equal(orders.ticketOrderOnlinePayable({ status: 'paid', pix_available: true, card_available: true }), false)
})

test('the box office charges face value: the online fee never reaches the counter', () => {
  assert.equal(orders.boxOfficeDueCents({ subtotal: 50, fee_total: 5, total: 55 }), 5000)
  assert.equal(orders.boxOfficeDueCents({ subtotal: '27.50' }), 2750)
  const purchase = read('src/modules/athlete-events/components/TicketPurchase.tsx')
  assert.match(purchase, /`Pague \$\{formatCents\(boxOfficeDueCents\(order\)\)\} na bilheteria da arena/)
  assert.doesNotMatch(purchase, /toCents\(order\.total\)\)\} na bilheteria/)
  const list = read('src/modules/athlete-events/components/MyRegistrationsList.tsx')
  assert.match(list, /`Pague \$\{formatCents\(boxOfficeDueCents\(order\)\)\} na bilheteria da arena até \$\{hold\} informando o pedido \$\{order\.code\}\.`/)
})

test('order items read as quantity × type, in ticket order', () => {
  assert.equal(
    orders.ticketOrderItemsLabel([
      ticket({ id: 't2', position: 2, ticket_type_id: MEIA, category_label: 'Meia', unit_price: '25.00' }),
      ticket({ id: 't1', position: 1 }),
      ticket({ id: 't3', position: 3 }),
    ]),
    '2× Arquibancada · Inteira · 1º lote, 1× Arquibancada · Meia · 1º lote',
  )
  assert.equal(orders.ticketOrderItemsLabel([]), '')
})

test('registrations and orders share one list, newest first', () => {
  const registration = (id, created_at) => ({ id, created_at })
  const order = (id, created_at) => ({ id, created_at })
  const entries = orders.myAreaEntries(
    [registration('r1', '2027-01-02T10:00:00Z'), registration('r2', '2027-01-04T10:00:00-03:00')],
    [order('o1', '2027-01-03T10:00:00Z'), order('o2', '2027-01-04T12:00:00Z')],
  )
  assert.deepEqual(
    plain(entries.map(entry => `${entry.kind}:${(entry.registration ?? entry.order).id}`)),
    ['registration:r2', 'order:o2', 'order:o1', 'registration:r1'],
  )
  assert.deepEqual(plain(orders.myAreaEntries([], [])), [])
})

test('the athlete credential belongs to the member at the position its code names', () => {
  const members = [
    { athlete_id: 'a1', name: 'Ana Souza', position: 1 },
    { athlete_id: 'a2', name: 'Bia Lima', position: 2 },
  ]
  const credential = code => ({ code, qr: `ARENADIGITAL:CAMP:${code}`, checked_in_at: null })
  assert.equal(orders.registrantCredentialHolder({ credential: credential('INS-AB12CD-A2'), members }), 'Bia Lima')
  assert.equal(orders.registrantCredentialHolder({ credential: credential('INS-AB12CD-A1'), members }), 'Ana Souza')
  assert.equal(orders.registrantCredentialHolder({ credential: credential('INS-AB12CD-A3'), members }), null)
  assert.equal(orders.registrantCredentialHolder({ credential: null, members }), null)
})

test('prices drop the online fee when the arena only takes payment at the box office', () => {
  const cart = loadTypescriptModule('src/modules/athlete-events/ticket-cart.ts')
  const types = [{ id: 'a', price: 50, fee: 5 }, { id: 'b', price: 0, fee: 0 }]
  assert.deepEqual(plain(cart.chargedTicketTypes(types, true)), types)
  assert.deepEqual(plain(cart.chargedTicketTypes(types, false)), [{ id: 'a', price: 50, fee: 0 }, { id: 'b', price: 0, fee: 0 }])
  assert.equal(cart.ticketUnitCents(cart.chargedTicketTypes(types, false)[0]), 5000)
  assert.match(read('src/app/eventos/[id]/page.tsx'), /chargedTicketTypes\(\s*\(ticketing\?\.types \?\? \[\]\)[\s\S]*?Boolean\(ticketing\?\.online_payment\),\s*\)/)
})

test('the side card keeps the registration fee and the ticket price in separate blocks, each with its own action', () => {
  const page = read('src/app/eventos/[id]/page.tsx')
  const card = page.slice(page.indexOf('<aside'), page.indexOf('</aside>'))
  const registration = card.slice(card.indexOf('>Inscrição<'), card.indexOf('>Ingressos para o público<'))
  const tickets = card.slice(card.indexOf('>Ingressos para o público<'))
  assert.ok(registration.includes('championshipFeeLabel(categories)'))
  assert.ok(!registration.includes('TicketPurchaseTrigger'))
  assert.match(tickets, /onSaleTicketsPriceLabel\(ticketTypes\)[\s\S]*?<TicketPurchaseTrigger/)
  assert.ok(card.indexOf('{ticketsOnSale && (') < card.indexOf('>Ingressos para o público<'))
})

test('the ticket QR draws exactly the dark modules of the code, inside a quiet zone', () => {
  const value = 'PED-ABC123-1'
  const { modules } = create(value, { errorCorrectionLevel: 'M' })
  const shape = qr.qrSvgShape(value)
  assert.equal(shape.size, modules.size + 2 * qr.QR_QUIET_ZONE)
  const squares = shape.d.match(/M\d+ \d+h1v1h-1z/g) ?? []
  const dark = modules.data.reduce((total, bit) => total + (bit ? 1 : 0), 0)
  assert.equal(squares.length, dark)
  assert.equal(shape.d.replace(/M\d+ \d+h1v1h-1z/g, ''), '')
  for (const square of squares) {
    const [column, row] = square.slice(1).split('h')[0].split(' ').map(Number)
    assert.ok(column >= qr.QR_QUIET_ZONE && column < modules.size + qr.QR_QUIET_ZONE)
    assert.ok(row >= qr.QR_QUIET_ZONE && row < modules.size + qr.QR_QUIET_ZONE)
    assert.equal(modules.data[(row - qr.QR_QUIET_ZONE) * modules.size + (column - qr.QR_QUIET_ZONE)], 1)
  }
  assert.equal(qr.qrSvgShape(value).d, shape.d)
  assert.notEqual(qr.qrSvgShape('PED-ABC123-2').d, shape.d)
})

test('ticket purchase submits once, keeps the operation for retries and hands paid orders to the payment page', () => {
  const source = read('src/modules/athlete-events/components/TicketPurchase.tsx')
  const submit = source.slice(source.indexOf('async function submit()'))
  assert.match(submit, /^async function submit\(\) \{\n\s+if \(inFlight\.current\) return/)
  assert.match(submit, /operation\.current = nextOperation\(operation\.current, purchaseSignature\(payload\), newOperationId\)/)
  assert.match(source, /crypto\.randomUUID\(\)/)
  assert.match(submit, /purchaseTicketsAction\(\{ \.\.\.payload, operationId: operation\.current\.operationId \}\)\.catch\(\(\) => null\)/)
  assert.match(submit, /if \(result\.code\) \{\n\s+operation\.current = null/)
  assert.match(submit, /router\.push\(ticketOrderPaymentPath\(result\.data\.id\)\)\n\s+return/)
  assert.match(source, /if \(!next && inFlight\.current\) return/)
  assert.match(source, /holderSlots\(line\)\.map\(/)
})
