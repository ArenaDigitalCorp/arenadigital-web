import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const view = loadTypescriptModule('src/modules/championships/ticketing-view.ts')
const cart = loadTypescriptModule('src/modules/athlete-events/ticket-cart.ts')

const plain = value => JSON.parse(JSON.stringify(value))
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const NOW = Date.parse('2027-02-20T15:00:00Z')

function ticketType(overrides = {}) {
  return {
    id: 't1',
    name: 'Arquibancada',
    price: '50.00',
    fee: '5.10',
    quantity: 10,
    paid: 0,
    reserved: 0,
    available: 10,
    per_buyer_limit: 4,
    requires_holder_name: false,
    active: true,
    state: 'on_sale',
    ...overrides,
  }
}

function summary(overrides = {}) {
  return {
    tickets_sold: 7,
    tickets_reserved: 2,
    orders_paid: 4,
    orders_pending: 1,
    ticket_revenue: '150.00',
    platform_fee_retained: '15.30',
    checked_in: 0,
    ...overrides,
  }
}

function order(overrides = {}) {
  return {
    status: 'pending_payment',
    payment_status: 'pending',
    has_cash_entry: false,
    hold_expires_at: '2027-02-20T16:00:00Z',
    subtotal: '100.00',
    fee_total: '10.20',
    payment: null,
    tickets: [],
    ...overrides,
  }
}

function lookup(overrides = {}) {
  return {
    outcome: 'released',
    credential_code: 'PED-1',
    kind: 'ticket',
    ticket_id: 'x',
    registration_id: null,
    name: 'Ana Lima',
    label: 'Arquibancada',
    category_label: 'Inteira',
    reference: 'PED',
    buyer_name: 'Ana Lima',
    checked_in_at: null,
    checked_in_by_name: null,
    checked_in: false,
    ...overrides,
  }
}

test('box office KPIs count paid and live pending orders and fall back to the current summary until the new database fields arrive', () => {
  const types = [ticketType({ available: 5 }), ticketType({ id: 't2', active: false, available: 9 }), ticketType({ id: 't3', available: -1 })]
  assert.deepEqual(plain(view.ticketingKpis({ types, summary: summary() })), {
    sold: 7,
    available: 5,
    orders: 5,
    buyers: 5,
    people: 9,
    cancelled: 0,
    arenaRevenueCents: 15000,
    buyerPaidCents: 16530,
    platformFeeCents: 1530,
    pendingArenaCents: 0,
  })
  const full = view.ticketingKpis({
    types,
    summary: summary({ buyers: 3, tickets_cancelled: 2, buyer_paid_total: '170.10', pending_arena_amount: '40.00' }),
  })
  assert.equal(full.orders, 5)
  assert.equal(full.buyers, 3)
  assert.equal(full.cancelled, 2)
  assert.equal(full.buyerPaidCents, 17010)
  assert.equal(full.pendingArenaCents, 4000)
  assert.equal(view.peopleLabel(1), 'levando 1 pessoa')
  assert.equal(view.peopleLabel(3), 'levando 3 pessoas')
})

test('ticket type rows charge the fee only with online payment and fill the bar with reserved tickets', () => {
  const sold = ticketType({ paid: 6, reserved: 4, available: 0 })
  assert.deepEqual(plain(view.ticketTypeRow(sold, { online_payment: true, summary: summary() })), {
    arenaCents: 5000,
    buyerCents: 5510,
    feeCents: 510,
    taken: 10,
    free: 0,
    percent: 100,
    barClass: 'bg-arena-button',
    revenueCents: 30000,
  })
  const offline = view.ticketTypeRow(ticketType({ paid: 2, reserved: 1, available: 7 }), { online_payment: false, summary: summary() })
  assert.equal(offline.feeCents, 0)
  assert.equal(offline.buyerCents, 5000)
  assert.equal(offline.percent, 30)
  assert.equal(offline.barClass, 'bg-[#20B2AA]')
  assert.equal(view.ticketTypeRow(sold, { online_payment: true, summary: summary({ type_revenue: { t1: '275.00' } }) }).revenueCents, 27500)
  assert.equal(view.ticketTypeRow(ticketType({ quantity: 0, paid: 0, available: 0 }), { online_payment: true, summary: summary() }).percent, 0)
})

test('order chips hide the expired filter until an order expires or it is selected', () => {
  const counts = { all: 5, paid: 2, pending_payment: 1, cancelled: 1, expired: 0 }
  assert.deepEqual(plain(view.orderChips(counts, 'all').map(chip => chip.value)), ['all', 'paid', 'pending_payment', 'cancelled'])
  assert.deepEqual(plain(view.orderChips({ ...counts, expired: 1 }, 'all').map(chip => `${chip.label} ${chip.count}`)), [
    'Todos 5',
    'Pago 2',
    'Pendente 1',
    'Cancelado 1',
    'Expirado 1',
  ])
  assert.deepEqual(plain(view.orderChips(null, 'expired').map(chip => chip.count)), [null, null, null, null, null])
  assert.deepEqual(plain(view.orderChips({ all: 3 }, 'all').map(chip => chip.count)), [3, 0, 0, 0])
})

test('a pending order shows as expired once its hold has passed', () => {
  assert.equal(view.orderStatusAt(order(), NOW), 'pending_payment')
  assert.equal(view.orderStatusAt(order({ hold_expires_at: '2027-02-20T15:00:00Z' }), NOW), 'expired')
  assert.equal(view.orderStatusAt(order({ hold_expires_at: null }), NOW), 'pending_payment')
  assert.equal(view.orderStatusAt(order({ hold_expires_at: 'not a date' }), NOW), 'pending_payment')
  assert.equal(view.orderStatusAt(order({ status: 'paid', hold_expires_at: '2027-01-01T00:00:00Z' }), NOW), 'paid')
})

test('row actions follow the order status and vanish when the championship is cancelled', () => {
  const actions = (value, status = 'published') => plain(view.ticketOrderRowActions(order(value), status, NOW))
  assert.deepEqual(actions({}), ['confirm', 'cancel'])
  assert.deepEqual(actions({ hold_expires_at: '2027-02-20T14:59:00Z' }), ['confirm'])
  assert.deepEqual(actions({ status: 'paid', payment_status: 'paid' }), ['refund'])
  assert.deepEqual(actions({ status: 'cancelled' }), [])
  assert.deepEqual(actions({ status: 'expired' }), ['confirm'])
  assert.deepEqual(actions({}, 'cancelled'), [])
  assert.deepEqual(actions({ status: 'paid', payment_status: 'paid' }, 'finished'), ['refund'])
})

test('refunds go back to the cash desk without the fee, or online for the amount charged', () => {
  const paid = overrides => order({ status: 'paid', payment_status: 'paid', ...overrides })
  assert.equal(view.ticketRefundRoute(paid({ has_cash_entry: true })), 'cash')
  assert.equal(view.ticketRefundRoute(paid()), 'online')
  assert.equal(view.ticketRefundRoute(paid({ payment_status: 'refund_pending' })), 'none')
  assert.equal(view.ticketRefundRoute(order()), 'none')
  assert.equal(view.ticketRefundCents(paid({ has_cash_entry: true })), 10000)
  assert.equal(view.ticketRefundCents(paid({ payment: { amount_cents: 10950 } })), 10950)
  assert.equal(view.ticketRefundCents(paid()), 11020)
  assert.equal(view.ticketRefundCents(order()), 0)
  assert.deepEqual(plain(view.orderMoney(order())), { buyerCents: 11020, arenaCents: 10000, feeCents: 1020 })
})

test('order lines group tickets by type in purchase order and keep only named holders', () => {
  const tickets = [
    { position: 3, ticket_type_id: 'meia', type_name: 'Meia', holder_name: ' Bia ' },
    { position: 1, ticket_type_id: 'inteira', type_name: 'Inteira', holder_name: 'Ana' },
    { position: 2, ticket_type_id: 'inteira', type_name: 'Inteira', holder_name: '  ' },
  ]
  assert.deepEqual(plain(view.orderItemLines({ tickets })), [
    { key: 'inteira', quantity: 2, name: 'Inteira', holders: ['Ana'] },
    { key: 'meia', quantity: 1, name: 'Meia', holders: ['Bia'] },
  ])
})

test('counter sales open only while the championship is published or running and not blocked', () => {
  assert.equal(view.counterSaleOpen({ status: 'published' }), true)
  assert.equal(view.counterSaleOpen({ status: 'in_progress', blocked_at: null }), true)
  assert.equal(view.counterSaleOpen({ status: 'published', blocked_at: '2027-02-01T00:00:00Z' }), false)
  for (const status of ['draft', 'finished', 'cancelled']) assert.equal(view.counterSaleOpen({ status }), false)
})

test('counter sale lists active types without the platform fee and caps each line', () => {
  const types = [ticketType(), ticketType({ id: 'off', state: 'inactive' }), ticketType({ id: 'paused', active: false })]
  assert.deepEqual(plain(view.counterTypes(types).map(type => [type.id, type.fee])), [['t1', 0]])
  assert.equal(view.counterMax(ticketType({ available: 2 })), 2)
  assert.equal(view.counterMax(ticketType({ available: 50, per_buyer_limit: 4 })), 4)
  assert.equal(view.counterMax(ticketType({ available: 500, per_buyer_limit: 500 })), 100)
  assert.equal(view.counterMax(ticketType({ available: -3 })), 0)
  assert.equal(view.counterMax(ticketType({ active: false })), 0)
  assert.equal(view.counterUnavailableLabel(ticketType({ available: 0 })), 'Esgotado')
  assert.equal(view.counterUnavailableLabel(ticketType()), null)
})

test('counter buyer needs a name, the e-mail is optional, and payment is asked only when there is something to pay', () => {
  assert.deepEqual(plain(view.counterBuyerIssues({ name: '  ', email: '' })), { name: 'Informe o nome do comprador.' })
  assert.equal(view.counterBuyerIssues({ name: 'x'.repeat(121), email: '' }).name, 'O nome do comprador deve ter no máximo 120 caracteres.')
  assert.deepEqual(plain(view.counterBuyerIssues({ name: 'Ana', email: 'ana@' })), { email: 'E-mail inválido.' })
  assert.deepEqual(plain(view.counterBuyerIssues({ name: 'Ana', email: '  ' })), {})
  const named = [ticketType({ requires_holder_name: true })]
  assert.equal(Object.keys(view.counterIssues({ t1: { quantity: 2, holders: ['Ana', ''] } }, named, { name: 'Ana', email: '' })).length, 1)
  assert.equal(view.counterPaymentIssue(5000, ''), 'Escolha a forma de pagamento.')
  assert.equal(view.counterPaymentIssue(5000, 'pix'), null)
  assert.equal(view.counterPaymentIssue(0, ''), null)
})

test('counter payload trims names, lower-cases the e-mail and reuses the operation for the same sale', () => {
  const types = [ticketType({ requires_holder_name: true }), ticketType({ id: 't2' })]
  const lines = { t1: { quantity: 2, holders: [' Ana ', 'Bia'] }, t2: { quantity: 1, holders: [] } }
  const payload = view.counterPayload('c1', lines, types, { name: ' Caio ', email: ' CAIO@Mail.com ' }, 'pix', 15000)
  assert.deepEqual(plain(payload), {
    championshipId: 'c1',
    items: [
      { ticket_type_id: 't1', quantity: 2, holder_names: ['Ana', 'Bia'] },
      { ticket_type_id: 't2', quantity: 1 },
    ],
    buyerName: 'Caio',
    buyerEmail: 'caio@mail.com',
    paymentMethodId: 'pix',
  })
  const free = view.counterPayload('c1', { t2: { quantity: 1, holders: [] } }, types, { name: 'Caio', email: '' }, 'pix', 0)
  assert.equal(free.buyerEmail, null)
  assert.equal(free.paymentMethodId, null)
  let created = 0
  const createId = () => `op-${++created}`
  const first = cart.nextOperation(null, view.counterSignature(payload), createId)
  const retry = cart.nextOperation(first, view.counterSignature(view.counterPayload('c1', lines, types, { name: 'Caio', email: 'caio@mail.com' }, 'pix', 15000)), createId)
  assert.equal(retry.operationId, first.operationId)
  const changed = cart.nextOperation(first, view.counterSignature(free), createId)
  assert.notEqual(changed.operationId, first.operationId)
})

test('access list chips count from the unfiltered summary, and the total only when nobody searched', () => {
  const list = { summary: { valid: 10, checked_in: 4, payment_pending: 2, tickets: 8, registrants: 2 }, total: 13 }
  assert.deepEqual(plain(view.credentialChips(list, false).map(chip => `${chip.label} ${chip.count}`)), ['Todos 13', 'Aguardando 6', 'Entraram 4', 'Não liberados 2'])
  assert.equal(view.credentialChips({ ...list, total: 1 }, true)[0].count, 12)
  assert.deepEqual(plain(view.credentialChips(null, false).map(chip => chip.count)), [0, 0, 0, 0])
  const waiting = { state: 'valid', checked_in_at: null }
  const entered = { state: 'valid', checked_in_at: '2027-02-20T15:00:00Z' }
  assert.equal(view.credentialMatches(waiting, 'aguardando'), true)
  assert.equal(view.credentialMatches(entered, 'aguardando'), false)
  assert.equal(view.credentialMatches(entered, 'validadas'), true)
  assert.equal(view.credentialMatches({ state: 'registration_pending', checked_in_at: null }, 'bloqueadas'), true)
  assert.equal(view.credentialMatches({ state: 'cancelled', checked_in_at: entered.checked_in_at }, 'bloqueadas'), false)
  assert.equal(view.credentialMatches({ state: 'cancelled', checked_in_at: entered.checked_in_at }, 'todas'), true)
})

test('access list situation shows the entry time in São Paulo, then the block reason', () => {
  assert.match(view.credentialSituation({ state: 'valid', checked_in_at: '2027-02-20T15:05:00Z' }).text, /^Entrou 20\/02\/2027 às\s12:05$/)
  assert.equal(view.credentialSituation({ state: 'valid', checked_in_at: null }).text, 'Aguardando')
  assert.equal(view.credentialSituation({ state: 'payment_pending', checked_in_at: null }).text, 'Pagamento do pedido pendente')
  assert.equal(view.credentialSituation({ state: 'registration_pending', checked_in_at: null }).text, 'Inscrição aguardando confirmação')
  assert.equal(view.credentialSituation({ state: 'cancelled', checked_in_at: null }).className.includes('text-red-600'), true)
  assert.equal(view.credentialDescription({ label: 'Arquibancada', category_label: 'Meia' }), 'Arquibancada · Meia')
  assert.equal(view.credentialDescription({ label: 'Simples A', category_label: null }), 'Simples A')
  assert.deepEqual(plain(view.entryProgress({ valid: 0, checked_in: 0 })), { value: '0/0', detail: '0% do público esperado' })
  assert.deepEqual(plain(view.entryProgress({ valid: 3, checked_in: 1 })), { value: '1/3', detail: '33% do público esperado' })
})

test('reading a QR shows the prototype result and allows confirming only a valid ticket with the entry open', () => {
  const released = view.credentialResult(lookup(), true)
  assert.deepEqual(plain(released), { tone: 'success', title: 'Ingresso válido', text: 'Ana Lima · Arquibancada', canConfirm: true })
  assert.equal(view.credentialResult(lookup(), false).canConfirm, false)
  assert.equal(view.credentialResult(lookup({ kind: 'registrant', label: 'Simples A' }), true).text, 'Ana Lima · Atleta — Simples A')
  const used = view.credentialResult(lookup({ outcome: 'already_used', checked_in_at: '2027-02-20T15:05:00Z', checked_in_by_name: 'Portão 2' }), true)
  assert.equal(used.tone, 'danger')
  assert.equal(used.canConfirm, false)
  assert.match(used.text, /^Já utilizado em 20\/02\/2027 às\s12:05 \(Portão 2\)\. Ana Lima\.$/)
  const pending = view.credentialResult(lookup({ outcome: 'payment_pending' }), true)
  assert.deepEqual(plain(pending), { tone: 'warning', title: 'Entrada não liberada', text: 'Ana Lima: Pagamento do pedido pendente.', canConfirm: false })
  assert.equal(view.credentialResult(lookup({ outcome: 'registration_pending' }), true).text, 'Ana Lima: Inscrição aguardando confirmação.')
  assert.equal(view.credentialResult(lookup({ outcome: 'cancelled' }), true).text, 'Ana Lima: este ingresso não vale para entrada. O pedido PED foi cancelado.')
  assert.equal(view.credentialResult(lookup({ outcome: 'other_event', name: null }), true).text, 'Este QR é de outro evento.')
  assert.equal(view.credentialResult(lookup({ outcome: 'not_found', credential_code: 'XYZ' }), true).text, 'Nenhum ingresso com o código XYZ.')
  assert.equal(view.credentialResult(lookup({ outcome: 'not_found', credential_code: null }), true).text, 'Nenhum ingresso com o código.')
})

test('a check-in counts only when the database says it registered the entry', () => {
  assert.equal(view.checkInSucceeded({ checked_in: true }), true)
  assert.equal(view.checkInSucceeded({ checked_in: false }), false)
  assert.equal(view.checkInSucceeded(null), false)
  assert.equal(view.checkInSucceeded(undefined), false)
})

test('entry panel guards every action against double taps and trusts only checked_in for success', () => {
  const panel = source('src/modules/championships/components/EntryPanel.tsx')
  assert.match(panel, /if \(busyRef\.current\) return\n\s+busyRef\.current = key/)
  assert.match(panel, /if \(checkInSucceeded\(result\.data\)\) \{/)
  assert.doesNotMatch(panel, /outcome === 'released'/)
  assert.match(panel, /if \(request !== requestRef\.current\) return/)
  assert.match(panel, /now - last\.at < REPEAT_WINDOW_MS\) return/)
  assert.match(panel, /if \(detecting \|\| video\.readyState < 2\) return/)
  assert.match(panel, /if \(session !== sessionRef\.current\) \{\n\s+stopStream\(stream\)/)
  assert.match(panel, /\(\) => \(\) => \{\n\s+sessionRef\.current \+= 1\n\s+stopStream\(streamRef\.current\)/)
  assert.match(panel, /if \(!code \|\| !entryOpen\) return/)
  assert.doesNotMatch(panel, /from ['"](?:jsqr|html5-qrcode|@zxing)/)
})

test('box office dialogs ignore closing while a sale or save is in flight and reuse the sale operation', () => {
  const dialogs = source('src/modules/championships/components/TicketOrderDialogs.tsx')
  assert.match(dialogs, /if \(!next && inFlightRef\.current\) return/)
  assert.match(dialogs, /if \(inFlightRef\.current\) return/)
  assert.match(dialogs, /operation\.current = nextOperation\(operation\.current, counterSignature\(payload\), newOperationId\)/)
  assert.match(dialogs, /operationId: operation\.current\.operationId/)
  const types = source('src/modules/championships/components/TicketTypesDialog.tsx')
  assert.match(types, /if \(!next && saving\) return/)
  assert.match(types, /expectedRevision: championship\.revision/)
  const panel = source('src/modules/championships/components/TicketingPanel.tsx')
  assert.match(panel, /if \(request !== requestRef\.current\) return/)
  assert.match(panel, /onChanged=\{changed\}\s+refreshKey=\{version\}/)
})
