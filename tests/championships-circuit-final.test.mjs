import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const eligibility = loadTypescriptModule('src/modules/championships/final-eligibility.ts')
const view = loadTypescriptModule('src/modules/championships/circuit-view.ts')
const payload = loadTypescriptModule('src/modules/championships/circuit-payload.ts')
const errors = loadTypescriptModule('src/modules/championships/errors.ts')
const athleteErrors = loadTypescriptModule('src/modules/athlete-events/errors.ts')

const plain = value => JSON.parse(JSON.stringify(value))

const topThree = { kind: 'top_n', value: 3 }
const minHundred = { kind: 'min_points', value: 100 }

function row(position, total) {
  return { position, total }
}

function stage(overrides = {}) {
  return {
    championship_id: 'final-1',
    code: 'ETP-F',
    name: 'Grande final',
    status: 'draft',
    is_final: true,
    final_eligibility: 'top_n',
    final_eligibility_value: 3,
    archived_at: null,
    categories: [],
    ...overrides,
  }
}

function circuit(overrides = {}) {
  return { status: 'published', archived_at: null, categories: [{ id: 'cat-a' }], stages: [], ...overrides }
}

test('top N uses the ranking position, so everyone tied at the cut qualifies', () => {
  const rows = [row(1, 500), row(2, 400), row(3, 300), row(3, 300), row(5, 200)]
  assert.equal(eligibility.qualifiedAthletes(topThree, rows), 4)
  assert.equal(eligibility.meetsFinalEligibility(topThree, row(3, 300)), true)
  assert.equal(eligibility.meetsFinalEligibility(topThree, row(4, 299)), false)
  assert.equal(eligibility.finalForecastHeadline(topThree, rows), 'Hoje, 4 atletas se classificariam')
})

test('minimum points compares the total with >=, like the database', () => {
  assert.equal(eligibility.meetsFinalEligibility(minHundred, row(9, 100)), true)
  assert.equal(eligibility.meetsFinalEligibility(minHundred, row(9, 99)), false)
  assert.equal(eligibility.meetsFinalEligibility(minHundred, row(1, 101)), true)
  assert.equal(eligibility.qualifiedAthletes(minHundred, [row(1, 150), row(2, 100), row(3, 99)]), 2)
  assert.equal(eligibility.finalForecastHeadline(minHundred, [row(1, 100)]), 'Hoje, 1 atleta se classificaria')
})

test('an empty ranking forecasts nobody', () => {
  assert.equal(eligibility.qualifiedAthletes(topThree, []), 0)
  assert.equal(eligibility.finalForecastHeadline(topThree, []), 'Hoje, 0 atletas se classificariam')
})

test('a double with one athlete outside the criterion does not qualify and the card says both must meet it', () => {
  const inside = row(2, 400)
  const outside = row(4, 90)
  assert.equal([inside, outside].every(member => eligibility.meetsFinalEligibility(topThree, member)), false)
  assert.equal([inside, outside].every(member => eligibility.meetsFinalEligibility(minHundred, member)), false)
  assert.equal([inside, row(3, 300)].every(member => eligibility.meetsFinalEligibility(topThree, member)), true)
  assert.deepEqual(plain(eligibility.finalEligibilityNotes(topThree, 'double')), [
    'Quem empata no corte também se classifica.',
    'Na dupla, os dois atletas precisam atender ao critério.',
    'As vagas da categoria na final são preenchidas por ordem de inscrição.',
  ])
  assert.deepEqual(plain(eligibility.finalEligibilityNotes(minHundred, 'single')), ['As vagas da categoria na final são preenchidas por ordem de inscrição.'])
})

test('the forecast card only exists for a final with a criterion in draft or published', () => {
  assert.equal(eligibility.finalForecast([stage()])?.eligibility.value, 3)
  assert.equal(eligibility.finalForecast([stage({ status: 'published' })])?.eligibility.kind, 'top_n')
  assert.equal(eligibility.finalForecast([stage({ final_eligibility: null, final_eligibility_value: null })]), null)
  assert.equal(eligibility.finalForecast([stage({ status: 'in_progress' })]), null)
  assert.equal(eligibility.finalForecast([stage({ status: 'finished' })]), null)
  assert.equal(eligibility.finalForecast([stage({ status: 'cancelled' })]), null)
  assert.equal(eligibility.finalForecast([stage({ is_final: false, final_eligibility: null, final_eligibility_value: null })]), null)
  const replaced = eligibility.finalForecast([stage({ status: 'cancelled' }), stage({ championship_id: 'final-2', final_eligibility: 'min_points', final_eligibility_value: 50 })])
  assert.equal(replaced?.stage.championship_id, 'final-2')
  assert.deepEqual(plain(replaced?.eligibility), { kind: 'min_points', value: 50 })
})

test('criterion labels and rules format the value like the database', () => {
  assert.equal(eligibility.finalEligibilityLabel(null), 'Livre')
  assert.equal(eligibility.finalEligibilityLabel(topThree), 'Top 3')
  assert.equal(eligibility.finalEligibilityLabel({ kind: 'min_points', value: 1 }), 'Mínimo de 1 ponto')
  assert.equal(eligibility.finalEligibilityLabel({ kind: 'min_points', value: 100000 }), 'Mínimo de 100.000 pontos')
  assert.equal(eligibility.finalEligibilityRule({ kind: 'top_n', value: 1 }), 'o primeiro do ranking do circuito')
  assert.equal(eligibility.finalEligibilityRule({ kind: 'top_n', value: 16 }), 'os 16 primeiros do ranking do circuito')
  assert.equal(eligibility.finalEligibilityRule({ kind: 'min_points', value: 1 }), 'pelo menos 1 ponto no ranking do circuito')
  assert.equal(eligibility.finalEligibilityRule({ kind: 'min_points', value: 1500 }), 'pelo menos 1.500 pontos no ranking do circuito')
  const lines = eligibility.publicFinalEligibilityLines({ kind: 'top_n', value: 8 }, true)
  assert.match(lines[0], /os 8 primeiros do ranking do circuito em cada categoria/)
  assert.match(lines[0], /empata no corte/)
  assert.match(lines[1], /os dois atletas/)
  assert.match(lines[1], /ordem de inscrição/)
  assert.match(eligibility.publicFinalEligibilityLines({ kind: 'min_points', value: 2000 }, false)[0], /pelo menos 2\.000 pontos/)
})

test('the public notice mentions the doubles rule only when the final has a double category', () => {
  const singles = eligibility.publicFinalEligibilityLines(topThree, false)
  assert.equal(singles.length, 2)
  assert.doesNotMatch(singles.join(' '), /dupla|os dois atletas/i)
  assert.equal(singles[1], 'As vagas são preenchidas por ordem de inscrição.')
  assert.match(eligibility.publicFinalEligibilityLines(topThree, true)[1], /^Em dupla, os dois atletas precisam atender ao critério\./)
  assert.equal(eligibility.hasDoubleCategory([]), false)
  assert.equal(eligibility.hasDoubleCategory([{ composition: 'single' }, { composition: 'team' }]), false)
  assert.equal(eligibility.hasDoubleCategory([{ composition: 'single' }, { composition: 'double', registration_state: 'open' }]), true)
  assert.equal(eligibility.hasDoubleCategory([{ composition: 'double', registration_state: 'archived' }]), false)
})

test('the forecast caption names the final by code when it has no name and stops promising changes once it is published', () => {
  const draftCaption = eligibility.finalForecastCaption({ stage: stage({ name: '' }), eligibility: topThree })
  assert.match(draftCaption, /^Critério de ETP-F: os 3 primeiros do ranking do circuito\./)
  assert.match(draftCaption, /muda a cada etapa concluída/)
  const named = eligibility.finalForecastCaption({ stage: stage(), eligibility: topThree })
  assert.match(named, /^Critério de Grande final:/)
  const published = eligibility.finalForecastCaption({ stage: stage({ status: 'published' }), eligibility: minHundred })
  assert.match(published, /^Critério de Grande final: pelo menos 100 pontos no ranking do circuito\./)
  assert.doesNotMatch(published, /muda a cada etapa/)
  assert.match(published, /não muda mais/)
})

test('the criterion is read only from a final with both kind and value', () => {
  assert.deepEqual(plain(eligibility.finalEligibilityOf(stage())), topThree)
  assert.equal(eligibility.finalEligibilityOf(stage({ is_final: false })), null)
  assert.equal(eligibility.finalEligibilityOf(stage({ final_eligibility: undefined, final_eligibility_value: undefined })), null)
  assert.equal(eligibility.finalEligibilityOf(stage({ final_eligibility_value: null })), null)
})

test('new stage is blocked while the final is published, running or finished and comes back when it is cancelled', () => {
  assert.equal(view.canCreateStage(circuit({ stages: [stage({ status: 'draft' })] })), true)
  for (const status of ['published', 'in_progress', 'finished']) {
    const blocked = circuit({ stages: [stage({ status })] })
    assert.equal(view.canCreateStage(blocked), false, status)
    assert.match(view.newStageBlockedReason(blocked), /já foi publicada/, status)
    assert.match(view.newStageBlockedReason(blocked), /cancelada, volta a aceitar/, status)
  }
  const cancelled = circuit({ stages: [stage({ status: 'cancelled' })] })
  assert.equal(view.canCreateStage(cancelled), true)
  assert.equal(view.newStageBlockedReason(cancelled), null)
  assert.equal(view.canCreateStage(circuit({ stages: [stage({ is_final: false, status: 'published' })] })), true)
  assert.equal(view.newStageBlockedReason(circuit({ status: 'finished', stages: [stage({ status: 'finished' })] })), null)
})

test('the final switch and criterion are editable only with the stage in draft and the circuit writable', () => {
  assert.equal(view.stageFinalEditable(circuit(), stage({ status: 'draft' })), true)
  assert.equal(view.stageFinalLockedReason(circuit(), stage({ status: 'draft' })), null)
  for (const status of ['published', 'in_progress', 'finished', 'cancelled']) {
    assert.equal(view.stageFinalEditable(circuit(), stage({ status })), false, status)
  }
  assert.match(view.stageFinalLockedReason(circuit(), stage({ status: 'published' })), /só mudam com a etapa em rascunho/)
  assert.match(view.stageFinalLockedReason(circuit(), stage({ status: 'published', is_final: false })), /enquanto está em rascunho/)
  assert.equal(view.stageFinalEditable(circuit({ status: 'finished' }), stage()), false)
  assert.match(view.stageFinalLockedReason(circuit({ status: 'finished' }), stage()), /Temporada encerrada/)
  assert.match(view.stageFinalLockedReason(circuit({ archived_at: '2027-01-01T00:00:00Z' }), stage()), /arquivado/)
})

test('the final draft validates with the database limits', () => {
  const draft = overrides => ({ isFinal: true, choice: 'top_n', value: '8', ...overrides })
  assert.deepEqual(plain(payload.validateStageFinalDraft({ isFinal: false, choice: 'top_n', value: '' })), { ok: true, payload: { isFinal: false, eligibility: null } })
  assert.deepEqual(plain(payload.validateStageFinalDraft(draft({ choice: 'free', value: '' }))), { ok: true, payload: { isFinal: true, eligibility: null } })
  assert.deepEqual(plain(payload.validateStageFinalDraft(draft())), { ok: true, payload: { isFinal: true, eligibility: topThree && { kind: 'top_n', value: 8 } } })
  assert.deepEqual(plain(payload.validateStageFinalDraft(draft({ value: '1024' }))).payload.eligibility, { kind: 'top_n', value: 1024 })
  assert.deepEqual(plain(payload.validateStageFinalDraft(draft({ value: ' 1 ' }))).payload.eligibility, { kind: 'top_n', value: 1 })
  assert.deepEqual(plain(payload.validateStageFinalDraft(draft({ value: '' }))), { ok: false, error: 'Informe quantos atletas se classificam.' })
  assert.deepEqual(plain(payload.validateStageFinalDraft(draft({ value: '0' }))), { ok: false, error: 'O número de classificados deve estar entre 1 e 1024.' })
  assert.deepEqual(plain(payload.validateStageFinalDraft(draft({ value: '1025' }))), { ok: false, error: 'O número de classificados deve estar entre 1 e 1024.' })
  assert.deepEqual(plain(payload.validateStageFinalDraft(draft({ value: '2.5' }))), { ok: false, error: 'O número de classificados precisa ser um número inteiro.' })
  const points = value => payload.validateStageFinalDraft(draft({ choice: 'min_points', value }))
  assert.deepEqual(plain(points('100000000')).payload.eligibility, { kind: 'min_points', value: 100000000 })
  assert.deepEqual(plain(points('100000001')), { ok: false, error: 'A pontuação mínima deve estar entre 1 e 100.000.000.' })
  assert.deepEqual(plain(points('0')), { ok: false, error: 'A pontuação mínima deve estar entre 1 e 100.000.000.' })
  assert.deepEqual(plain(points('  ')), { ok: false, error: 'Informe a pontuação mínima.' })
  assert.deepEqual(plain(points('-5')), { ok: false, error: 'A pontuação mínima deve estar entre 1 e 100.000.000.' })
  assert.deepEqual(plain(points('1,5')), { ok: false, error: 'A pontuação mínima precisa ser um número inteiro.' })
  assert.deepEqual(plain(payload.validateStageFinalDraft(draft({ value: '-3' }))), { ok: false, error: 'O número de classificados deve estar entre 1 e 1024.' })
})

test('the final payload always sends both criterion keys and clears them when the stage is not the final', () => {
  assert.deepEqual(plain(payload.circuitStageFinalPayload({ isFinal: false, eligibility: null })), {
    is_final: false,
    final_eligibility: null,
    final_eligibility_value: null,
  })
  assert.deepEqual(plain(payload.circuitStageFinalPayload({ isFinal: true, eligibility: null })), {
    is_final: true,
    final_eligibility: null,
    final_eligibility_value: null,
  })
  assert.deepEqual(plain(payload.circuitStageFinalPayload({ isFinal: true, eligibility: { kind: 'min_points', value: 250 } })), {
    is_final: true,
    final_eligibility: 'min_points',
    final_eligibility_value: 250,
  })
  assert.equal(payload.circuitStageFinalSchema.safeParse({ isFinal: false, eligibility: topThree }).success, false)
  assert.equal(payload.circuitStageFinalSchema.safeParse({ isFinal: true, eligibility: { kind: 'top_n', value: 3, extra: 1 } }).success, false)
  assert.equal(payload.circuitStageFinalSchema.safeParse({ isFinal: true, eligibility: { kind: 'other', value: 3 } }).success, false)
  assert.equal(
    payload.createCircuitStageInputSchema.safeParse({ circuitId: '00000000-0000-4000-8000-000000000001', weightPercent: 100, payload: {} }).success,
    false,
  )
})

test('the final draft round-trips from the stage and detects changes', () => {
  const current = payload.stageFinalFrom(stage({ final_eligibility: 'min_points', final_eligibility_value: 120 }))
  assert.deepEqual(plain(current), { isFinal: true, eligibility: { kind: 'min_points', value: 120 } })
  assert.deepEqual(plain(payload.stageFinalDraftFrom(current)), { isFinal: true, choice: 'min_points', value: '120' })
  assert.deepEqual(plain(payload.stageFinalDraftFrom({ isFinal: true, eligibility: null })), { isFinal: true, choice: 'free', value: '' })
  assert.deepEqual(plain(payload.stageFinalDraftFrom({ isFinal: false, eligibility: null })), { isFinal: false, choice: 'free', value: '' })
  assert.equal(payload.sameStageFinal(current, { isFinal: true, eligibility: { kind: 'min_points', value: 120 } }), true)
  assert.equal(payload.sameStageFinal(current, { isFinal: true, eligibility: { kind: 'min_points', value: 121 } }), false)
  assert.equal(payload.sameStageFinal(current, { isFinal: true, eligibility: null }), false)
  assert.equal(payload.sameStageFinal(current, { isFinal: false, eligibility: null }), false)
})

test('the manager sees the database message for every 6c-1 refusal', () => {
  const details = [
    'circuit_category_has_registrations',
    'circuit_final_criterion_locked',
    'circuit_final_criterion_not_final',
    'circuit_final_locked',
    'circuit_final_no_ranking',
    'circuit_final_published',
    'circuit_final_stages_open',
    'circuit_stage_final_locked',
    'final_not_eligible',
    'invalid_final_eligibility',
  ]
  for (const detail of details) {
    const message = `Mensagem do banco para ${detail}.`
    assert.equal(errors.championshipErrorMessage({ code: '55000', message, details: detail }), message, detail)
  }
  const refused = errors.toChampionshipActionError({
    code: '55000',
    message: 'A categoria do circuito não muda depois que a categoria recebeu inscrições, mesmo canceladas ou vencidas. Crie outra categoria.',
    details: 'circuit_category_has_registrations',
  })
  assert.equal(errors.championshipFailure(refused).code, 'circuit_category_has_registrations')
  const invalid = errors.toChampionshipActionError({ code: '22023', message: 'Critério de classificação inválido.', details: 'invalid_final_eligibility' })
  assert.deepEqual(plain(errors.championshipFailure(invalid)), { success: false, error: 'Critério de classificação inválido.' })
})

test('the athlete sees the database message when the final refuses the entry', () => {
  const single = 'Bruno Lima não atende ao critério da grande final (os 8 primeiros do ranking de Simples A).'
  const unnamed = 'O atleta não atende ao critério da grande final (os 8 primeiros do ranking de Simples A).'
  const double = 'Ana Souza não atende ao critério da grande final (pelo menos 1.500 pontos no ranking de Duplas B).'
  for (const message of [single, unnamed, double]) {
    assert.equal(athleteErrors.athleteEventsErrorMessage('register', { code: '23514', message, details: 'final_not_eligible' }), message)
  }
  assert.equal(
    athleteErrors.athleteEventsErrorMessage('cancel', { code: '23514', message: single, details: 'final_not_eligible' }),
    'Não foi possível cancelar a inscrição. Tente novamente.',
  )
})
