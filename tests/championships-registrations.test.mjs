import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const registrations = loadTypescriptModule('src/modules/championships/registrations.ts')

const NOW = Date.parse('2026-12-06T15:00:00Z')
const plain = value => JSON.parse(JSON.stringify(value))
const NO_FILTERS = { term: '', status: null, categoryId: null, payment: null }

let sequence = 0
function registration(overrides = {}) {
  sequence += 1
  return {
    id: `reg-${sequence}`,
    code: `INS-${String(sequence).padStart(3, '0')}`,
    category_id: 'cat-a',
    status: 'confirmed',
    payment_status: 'not_required',
    hold_expires_at: null,
    label: `Atleta ${sequence}`,
    created_at: `2026-12-0${(sequence % 5) + 1}T10:00:00Z`,
    members: [{ athlete_id: `ath-${sequence}`, name: `Atleta ${sequence}`, email: null }],
    ...overrides,
  }
}

test('search finds registrations by code, label, member name or e-mail ignoring accents', () => {
  const pair = registration({
    code: 'CAMP-1-0042',
    label: 'Dupla Sol',
    members: [
      { athlete_id: 'a', name: 'João Árvore', email: 'joao@example.com' },
      { athlete_id: 'b', name: 'Maria', email: null },
    ],
  })
  for (const term of ['0042', 'camp-1', 'sol', 'arvore', 'JOAO@EXAMPLE', '  maria ', '']) {
    assert.equal(registrations.matchesRegistrationSearch(pair, term), true, term)
  }
  assert.equal(registrations.matchesRegistrationSearch(pair, 'pedro'), false)
})

test('guests sit in their slot next to members and are found by name or e-mail', () => {
  const team = registration({
    id: 'reg-guests',
    code: 'CAMP-1-0050',
    label: 'Equipe Mar',
    members: [
      { athlete_id: 'a', name: 'Ana', email: 'ana@example.com', phone: '+5511', position: 1 },
      { athlete_id: 'c', name: 'Caio', email: null, phone: null, position: 3 },
    ],
    guests: [
      { name: 'Bruno Convidado', email: 'bruno@example.com', position: 2 },
      { name: 'Davi', email: null, position: 4 },
    ],
  })
  assert.deepEqual(
    plain(registrations.registrationPeople(team).map(person => [person.key, person.name, person.email, person.guest])),
    [
      ['athlete:a', 'Ana', 'ana@example.com', false],
      ['guest:bruno@example.com', 'Bruno Convidado', 'bruno@example.com', true],
      ['athlete:c', 'Caio', null, false],
      ['guest:reg-guests:4', 'Davi', null, true],
    ],
  )
  assert.deepEqual(plain(registrations.registrationPeopleNames(team)), ['Ana', 'Bruno Convidado (convidado)', 'Caio', 'Davi (convidado)'])
  for (const term of ['bruno', 'BRUNO@EXAMPLE', 'davi']) assert.equal(registrations.matchesRegistrationSearch(team, term), true, term)
  assert.equal(registrations.matchesRegistrationSearch(team, 'pedro'), false)
  assert.equal(registrations.registrationPeople({ id: 'r', members: [{ athlete_id: 'a', name: 'Ana', position: 1 }] }).length, 1)
})

test('status filter uses the effective status so a lapsed hold counts as Prazo vencido', () => {
  const live = registration({ status: 'pending_payment', payment_status: 'pending', hold_expires_at: '2026-12-07T00:00:00Z' })
  const lapsed = registration({ status: 'pending_payment', payment_status: 'pending', hold_expires_at: '2026-12-06T15:00:00Z' })
  const expired = registration({ status: 'expired', payment_status: 'pending' })
  const list = [registration(), live, lapsed, expired, registration({ status: 'cancelled' })]
  const ids = status => registrations.filterRegistrations(list, { ...NO_FILTERS, status }, NOW).map(row => row.id).sort()
  assert.deepEqual(ids('pending_payment'), [live.id])
  assert.deepEqual(ids('expired'), [lapsed.id, expired.id].sort())
  assert.deepEqual(plain(registrations.registrationStatusCounts(list, NOW)), { confirmed: 1, pending_payment: 1, expired: 2, cancelled: 1 })
})

test('filters combine category, payment and search and list newest first', () => {
  const older = registration({ category_id: 'cat-b', payment_status: 'paid', created_at: '2026-12-01T10:00:00Z', label: 'Ana' })
  const newer = registration({ category_id: 'cat-b', payment_status: 'paid', created_at: '2026-12-03T10:00:00Z', label: 'Ana Paula' })
  const otherCategory = registration({ category_id: 'cat-a', payment_status: 'paid', label: 'Ana' })
  const unpaid = registration({ category_id: 'cat-b', payment_status: 'pending', status: 'pending_payment', hold_expires_at: '2026-12-07T00:00:00Z', label: 'Ana' })
  const list = [older, otherCategory, unpaid, newer]
  const result = registrations.filterRegistrations(list, { term: 'ana', status: null, categoryId: 'cat-b', payment: 'paid' }, NOW)
  assert.deepEqual(result.map(row => row.id), [newer.id, older.id])
  assert.equal(registrations.filterRegistrations(list, NO_FILTERS, NOW).length, 4)
})

test('a pending fee shows Não pago once the registration is cancelled or expired, the hold lapsing at its exact instant', () => {
  const pending = overrides => registration({ status: 'pending_payment', payment_status: 'pending', ...overrides })
  assert.equal(registrations.paymentDisplayStatus(pending({ hold_expires_at: '2026-12-06T15:00:00.001Z' }), NOW), 'pending')
  assert.equal(registrations.paymentDisplayStatus(pending({ hold_expires_at: '2026-12-06T15:00:00.000Z' }), NOW), 'unpaid')
  assert.equal(registrations.paymentDisplayStatus(pending({ hold_expires_at: '2026-12-06T14:59:59.999Z' }), NOW), 'unpaid')
  assert.equal(registrations.paymentDisplayStatus(pending({ hold_expires_at: null }), NOW), 'pending')
  assert.equal(registrations.paymentDisplayStatus(pending({ status: 'expired' }), NOW), 'unpaid')
  assert.equal(registrations.paymentDisplayStatus(pending({ status: 'cancelled' }), NOW), 'unpaid')
  assert.equal(registrations.paymentDisplayStatus(registration({ status: 'cancelled', payment_status: 'refunded' }), NOW), 'refunded')
  assert.equal(registrations.paymentDisplayStatus(registration({ status: 'cancelled', payment_status: 'refund_pending' }), NOW), 'refund_pending')
  assert.equal(registrations.paymentDisplayStatus(registration({ payment_status: 'paid' }), NOW), 'paid')
  assert.equal(registrations.paymentDisplayStatus(registration(), NOW), 'not_required')
})

test('the payment filter splits pending fees into Aguardando pagamento, for active ones, and Não pago', () => {
  const live = registration({ status: 'pending_payment', payment_status: 'pending', hold_expires_at: '2026-12-07T00:00:00Z' })
  const lapsed = registration({ status: 'pending_payment', payment_status: 'pending', hold_expires_at: '2026-12-06T15:00:00Z' })
  const expired = registration({ status: 'expired', payment_status: 'pending' })
  const cancelled = registration({ status: 'cancelled', payment_status: 'pending' })
  const list = [registration({ payment_status: 'paid' }), live, lapsed, expired, cancelled]
  const ids = payment => registrations.filterRegistrations(list, { ...NO_FILTERS, payment }, NOW).map(row => row.id).sort()
  assert.deepEqual(ids('pending'), [live.id])
  assert.deepEqual(ids('unpaid'), [lapsed.id, expired.id, cancelled.id].sort())
  assert.deepEqual([...registrations.REGISTRATION_PAYMENT_FILTERS], ['paid', 'pending', 'unpaid', 'refund_pending', 'refunded', 'not_required'])
})

test('the category sport locks with any registration that was not cancelled, even an expired one', () => {
  const locked = list => registrations.categorySportLocked(list, 'cat-a')
  assert.equal(locked([]), false)
  assert.equal(locked([registration({ status: 'cancelled' })]), false)
  assert.equal(locked([registration({ category_id: 'cat-b', status: 'confirmed' })]), false)
  assert.equal(locked([registration({ status: 'cancelled' }), registration({ status: 'expired', payment_status: 'pending' })]), true)
  assert.equal(locked([registration({ status: 'pending_payment', payment_status: 'pending', hold_expires_at: '2026-12-06T15:00:00Z' })]), true)
  assert.equal(locked([registration({ status: 'confirmed' })]), true)
})

test('pagination keeps the page inside the available range', () => {
  const items = Array.from({ length: 53 }, (_, index) => index + 1)
  assert.equal(registrations.pageCount(0, 25), 1)
  assert.equal(registrations.pageCount(53, 25), 3)
  assert.equal(registrations.pageCount(50, 25), 2)
  assert.equal(registrations.clampPage(5, 53, 25), 3)
  assert.equal(registrations.clampPage(0, 53, 25), 1)
  assert.equal(registrations.clampPage(2, 0, 25), 1)
  assert.deepEqual(plain(registrations.pageItems(items, 3, 25)), [51, 52, 53])
  assert.deepEqual(plain(registrations.pageItems(items, 9, 25)), [51, 52, 53])
  assert.deepEqual(plain(registrations.pageItems(items, 1, 10)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.deepEqual(plain(registrations.REGISTRATION_PAGE_SIZES), [10, 25, 50])
})

test('row actions offer cash confirmation for pending payments and cancellation for active entries until the draw', () => {
  const actions = (status, payment_status, locked = false) =>
    plain(registrations.registrationRowActions({ status, payment_status, team_name: null }, 'published', locked))
  assert.deepEqual(actions('pending_payment', 'pending'), { confirmCash: true, cancel: true, rename: false })
  assert.deepEqual(actions('expired', 'pending'), { confirmCash: true, cancel: false, rename: false })
  assert.deepEqual(actions('confirmed', 'paid'), { confirmCash: false, cancel: true, rename: false })
  assert.deepEqual(actions('confirmed', 'not_required'), { confirmCash: false, cancel: true, rename: false })
  assert.deepEqual(actions('cancelled', 'refunded'), { confirmCash: false, cancel: false, rename: false })
  assert.deepEqual(actions('pending_payment', 'pending', true), { confirmCash: false, cancel: false, rename: false })
})

test('team name correction stays available after the draw while the championship is published or in progress, and never for cancelled registrations', () => {
  const rename = (status, locked = false, team_name = 'Os Imbatíveis', championshipStatus = 'published') =>
    registrations.registrationRowActions({ status, payment_status: 'paid', team_name }, championshipStatus, locked).rename
  assert.equal(rename('confirmed'), true)
  assert.equal(rename('confirmed', true), true)
  assert.equal(rename('pending_payment'), true)
  assert.equal(rename('expired'), true)
  assert.equal(rename('cancelled'), false)
  assert.equal(rename('cancelled', true), false)
  assert.equal(rename('confirmed', false, null), false)
  assert.equal(rename('confirmed', false, ''), false)
  assert.equal(rename('confirmed', true, 'Os Imbatíveis', 'in_progress'), true)
  assert.equal(rename('confirmed', true, 'Os Imbatíveis', 'finished'), false)
  assert.equal(rename('confirmed', false, 'Os Imbatíveis', 'cancelled'), false)
  assert.equal(rename('pending_payment', false, 'Os Imbatíveis', 'draft'), false)
})

test('row actions disappear when the championship is not published or in progress', () => {
  const actions = championshipStatus =>
    plain(registrations.registrationRowActions({ status: 'pending_payment', payment_status: 'pending', team_name: 'Os Imbatíveis' }, championshipStatus, false))
  const none = { confirmCash: false, cancel: false, rename: false }
  assert.deepEqual(actions('published'), { confirmCash: true, cancel: true, rename: true })
  assert.deepEqual(actions('in_progress'), { confirmCash: true, cancel: true, rename: true })
  assert.deepEqual(actions('draft'), none)
  assert.deepEqual(actions('finished'), none)
  assert.deepEqual(actions('cancelled'), none)
  assert.equal(registrations.registrationsOperable('published'), true)
  assert.equal(registrations.registrationsOperable('in_progress'), true)
  assert.equal(registrations.registrationsOperable('finished'), false)
})
