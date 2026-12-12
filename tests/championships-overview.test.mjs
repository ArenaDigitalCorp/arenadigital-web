import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const overview = loadTypescriptModule('src/modules/championships/overview.ts')
const tabs = loadTypescriptModule('src/modules/championships/tabs.ts')

const plain = value => JSON.parse(JSON.stringify(value))

function category(overrides = {}) {
  return {
    id: 'cat-a',
    name: 'Simples A',
    archived_at: null,
    capacity: 8,
    occupied: 0,
    registration_state: 'open',
    matches_total: 0,
    matches_completed: 0,
    matches_scheduled: 0,
    ...overrides,
  }
}

function registration(overrides = {}) {
  return {
    id: `reg-${Math.random()}`,
    category_id: 'cat-a',
    status: 'confirmed',
    payment_status: 'not_required',
    fee: 0,
    members: [{ athlete_id: 'ath-1' }],
    ...overrides,
  }
}

function championship(overrides = {}) {
  return {
    status: 'published',
    starts_at: '2027-01-10T12:00:00Z',
    collected_amount: 0,
    categories: [category()],
    registrations: [],
    ...overrides,
  }
}

function match(overrides = {}) {
  return {
    id: `m-${Math.random()}`,
    category_id: 'cat-a',
    category_name: 'Simples A',
    number: 1,
    stage: 'knockout',
    round: 1,
    position: 1,
    group_name: null,
    status: 'ready',
    third_place: false,
    entry_a: { id: 'e1', label: 'Ana' },
    entry_b: { id: 'e2', label: 'Bia' },
    athlete_ids: [],
    court_id: null,
    scheduled_at: null,
    ...overrides,
  }
}

test('days to start count São Paulo calendar days, not 24 hour blocks', () => {
  const start = '2027-01-10T12:00:00Z'
  assert.equal(overview.daysUntil(start, Date.parse('2027-01-10T02:59:00Z')), 1)
  assert.equal(overview.daysUntil(start, Date.parse('2027-01-10T03:00:00Z')), 0)
  assert.equal(overview.daysUntil(start, Date.parse('2027-01-11T02:59:00Z')), 0)
  assert.equal(overview.daysUntil(start, Date.parse('2027-01-12T15:00:00Z')), -2)
  assert.equal(overview.daysUntil('2027-01-10T02:30:00Z', Date.parse('2027-01-09T12:00:00Z')), 0)
})

test('metrics count registrations only in live categories', () => {
  const metrics = overview.overviewMetrics(
    championship({
      collected_amount: '150.00',
      categories: [category({ occupied: 3 }), category({ id: 'cat-old', archived_at: '2026-12-01T00:00:00Z', capacity: null, occupied: 9 })],
      registrations: [
        registration({ payment_status: 'paid', fee: '50.00', members: [{ athlete_id: 'ath-1' }, { athlete_id: 'ath-2' }] }),
        registration({ status: 'pending_payment', payment_status: 'pending', fee: '50.00', members: [{ athlete_id: 'ath-2' }, { athlete_id: 'ath-3' }] }),
        registration({ status: 'expired', payment_status: 'pending', fee: '50.00', members: [{ athlete_id: 'ath-9' }] }),
        registration({ status: 'cancelled', payment_status: 'refunded', fee: '50.00' }),
        registration({ category_id: 'cat-old', status: 'confirmed', members: [{ athlete_id: 'ath-7' }] }),
      ],
    }),
    Date.parse('2027-01-03T15:00:00Z'),
  )
  assert.deepEqual(plain(metrics), {
    daysToStart: 7,
    confirmed: 1,
    pending: 1,
    cancelled: 1,
    refunded: 50,
    capacity: 8,
    occupied: 3,
    available: 5,
    occupancy: 38,
    revenue: 150,
    pendingRevenue: 50,
    categories: 1,
    athletes: 3,
    matchesTotal: 0,
    matchesCompleted: 0,
    matchesScheduled: 0,
    matchesPending: 0,
  })
})

test('pending revenue leaves out a hold that lapsed, from its exact instant', () => {
  const now = Date.parse('2027-01-03T15:00:00Z')
  const metrics = overview.overviewMetrics(
    championship({
      categories: [category()],
      registrations: [
        registration({ status: 'pending_payment', payment_status: 'pending', fee: '50.00', hold_expires_at: '2027-01-03T15:00:00.001Z' }),
        registration({ status: 'pending_payment', payment_status: 'pending', fee: '40.00', hold_expires_at: '2027-01-03T15:00:00.000Z' }),
        registration({ status: 'expired', payment_status: 'pending', fee: '30.00' }),
      ],
    }),
    now,
  )
  assert.equal(metrics.pendingRevenue, 50)
})

test('an unlimited category hides the capacity totals', () => {
  const metrics = overview.overviewMetrics(championship({ categories: [category(), category({ id: 'cat-b', capacity: null })] }))
  assert.equal(metrics.capacity, null)
  assert.equal(metrics.available, null)
  assert.equal(metrics.occupancy, null)
  assert.equal(overview.overviewMetrics(championship({ categories: [] })).capacity, null)
})

test('occupancy never passes 100% and available never goes negative', () => {
  const metrics = overview.overviewMetrics(championship({ categories: [category({ capacity: 4, occupied: 6 })] }))
  assert.equal(metrics.available, 0)
  assert.equal(metrics.occupancy, 100)
  assert.equal(overview.categoryFill({ capacity: 4, occupied: 6 }), 100)
  assert.equal(overview.categoryFill({ capacity: null, occupied: 6 }), null)
})

test('match totals add up the live categories', () => {
  const metrics = overview.overviewMetrics(
    championship({
      categories: [
        category({ matches_total: 7, matches_completed: 3, matches_scheduled: 5 }),
        category({ id: 'cat-b', matches_total: 3, matches_completed: 3, matches_scheduled: 3 }),
        category({ id: 'cat-old', archived_at: '2026-12-01T00:00:00Z', matches_total: 9 }),
      ],
    }),
  )
  assert.equal(metrics.matchesTotal, 10)
  assert.equal(metrics.matchesCompleted, 6)
  assert.equal(metrics.matchesScheduled, 8)
  assert.equal(metrics.matchesPending, 4)
})

test('championship registration state favours open, then soon, then sold out', () => {
  const state = states => overview.championshipRegistrationState({ categories: states.map((value, index) => category({ id: `c${index}`, registration_state: value })) })
  assert.equal(state(['closed', 'open', 'sold_out']), 'open')
  assert.equal(state(['closed', 'soon', 'sold_out']), 'soon')
  assert.equal(state(['closed', 'sold_out']), 'sold_out')
  assert.equal(state(['closed']), 'closed')
  assert.equal(state([]), 'closed')
  assert.equal(overview.championshipRegistrationState({ categories: [category({ registration_state: 'open', archived_at: '2026-12-01T00:00:00Z' })] }), 'closed')
})

test('upcoming matches skip byes, decided games and open slots, scheduled first', () => {
  const list = [
    match({ id: 'bye', status: 'bye', entry_b: null }),
    match({ id: 'done', status: 'completed' }),
    match({ id: 'wo', status: 'walkover' }),
    match({ id: 'waiting', status: 'waiting', entry_b: null }),
    match({ id: 'late', number: 2, scheduled_at: '2027-01-10T15:00:00Z' }),
    match({ id: 'early', number: 3, scheduled_at: '2027-01-10T12:00:00Z' }),
    match({ id: 'unscheduled', number: 4 }),
  ]
  assert.deepEqual(plain(overview.upcomingMatches(list).map(item => item.id)), ['early', 'late', 'unscheduled'])
  const many = Array.from({ length: 8 }, (_, index) => match({ id: `m${index}`, number: index + 1 }))
  assert.equal(overview.upcomingMatches(many).length, 5)
})

test('next steps send a draft to the wizard review to publish', () => {
  assert.deepEqual(plain(overview.nextSteps({ status: 'draft' }).map(step => step.target)), [
    'review',
    'inscricoes',
    'chaves',
    'programacao',
    'resultados',
    'configuracoes',
  ])
  assert.equal(overview.nextSteps({ status: 'published' })[0].target, 'configuracoes')
})

test('tabs follow the prototype gates and counts', () => {
  const labels = value => plain(tabs.championshipTabs(value).map(tab => tab.label))
  const registrations = [
    registration(),
    registration({ status: 'pending_payment' }),
    registration({ status: 'expired' }),
    registration({ status: 'cancelled' }),
    registration({ category_id: 'cat-old' }),
  ]
  const categories = [category(), category({ id: 'cat-old', archived_at: '2026-12-01T00:00:00Z', matches_total: 3 })]
  assert.deepEqual(labels(championship({ status: 'draft', categories, registrations })), [
    'Visão geral',
    'Categorias (1)',
    'Inscrições (2)',
    'Participantes',
    'Programação',
    'Regulamento',
    'Relatórios',
    'Configurações',
  ])
  const drawn = championship({ categories: [category({ matches_total: 3 })], registrations })
  assert.deepEqual(labels(drawn), [
    'Visão geral',
    'Categorias (1)',
    'Inscrições (2)',
    'Participantes',
    'Chaves',
    'Resultados',
    'Programação',
    'Resultado Geral',
    'Regulamento',
    'Relatórios',
    'Configurações',
  ])
  assert.equal(tabs.visibleTab('chaves', championship({ status: 'draft' })), 'visao-geral')
  assert.equal(tabs.visibleTab('resultados', championship()), 'visao-geral')
  assert.equal(tabs.visibleTab('resultados', drawn), 'resultados')
  assert.equal(tabs.visibleTab('programacao', championship({ status: 'draft' })), 'programacao')
})

test('ticketing tabs appear only when the championship sells tickets, and the entry only after publishing', () => {
  const values = value => plain(tabs.championshipTabs(value).map(tab => tab.value))
  const ticketing = (overrides = {}) => ({ enabled: true, tickets_for_registrants: false, types: [{ id: 't1' }], ...overrides })
  assert.equal(values(championship()).includes('bilheteria'), false)
  assert.equal(values(championship({ ticketing: ticketing({ enabled: false }) })).includes('bilheteria'), false)
  const draft = values(championship({ status: 'draft', ticketing: ticketing() }))
  assert.equal(draft.includes('bilheteria'), true)
  assert.equal(draft.includes('entrada'), false)
  const published = values(championship({ ticketing: ticketing() }))
  assert.deepEqual(published.slice(published.indexOf('regulamento'), published.indexOf('relatorios') + 1), ['regulamento', 'bilheteria', 'entrada', 'relatorios'])
  assert.equal(values(championship({ ticketing: ticketing({ types: [] }) })).includes('entrada'), false)
  assert.equal(values(championship({ ticketing: ticketing({ types: [], tickets_for_registrants: true }) })).includes('entrada'), true)
  assert.equal(values(championship({ status: 'finished', ticketing: ticketing() })).includes('entrada'), true)
  assert.equal(values(championship({ ticketing_enabled: true, tickets_for_registrants: true })).includes('entrada'), true)
  assert.equal(tabs.visibleTab('entrada', championship({ status: 'draft', ticketing: ticketing() })), 'visao-geral')
  assert.equal(tabs.visibleTab('bilheteria', championship()), 'visao-geral')
  assert.equal(tabs.ticketingEnabled({ ticketing: { enabled: false }, ticketing_enabled: true }), false)
})

test('next steps point to the box office only when tickets are sold', () => {
  const targets = value => plain(overview.nextSteps(value).map(step => step.target))
  assert.equal(targets({ status: 'published' }).includes('bilheteria'), false)
  assert.deepEqual(targets({ status: 'published', ticketing: { enabled: true } }).slice(-2), ['bilheteria', 'configuracoes'])
  assert.equal(targets({ status: 'published', ticketing_enabled: true }).includes('bilheteria'), true)
})

test('the tab strip scrolls only as far as needed to show the active tab and its underline', () => {
  const strip = { scrollLeft: 0, width: 390 }
  assert.equal(tabs.tabStripScrollLeft(strip, { left: 120, width: 90 }), 0)
  assert.equal(tabs.tabStripScrollLeft(strip, { left: 900, width: 110 }), 900 + 110 + tabs.TAB_STRIP_GUTTER - 390)
  assert.equal(tabs.tabStripScrollLeft({ scrollLeft: 600, width: 390 }, { left: 300, width: 80 }), 300 - tabs.TAB_STRIP_GUTTER)
  assert.equal(tabs.tabStripScrollLeft({ scrollLeft: 600, width: 390 }, { left: 0, width: 80 }), 0)
  assert.equal(tabs.tabStripScrollLeft({ scrollLeft: 600, width: 390 }, { left: 700, width: 100 }), 600)
  assert.equal(tabs.tabStripScrollLeft({ scrollLeft: 0, width: 100 }, { left: 500, width: 300 }), 500 - tabs.TAB_STRIP_GUTTER)
})
