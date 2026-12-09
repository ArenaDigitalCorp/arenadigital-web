import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const list = loadTypescriptModule('src/modules/championships/list-view.ts')

const plain = value => JSON.parse(JSON.stringify(value))
const NOW = Date.parse('2026-12-06T15:00:00Z')

function item(overrides = {}) {
  return {
    id: overrides.id ?? 'c1',
    code: 'CMP-0001',
    name: 'Copa de Verão',
    status: 'published',
    banner_url: null,
    blocked_at: null,
    blocked_reason: null,
    archived_at: null,
    registrations_closed_at: null,
    starts_at: '2027-01-20T12:00:00+00:00',
    ends_at: '2027-01-21T21:00:00+00:00',
    location_kind: 'arena',
    participation_mode: 'paid',
    published_at: '2026-11-01T12:00:00+00:00',
    revision: 1,
    created_at: '2026-11-01T12:00:00+00:00',
    updated_at: '2026-11-01T12:00:00+00:00',
    registration_opens_at: '2026-12-01T12:00:00+00:00',
    registration_closes_at: '2027-01-10T12:00:00+00:00',
    registration_state: 'open',
    sports: ['Beach Tennis'],
    categories_count: 2,
    capacity: 32,
    occupied: 6,
    confirmed: 4,
    pending: 2,
    cancelled: 0,
    registrations_total: 6,
    pending_matches: 0,
    collected_amount: 320,
    ...overrides,
  }
}

function params(search) {
  return new URLSearchParams(search)
}

test('list query falls back to safe defaults for unknown or malformed URL params', () => {
  const query = list.parseListQuery(params('status=hacked&periodo=sempre&insc=x&pp=999&pag=-3&ord=senha:asc&de=31/12/2026&ate=2027-01-31'))
  assert.equal(query.status, 'todos')
  assert.equal(query.period, 'todos')
  assert.equal(query.registration, 'todos')
  assert.equal(query.perPage, 10)
  assert.equal(query.page, 1)
  assert.equal(query.sort, 'data')
  assert.equal(query.direction, 'desc')
  assert.equal(query.from, '')
  assert.equal(query.to, '2027-01-31')
  assert.equal(list.hasActiveFilters(query), false)

  const chosen = list.parseListQuery(params('q=copa&status=open&mod=Padel&insc=sold_out&pp=25&pag=3&ord=inscritos:asc'))
  assert.equal(chosen.status, 'open')
  assert.equal(chosen.sport, 'Padel')
  assert.equal(chosen.registration, 'sold_out')
  assert.equal(chosen.perPage, 25)
  assert.equal(chosen.page, 3)
  assert.equal(chosen.sort, 'inscritos')
  assert.equal(chosen.direction, 'asc')
  assert.equal(list.hasActiveFilters(chosen), true)
})

test('changing a filter drops defaults and resets the page unless asked to keep it', () => {
  assert.equal(list.nextListSearch('q=copa&pag=3&status=open', { status: 'todos' }), 'q=copa')
  assert.equal(list.nextListSearch('q=copa&pag=3', { ord: 'nome:asc' }, true), 'q=copa&pag=3&ord=nome%3Aasc')
  assert.equal(list.nextListSearch('periodo=personalizado&de=2027-01-01', { periodo: 'todos', de: null, ate: null }), '')
  assert.equal(list.nextListSearch('', { q: '' }), '')
})

test('search matches code or name ignoring accents and case', () => {
  const items = [item({ id: 'a', code: 'CMP-0007', name: 'Copa São João' }), item({ id: 'b', code: 'CMP-0010', name: 'Open de Padel' })]
  const ids = search => list.filterChampionships(items, list.parseListQuery(params(`q=${encodeURIComponent(search)}`)), NOW).map(entry => entry.id)
  assert.deepEqual(plain(ids('sao joao')), ['a'])
  assert.deepEqual(plain(ids('cmp-0010')), ['b'])
  assert.deepEqual(plain(ids('  ')), ['a', 'b'])
})

test('status filter uses the derived situation, so started championships count as in progress', () => {
  const items = [
    item({ id: 'open' }),
    item({ id: 'started', starts_at: '2026-12-06T12:00:00+00:00', ends_at: '2026-12-07T21:00:00+00:00' }),
    item({ id: 'soldout', registration_state: 'sold_out' }),
    item({ id: 'draft', status: 'draft' }),
    item({ id: 'cancelled', status: 'cancelled' }),
  ]
  const ids = status => list.filterChampionships(items, list.parseListQuery(params(`status=${status}`)), NOW).map(entry => entry.id)
  assert.deepEqual(plain(ids('open')), ['open'])
  assert.deepEqual(plain(ids('in_progress')), ['started'])
  assert.deepEqual(plain(ids('sold_out')), ['soldout'])
  assert.deepEqual(plain(ids('draft')), ['draft'])
  assert.deepEqual(plain(list.listKpis(items, NOW)), { active: 4, open: 1, inProgress: 1, drafts: 1 })
})

test('archived championships leave the default list and the KPIs but stay reachable by their own filter', () => {
  const items = [
    item({ id: 'finished', status: 'finished' }),
    item({ id: 'archived-finished', status: 'finished', archived_at: '2026-12-05T12:00:00+00:00' }),
    item({ id: 'archived-cancelled', status: 'cancelled', archived_at: '2026-12-05T12:00:00+00:00' }),
    item({ id: 'open' }),
  ]
  const ids = search => list.filterChampionships(items, list.parseListQuery(params(search)), NOW).map(entry => entry.id)
  assert.deepEqual(plain(ids('')), ['finished', 'open'])
  assert.deepEqual(plain(ids('status=archived')), ['archived-finished', 'archived-cancelled'])
  assert.deepEqual(plain(ids('status=finished')), ['finished'])
  assert.deepEqual(plain(ids('status=cancelled')), [])
  assert.equal(list.parseListQuery(params('status=archived')).status, 'archived')
  assert.deepEqual(plain(list.listKpis(items, NOW)), { active: 1, open: 1, inProgress: 0, drafts: 0 })
})

test('registration filter treats championships without categories as without registration', () => {
  assert.equal(list.registrationSituation({ categories_count: 0, registration_state: 'closed' }), 'none')
  assert.equal(list.registrationSituation({ categories_count: 1, registration_state: 'archived' }), 'closed')
  assert.equal(list.registrationSituation({ categories_count: 1, registration_state: 'soon' }), 'soon')
})

test('period filters compare São Paulo calendar days, not UTC instants', () => {
  const lateNight = Date.parse('2026-12-07T02:30:00Z')
  const endsOnDec6Local = item({ starts_at: '2026-12-05T12:00:00+00:00', ends_at: '2026-12-06T23:30:00+00:00' })
  const period = (value, extra = '') => list.parseListQuery(params(`periodo=${value}${extra}`))
  assert.equal(list.matchesPeriod(endsOnDec6Local, period('futuros'), lateNight), true)
  assert.equal(list.matchesPeriod(endsOnDec6Local, period('passados'), lateNight), false)
  assert.equal(list.matchesPeriod(endsOnDec6Local, period('passados'), Date.parse('2026-12-07T03:30:00Z')), true)

  const inFortyDays = item({ starts_at: '2027-01-15T12:00:00+00:00', ends_at: '2027-01-15T20:00:00+00:00' })
  assert.equal(list.matchesPeriod(inFortyDays, period('proximos_30'), NOW), false)
  assert.equal(list.matchesPeriod(item({ starts_at: '2027-01-05T12:00:00+00:00', ends_at: null }), period('proximos_30'), NOW), true)
  assert.equal(list.matchesPeriod(item({ starts_at: '2026-11-28T12:00:00+00:00', ends_at: '2026-12-02T12:00:00+00:00' }), period('este_mes'), NOW), true)
  assert.equal(list.matchesPeriod(item({ starts_at: null, ends_at: null }), period('futuros'), NOW), false)
  assert.equal(list.matchesPeriod(item({ starts_at: null, ends_at: null }), period('todos'), NOW), true)

  assert.equal(list.matchesPeriod(inFortyDays, period('personalizado', '&de=2027-01-15&ate=2027-01-15'), NOW), true)
  assert.equal(list.matchesPeriod(inFortyDays, period('personalizado', '&de=2027-01-16'), NOW), false)
  assert.equal(list.matchesPeriod(inFortyDays, period('personalizado', '&ate=2027-01-14'), NOW), false)
  assert.equal(list.addDays('2026-12-25', 30), '2027-01-24')
})

test('sorting keeps missing dates last in both directions and orders numbers numerically', () => {
  const items = [
    item({ id: 'later', name: 'B', starts_at: '2027-03-01T12:00:00+00:00', confirmed: 10, pending: 0 }),
    item({ id: 'undated', name: 'A', starts_at: null, confirmed: 2, pending: 0 }),
    item({ id: 'sooner', name: 'C', starts_at: '2027-01-01T12:00:00+00:00', confirmed: 1, pending: 1 }),
  ]
  const ids = (key, direction) => plain(list.sortChampionships(items, key, direction, NOW).map(entry => entry.id))
  assert.deepEqual(ids('data', 'desc'), ['later', 'sooner', 'undated'])
  assert.deepEqual(ids('data', 'asc'), ['sooner', 'later', 'undated'])
  assert.deepEqual(ids('inscritos', 'asc'), ['undated', 'sooner', 'later'])
  assert.deepEqual(ids('nome', 'asc'), ['undated', 'later', 'sooner'])
  const codes = [item({ id: 'x', code: 'CMP-0010' }), item({ id: 'y', code: 'CMP-0009' })]
  assert.deepEqual(plain(list.sortChampionships(codes, 'codigo', 'asc', NOW).map(entry => entry.id)), ['y', 'x'])
})

test('pagination clamps out-of-range pages and collapses long page lists', () => {
  const rows = Array.from({ length: 23 }, (_, index) => index + 1)
  const last = list.paginate(rows, 9, 10)
  assert.equal(last.page, 3)
  assert.deepEqual(plain(last.rows), [21, 22, 23])
  assert.equal(last.first, 21)
  assert.equal(last.last, 23)
  const empty = list.paginate([], 1, 10)
  assert.equal(empty.first, 0)
  assert.equal(empty.last, 0)
  assert.equal(empty.pageCount, 1)
  assert.deepEqual(plain(list.pageList(1, 1)), [1])
  assert.deepEqual(plain(list.pageList(5, 10)), [1, 'ellipsis', 4, 5, 6, 'ellipsis', 10])
  assert.deepEqual(plain(list.pageList(2, 4)), [1, 2, 3, 4])
})

test('short list dates use São Paulo days and collapse single-day periods', () => {
  assert.equal(list.formatListPeriod('2027-01-20T12:00:00+00:00', '2027-01-21T21:00:00+00:00'), '20 jan – 21 jan')
  assert.equal(list.formatListPeriod('2026-12-06T12:00:00Z', '2026-12-07T02:30:00Z'), '6 dez')
  assert.equal(list.formatListPeriod('2026-12-06T12:00:00Z', null), '6 dez')
  assert.equal(list.formatListPeriod(null, '2026-12-06T12:00:00Z'), '—')
  assert.equal(list.formatListPeriod('2026-12-31T23:30:00-03:00', '2027-01-01T02:59:00Z'), '31 dez')
  assert.equal(list.formatListPeriod('2026-12-31T23:30:00-03:00', '2027-01-01T03:30:00Z'), '31 dez – 1 jan')
  assert.equal(list.formatListDay('invalid'), '—')
})

test('paid championships show the registration charge and ticketing adds the ticket charge', () => {
  assert.deepEqual(plain(list.listCharges({ participation_mode: 'free' })), { registration: false, tickets: false })
  assert.deepEqual(plain(list.listCharges({ participation_mode: 'paid' })), { registration: true, tickets: false })
  assert.deepEqual(plain(list.listCharges({ participation_mode: 'paid', ticketing_enabled: false })), { registration: true, tickets: false })
  assert.deepEqual(plain(list.listCharges({ participation_mode: 'paid', ticketing_enabled: true })), { registration: true, tickets: true })
})
