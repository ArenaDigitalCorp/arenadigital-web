import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const participants = loadTypescriptModule('src/modules/championships/participants.ts')
const registrations = loadTypescriptModule('src/modules/championships/registrations.ts')
const payload = loadTypescriptModule('src/modules/championships/payload.ts')
const errors = loadTypescriptModule('src/modules/championships/errors.ts')

const NOW = Date.parse('2026-12-06T15:00:00Z')
const plain = value => JSON.parse(JSON.stringify(value))

let sequence = 0
function registration(overrides = {}) {
  sequence += 1
  return {
    id: `reg-${sequence}`,
    category_id: 'cat-a',
    status: 'confirmed',
    hold_expires_at: null,
    seed: null,
    label: `Atleta ${sequence}`,
    created_at: `2026-12-01T10:${String(sequence).padStart(2, '0')}:00Z`,
    members: [{ athlete_id: `ath-${sequence}`, name: `Atleta ${sequence}` }],
    ...overrides,
  }
}

function championship(overrides = {}) {
  return {
    status: 'published',
    categories: [
      { id: 'cat-a', name: 'Simples A', archived_at: null, draw_status: 'pending', composition: 'single' },
      { id: 'cat-b', name: 'Duplas B', archived_at: null, draw_status: 'pending', composition: 'double' },
      { id: 'cat-old', name: 'Removida', archived_at: '2026-12-02T00:00:00Z', draw_status: 'pending', composition: 'single' },
    ],
    registrations: [],
    ...overrides,
  }
}

test('pending registrations only stay active while the hold lasts', () => {
  const live = { status: 'pending_payment', hold_expires_at: '2026-12-06T15:00:01Z' }
  const lapsed = { status: 'pending_payment', hold_expires_at: '2026-12-06T15:00:00Z' }
  assert.equal(registrations.isActiveRegistration(live, NOW), true)
  assert.equal(registrations.isActiveRegistration(lapsed, NOW), false)
  assert.equal(registrations.isActiveRegistration({ status: 'confirmed', hold_expires_at: null }, NOW), true)
  assert.equal(registrations.isActiveRegistration({ status: 'cancelled', hold_expires_at: null }, NOW), false)
  assert.equal(registrations.isActiveRegistration({ status: 'expired', hold_expires_at: null }, NOW), false)
  assert.equal(registrations.effectiveStatus(lapsed, NOW), 'expired')
  assert.equal(registrations.effectiveStatus(live, NOW), 'pending_payment')
})

test('summary counts active entries in live categories and athletes playing more than one category', () => {
  const shared = { athlete_id: 'ath-shared', name: 'Ana' }
  const data = championship({
    registrations: [
      registration({ members: [shared] }),
      registration({ category_id: 'cat-b', members: [shared, { athlete_id: 'ath-b', name: 'Bia' }] }),
      registration({ status: 'pending_payment', hold_expires_at: '2026-12-07T00:00:00Z' }),
      registration({ status: 'pending_payment', hold_expires_at: '2026-12-06T12:00:00Z' }),
      registration({ status: 'cancelled' }),
      registration({ category_id: 'cat-old', members: [shared] }),
    ],
  })
  assert.deepEqual(plain(participants.participantsSummary(data, NOW)), { active: 3, athletes: 3, multiCategory: 1 })
})

test('summary counts guests as players, the same guest e-mail once across categories', () => {
  const data = championship({
    registrations: [
      registration({ members: [{ athlete_id: 'ath-a', name: 'Ana', position: 1 }], guests: [{ name: 'Caio', email: 'caio@example.com', position: 2 }] }),
      registration({ category_id: 'cat-b', members: [{ athlete_id: 'ath-b', name: 'Bia', position: 1 }], guests: [{ name: 'Caio', email: 'caio@example.com', position: 2 }] }),
      registration({ category_id: 'cat-b', members: [{ athlete_id: 'ath-c', name: 'Cris', position: 1 }], guests: [{ name: 'Sem E-mail', position: 2 }] }),
    ],
  })
  assert.deepEqual(plain(participants.participantsSummary(data, NOW)), { active: 3, athletes: 5, multiCategory: 1 })
  assert.equal(participants.matchesParticipantSearch(data.registrations[2], 'sem e-mail'), true)
})

test('an athlete with two entries in the same category is not counted as multi-category', () => {
  const shared = { athlete_id: 'ath-shared', name: 'Ana' }
  const data = championship({
    registrations: [registration({ members: [shared] }), registration({ members: [shared] })],
  })
  assert.equal(participants.participantsSummary(data, NOW).multiCategory, 0)
})

test('category participants list seeds first, then registration order, and ignores inactive entries', () => {
  const late = registration({ created_at: '2026-12-03T10:00:00Z' })
  const early = registration({ created_at: '2026-12-01T09:00:00Z' })
  const second = registration({ seed: 2, created_at: '2026-12-04T10:00:00Z' })
  const first = registration({ seed: 1, created_at: '2026-12-05T10:00:00Z' })
  const lapsed = registration({ status: 'pending_payment', hold_expires_at: '2026-12-06T00:00:00Z' })
  const other = registration({ category_id: 'cat-b' })
  const data = championship({ registrations: [late, early, second, first, lapsed, other] })
  assert.deepEqual(
    participants.categoryParticipants(data, 'cat-a', '', NOW).map(row => row.id),
    [first.id, second.id, early.id, late.id],
  )
})

test('participant search ignores accents and case and also matches partners', () => {
  const pair = registration({ label: 'Dupla Sol', members: [{ athlete_id: 'x', name: 'João Árvore' }, { athlete_id: 'y', name: 'Maria' }] })
  assert.equal(participants.matchesParticipantSearch(pair, 'arvore'), true)
  assert.equal(participants.matchesParticipantSearch(pair, '  MARIA '), true)
  assert.equal(participants.matchesParticipantSearch(pair, 'sol'), true)
  assert.equal(participants.matchesParticipantSearch(pair, 'pedro'), false)
  assert.equal(participants.matchesParticipantSearch(pair, '   '), true)
})

test('seed options go up to the confirmed count capped at eight and keep an out-of-range current value', () => {
  assert.deepEqual(plain(participants.seedOptions(0, null)), [])
  assert.deepEqual(plain(participants.seedOptions(3, null)), [1, 2, 3])
  assert.deepEqual(plain(participants.seedOptions(12, null)), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(plain(participants.seedOptions(3, 5)), [1, 2, 3, 5])
  assert.deepEqual(plain(participants.seedOptions(3, 2)), [1, 2, 3])
})

test('confirmed count only counts confirmed entries of the category', () => {
  const data = championship({
    registrations: [
      registration(),
      registration(),
      registration({ status: 'pending_payment', hold_expires_at: '2026-12-07T00:00:00Z' }),
      registration({ status: 'cancelled', seed: 1 }),
      registration({ category_id: 'cat-b' }),
    ],
  })
  assert.equal(participants.confirmedCount(data, 'cat-a'), 2)
})

test('seed lock follows the database check order', () => {
  const open = { archived_at: null, draw_status: 'pending' }
  const confirmed = { status: 'confirmed' }
  assert.equal(participants.seedLockReason({ status: 'published' }, open, confirmed), null)
  assert.equal(participants.seedLockReason({ status: 'in_progress' }, open, confirmed), null)
  assert.equal(participants.seedLockReason({ status: 'draft' }, open, confirmed), 'championship_not_active')
  assert.equal(participants.seedLockReason({ status: 'finished' }, open, confirmed), 'championship_not_active')
  assert.equal(participants.seedLockReason({ status: 'published' }, { ...open, archived_at: '2026-12-01T00:00:00Z', draw_status: 'drawn' }, confirmed), 'category_archived')
  assert.equal(participants.seedLockReason({ status: 'published' }, { ...open, draw_status: 'drawn' }, { status: 'pending_payment' }), 'category_drawn')
  assert.equal(participants.seedLockReason({ status: 'published' }, open, { status: 'pending_payment' }), 'registration_not_confirmed')
})

test('participant column follows the category composition', () => {
  assert.equal(participants.participantColumnLabel({ composition: 'single' }), 'Atleta')
  assert.equal(participants.participantColumnLabel({ composition: 'double' }), 'Dupla')
  assert.equal(participants.participantColumnLabel({ composition: 'team' }), 'Equipe')
})

test('seed input accepts 1 to 8 or null and rejects anything else', () => {
  const base = { registrationId: '7d0f3c8e-2f7a-4a43-9d2f-1d6f8a5b3c21', expectedRevision: 3 }
  assert.equal(payload.registrationSeedInputSchema.parse({ ...base, seed: null }).seed, null)
  assert.equal(payload.registrationSeedInputSchema.parse({ ...base, seed: 8 }).seed, 8)
  for (const seed of [0, 9, 1.5, '2', undefined]) {
    assert.equal(payload.registrationSeedInputSchema.safeParse({ ...base, seed }).success, false, `seed ${seed}`)
  }
  assert.equal(payload.registrationSeedInputSchema.safeParse({ ...base, expectedRevision: 0, seed: 1 }).success, false)
  assert.equal(payload.registrationSeedInputSchema.safeParse({ ...base, registrationId: 'abc', seed: 1 }).success, false)
})

test('seed errors from the database reach the manager with their message', () => {
  const cases = [
    ['55000', 'category_drawn', 'A chave desta categoria já foi gerada.'],
    ['55000', 'registration_not_confirmed', 'Só inscrições confirmadas podem ser cabeça de chave.'],
    ['22023', 'invalid_seed', 'Escolha um cabeça de chave entre 1 e 4.'],
    ['55000', 'seed_taken', 'Outra inscrição desta categoria já é a cabeça de chave 1.'],
  ]
  for (const [code, details, message] of cases) {
    assert.equal(errors.championshipErrorMessage({ code, message, details }), message)
  }
})
