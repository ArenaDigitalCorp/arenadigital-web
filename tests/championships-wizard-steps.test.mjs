import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const steps = loadTypescriptModule('src/modules/championships/wizard-steps.ts')

const plain = value => JSON.parse(JSON.stringify(value))

function draft(overrides = {}) {
  return {
    name: 'Copa de Verão',
    description: 'Campeonato aberto de beach tennis.',
    bannerUrl: '',
    organizerDisplayName: 'Arena Teste',
    contactPhone: '',
    contactEmail: '',
    targetAudience: '',
    ageRangeLabel: '',
    startsAt: '2027-01-10T09:00',
    endsAt: '2027-01-11T18:00',
    locationKind: 'arena',
    locationDetails: '',
    participationMode: 'free',
    maxEntriesPerAthlete: '',
    cancellationPolicy: '',
    regulation: '',
    ...overrides,
  }
}

function championship(categories = [{ archived_at: null, fee: '0.00' }]) {
  return { categories }
}

test('steps follow the prototype titles in order', () => {
  assert.deepEqual(
    plain(steps.WIZARD_STEPS.map(step => step.title)),
    ['Informações básicas', 'Modalidades e categorias', 'Data, horário e local', 'Inscrição paga e bilheteria', 'Regulamento', 'Revisão e publicação'],
  )
})

test('basic step needs a 3 character name, a 10 character description and an organizer', () => {
  assert.deepEqual(plain(steps.stepIssues('basic', draft(), null)), [])
  assert.deepEqual(plain(steps.stepIssues('basic', draft({ name: ' Co ', description: 'Curta', organizerDisplayName: '  ' }), null)), [
    'Informe um nome com pelo menos 3 caracteres.',
    'Descreva em pelo menos 10 caracteres. É o que o público lê primeiro.',
    'Informe o organizador.',
  ])
})

test('categories step ignores archived categories', () => {
  assert.equal(steps.stepIssues('categories', draft(), null).length, 1)
  assert.equal(steps.stepIssues('categories', draft(), championship([{ archived_at: '2026-12-01T00:00:00Z', fee: '0.00' }])).length, 1)
  assert.deepEqual(plain(steps.stepIssues('categories', draft(), championship())), [])
})

test('schedule step needs a start, an end after it and an address for other places', () => {
  assert.deepEqual(plain(steps.stepIssues('schedule', draft(), null)), [])
  assert.deepEqual(plain(steps.stepIssues('schedule', draft({ startsAt: '', endsAt: '' }), null)), ['Informe a data e o horário de início.'])
  assert.deepEqual(plain(steps.stepIssues('schedule', draft({ startsAt: '2027-01-10T', endsAt: '' }), null)), ['Informe o horário de início.'])
  assert.deepEqual(plain(steps.stepIssues('schedule', draft({ startsAt: 'T09:00', endsAt: '' }), null)), ['Informe a data de início.'])
  assert.deepEqual(plain(steps.stepIssues('schedule', draft({ startsAt: '2027-01-10T09:00', endsAt: 'T18:00' }), null)), ['Informe a data de término.'])
  assert.deepEqual(plain(steps.stepIssues('schedule', draft({ startsAt: '2027-01-10T09:00', endsAt: '2027-01-10T08:00' }), null)), ['A data de término deve ser posterior ao início.'])
  assert.deepEqual(plain(steps.stepIssues('schedule', draft({ startsAt: '2027-01-10T09:00', endsAt: '2027-01-10T18:00' }), null)), [])
  assert.deepEqual(plain(steps.stepIssues('schedule', draft({ endsAt: '2027-01-09T09:00' }), null)), ['A data de término deve ser posterior ao início.'])
  assert.deepEqual(plain(steps.stepIssues('schedule', draft({ locationKind: 'other', locationDetails: ' ' }), null)), ['Informe o endereço do local.'])
})

test('paid participation needs an active category that charges', () => {
  const paid = draft({ participationMode: 'paid' })
  assert.deepEqual(plain(steps.stepIssues('participation', draft(), championship())), [])
  assert.equal(steps.stepIssues('participation', paid, championship()).length, 1)
  assert.equal(steps.stepIssues('participation', paid, championship([{ archived_at: '2026-12-01T00:00:00Z', fee: '50.00' }])).length, 1)
  assert.deepEqual(plain(steps.stepIssues('participation', paid, championship([{ archived_at: null, fee: '50.00' }]))), [])
})

test('a step before the current one is only done when it is valid', () => {
  const invalid = draft({ description: '' })
  const states = steps.stepStates(3, new Set(), invalid, championship())
  assert.deepEqual(plain(states.map(state => state.done)), [false, true, true, false, false, false])
  assert.equal(states[3].current, true)
  assert.equal(states.some(state => state.error), false)
})

test('an attempted invalid step turns red and never shows the check', () => {
  const states = steps.stepStates(2, new Set(['basic', 'schedule']), draft({ name: 'X', startsAt: '' }), championship())
  assert.deepEqual(plain(states.map(state => state.error)), [true, false, true, false, false, false])
  assert.equal(states[0].done, false)
})

test('pending steps list every invalid step for the publish gate', () => {
  assert.deepEqual(plain(steps.pendingSteps(draft(), championship())), [])
  assert.deepEqual(plain(steps.pendingSteps(draft({ name: '', startsAt: '', participationMode: 'paid' }), championship())), [
    'basic',
    'schedule',
    'participation',
    'regulation',
  ])
})

test('ticketing adds its own issues to participation and requires a cancellation policy', () => {
  const ticket = (overrides = {}) => ({
    key: 'k1',
    id: null,
    name: 'Arquibancada',
    categoryLabel: 'Inteira',
    lotLabel: '1º lote',
    description: '',
    usageRules: '',
    price: '25,00',
    quantity: '100',
    perBuyerLimit: '4',
    salesStartsOn: '2027-01-01',
    salesEndsOn: '2027-01-11',
    requiresHolderName: false,
    active: true,
    sold: 0,
    hasSales: false,
    ...overrides,
  })
  const ticketing = (types, enabled = true) => ({ enabled, forRegistrants: false, types })
  const policy = 'Reembolso integral até 7 dias antes.'

  assert.deepEqual(plain(steps.stepIssues('participation', draft(), championship(), ticketing([], false))), [])
  assert.deepEqual(plain(steps.stepIssues('participation', draft(), championship(), ticketing([]))), ['Cadastre ao menos um ingresso ativo.'])
  assert.deepEqual(plain(steps.stepIssues('participation', draft(), championship(), ticketing([ticket()]))), [])
  assert.deepEqual(plain(steps.stepIssues('participation', draft(), championship(), ticketing([ticket({ salesEndsOn: '2027-01-12' })]))), [
    'Arquibancada: as vendas precisam terminar até o último dia do evento.',
  ])
  assert.deepEqual(plain(steps.stepIssues('participation', draft({ endsAt: '' }), championship(), ticketing([ticket({ salesEndsOn: '2027-01-11' })]))), [
    'Arquibancada: as vendas precisam terminar até o último dia do evento.',
  ])
  assert.deepEqual(plain(steps.stepIssues('participation', draft(), championship(), ticketing([ticket({ price: '' })]))), ['Arquibancada: Valor inválido.'])
  assert.deepEqual(plain(steps.stepIssues('participation', draft(), championship(), ticketing([ticket({ name: ' ', quantity: '0' })]))), [
    'Ingresso 1: Dê um nome ao ingresso.',
  ])
  assert.deepEqual(plain(steps.stepIssues('participation', draft(), championship(), ticketing([ticket({ quantity: '5', sold: 8 })]))), [
    'Arquibancada: a quantidade não pode ser menor que os 8 já vendidos ou reservados.',
  ])

  assert.deepEqual(plain(steps.stepIssues('regulation', draft(), championship())), [])
  assert.deepEqual(plain(steps.stepIssues('regulation', draft(), championship(), ticketing([ticket()]))), [steps.CANCELLATION_POLICY_REQUIRED])
  assert.deepEqual(plain(steps.stepIssues('regulation', draft({ participationMode: 'paid' }), championship())), [steps.CANCELLATION_POLICY_REQUIRED])
  assert.deepEqual(plain(steps.stepIssues('regulation', draft({ participationMode: 'paid', cancellationPolicy: policy }), championship())), [])
  assert.deepEqual(plain(steps.pendingSteps(draft(), championship(), ticketing([])).slice()), ['participation', 'regulation'])
})
