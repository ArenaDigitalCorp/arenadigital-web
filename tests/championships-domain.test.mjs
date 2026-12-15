import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const errors = loadTypescriptModule('src/modules/championships/errors.ts')
const datetime = loadTypescriptModule('src/modules/championships/datetime.ts')
const payload = loadTypescriptModule('src/modules/championships/payload.ts')
const readiness = loadTypescriptModule('src/modules/championships/readiness.ts')
const tabs = loadTypescriptModule('src/modules/championships/tabs.ts')

const plain = value => JSON.parse(JSON.stringify(value))
const SPORT = '0b1d6a2e-6f1a-4f43-9d55-0f6c2f9b7a10'
const INVISIBLE_TEAM_NAME = 'O nome da equipe tem caracteres invisíveis ou emoji composto. Use letras, números e emojis simples.'

function championship(overrides = {}) {
  return {
    status: 'draft',
    starts_at: '2027-02-20T12:00:00+00:00',
    location_kind: 'arena',
    location_details: null,
    participation_mode: 'free',
    banner_url: null,
    regulation: null,
    categories: [{ id: 'c1', archived_at: null, fee: '0.00' }],
    ...overrides,
  }
}

function categoryDraft(overrides = {}) {
  return { ...payload.emptyCategoryDraft('free'), sportId: SPORT, name: 'Masculino A', ...overrides }
}

test('screens that reload after a conflict say the data changed instead of asking to reload', () => {
  const reloaded = 'Os dados mudaram em outra tela ou por outra pessoa. A tela foi atualizada; confira e tente de novo.'
  assert.equal(errors.RELOADED_AFTER_CONFLICT_ERROR, reloaded)
  const stale = errors.championshipFailure(errors.toChampionshipActionError({ code: '55000', message: 'O circuito foi alterado por outra pessoa. Recarregue e tente novamente.', details: 'stale_revision' }))
  assert.equal(stale.code, 'stale')
  assert.equal(stale.error, 'O circuito foi alterado por outra pessoa. Recarregue e tente novamente.')
  assert.equal(errors.reloadedFailureMessage(stale), reloaded)
  assert.equal(errors.reloadedFailureMessage({ error: 'Categoria esgotada.' }), 'Categoria esgotada.')
  assert.equal(errors.reloadedFailureMessage({ error: 'Uma etapa já usa esta categoria.', code: 'circuit_category_in_use' }), 'Uma etapa já usa esta categoria.')
})

test('RPC errors only surface messages the backend owns', () => {
  assert.equal(errors.championshipErrorMessage({ code: 'P0002', message: 'Categoria esgotada.', details: 'sold_out' }), 'Categoria esgotada.')
  assert.equal(errors.championshipErrorMessage({ code: '55000', message: 'O campeonato foi alterado por outra pessoa.', details: 'stale_revision' }), 'O campeonato foi alterado por outra pessoa.')
  assert.equal(errors.championshipErrorMessage({ code: '55000', message: 'Publicação bloqueada pela plataforma.', details: 'platform_blocked' }), 'Publicação bloqueada pela plataforma.')
  assert.equal(errors.championshipErrorMessage({ code: '55000', message: 'O jogo 7 não será disputado: um dos lados ficou sem participante.', details: 'schedule_match_without_opponent' }), 'O jogo 7 não será disputado: um dos lados ficou sem participante.')
  assert.equal(errors.championshipErrorMessage({ code: '55000', message: 'Não é possível alterar o esporte com inscrições, mesmo vencidas.', details: 'category_sport_locked' }), 'Não é possível alterar o esporte com inscrições, mesmo vencidas.')
  assert.equal(errors.championshipErrorMessage({ code: '55000', message: 'Não é possível alterar a composição com inscrições ativas.' }), 'Não é possível alterar a composição com inscrições ativas.')
  assert.equal(errors.championshipErrorMessage({ code: '22023', message: 'Com turno único, informe de 2 a 45 vagas.' }), 'Com turno único, informe de 2 a 45 vagas.')
  assert.equal(errors.championshipErrorMessage({ code: '40001', message: 'could not serialize access due to concurrent update' }), errors.CHAMPIONSHIP_GENERIC_ERROR)
  assert.equal(errors.championshipErrorMessage({ message: 'Something went wrong' }), errors.CHAMPIONSHIP_GENERIC_ERROR)
  assert.equal(errors.championshipErrorMessage({ code: '42501', message: 'permission denied for function x' }), errors.CHAMPIONSHIP_ACCESS_ERROR)
  assert.equal(errors.championshipErrorMessage({ code: '42501', message: '' }), errors.CHAMPIONSHIP_ACCESS_ERROR)
  assert.equal(errors.championshipErrorMessage({ code: 'XX000', message: 'relation "private.x" does not exist' }), errors.CHAMPIONSHIP_GENERIC_ERROR)
  assert.equal(errors.championshipErrorMessage({ code: '23505', message: 'duplicate key value violates', details: 'Key (id)=(1)' }), errors.CHAMPIONSHIP_GENERIC_ERROR)
  assert.equal(errors.championshipErrorMessage(null), errors.CHAMPIONSHIP_GENERIC_ERROR)
  for (const [code, details, message] of [
    ['23514', 'category_composition_changed', 'A composição da categoria mudou; esta inscrição não pode ser confirmada.'],
    ['22023', 'invalid_team_name', 'O nome da equipe deve ter até 60 caracteres.'],
    ['55000', 'not_team', 'Esta inscrição não é de equipe.'],
    ['55000', 'registration_cancelled', 'Esta inscrição foi cancelada.'],
  ]) {
    assert.equal(errors.championshipErrorMessage({ code, message, details }), message)
  }
})

test('action failures never leak unexpected errors', () => {
  const owned = errors.toChampionshipActionError({ code: 'P0002', message: 'Campeonato não encontrado.' })
  assert.deepEqual(plain(errors.championshipFailure(owned)), { success: false, error: 'Campeonato não encontrado.' })
  const authorization = Object.assign(new Error('Sem acesso.'), { name: 'AuthorizationError' })
  assert.deepEqual(plain(errors.championshipFailure(authorization)), { success: false, error: 'Sem acesso.' })
  const zod = Object.assign(new Error('x'), { name: 'ZodError', issues: [{ message: 'Informe o nome do campeonato.' }] })
  assert.deepEqual(plain(errors.championshipFailure(zod)), { success: false, error: 'Informe o nome do campeonato.' })
  assert.deepEqual(plain(errors.championshipFailure(new Error('connection reset'), 'Falhou.')), { success: false, error: 'Falhou.' })
})

test('competition refusals keep the code the panel reacts to', () => {
  const blocked = errors.toChampionshipActionError({
    code: '55000',
    details: 'downstream_result_dependency',
    hint: '68ad0ffd-7b7e-4158-9caa-59f9f3638769',
    message: 'Há resultado lançado em uma partida seguinte. Reabra essa partida antes de alterar este resultado.',
  })
  assert.deepEqual(plain(errors.championshipFailure(blocked)), {
    success: false,
    error: 'Há resultado lançado em uma partida seguinte. Reabra essa partida antes de alterar este resultado.',
    code: 'downstream_result_dependency',
    blockingMatchId: '68ad0ffd-7b7e-4158-9caa-59f9f3638769',
  })
  const stale = errors.toChampionshipActionError({ code: '55000', details: 'stale_revision', hint: null, message: 'A partida foi alterada por outra pessoa. Recarregue e tente novamente.' })
  assert.deepEqual(plain(errors.championshipFailure(stale)), { success: false, error: 'A partida foi alterada por outra pessoa. Recarregue e tente novamente.', code: 'stale' })
  const tampered = errors.toChampionshipActionError({ code: '55000', details: 'downstream_result_dependency', hint: 'not-a-match', message: 'Há resultado lançado em uma partida seguinte.' })
  assert.deepEqual(plain(errors.championshipFailure(tampered)), { success: false, error: 'Há resultado lançado em uma partida seguinte.', code: 'downstream_result_dependency' })
  const masked = errors.toChampionshipActionError({ message: 'Something went wrong' })
  assert.deepEqual(plain(errors.championshipFailure(masked)), { success: false, error: errors.CHAMPIONSHIP_GENERIC_ERROR })
})

test('local inputs are pinned to Brasília and round-trip', () => {
  assert.equal(datetime.localInputToInstant('2027-02-20T09:00'), '2027-02-20T09:00:00-03:00')
  assert.equal(datetime.localInputToInstant(''), null)
  assert.equal(datetime.localInputToInstant('20/02/2027 09:00'), null)
  assert.equal(datetime.localInputToInstant('2027-02-30T09:00'), null)
  assert.equal(datetime.localInputToInstant('2027-02-20T24:00'), null)
  assert.equal(datetime.localInputToInstant('2027-02-20T09:60'), null)
  assert.equal(datetime.localInputToInstant('2028-02-29T23:59'), '2028-02-29T23:59:00-03:00')
  assert.equal(datetime.instantToLocalInput('2027-02-20T12:00:00+00:00'), '2027-02-20T09:00')
  assert.equal(datetime.instantToLocalInput('2027-02-21T02:30:00Z'), '2027-02-20T23:30')
  assert.equal(datetime.instantToLocalInput('not a date'), '')
  assert.equal(datetime.instantToLocalInput(datetime.localInputToInstant('2027-12-31T23:59')), '2027-12-31T23:59')
})

test('dates are formatted in Brasília time', () => {
  assert.equal(datetime.formatChampionshipDateTime('2027-02-20T12:00:00+00:00'), '20/02/2027 às 09:00')
  assert.equal(datetime.formatChampionshipDate('2027-02-21T02:00:00Z'), '20/02/2027')
  assert.equal(datetime.formatChampionshipDateTime(null), '—')
  assert.equal(datetime.formatChampionshipPeriod(null, null), 'A definir')
  assert.equal(datetime.formatChampionshipPeriod('2027-02-20T12:00:00Z', null), '20/02/2027')
  assert.equal(datetime.formatChampionshipPeriod('2027-02-20T12:00:00Z', '2027-02-20T22:00:00Z'), '20/02/2027')
  assert.equal(datetime.formatChampionshipPeriod('2027-02-20T12:00:00Z', '2027-02-22T22:00:00Z'), '20/02/2027 a 22/02/2027')
  assert.equal(datetime.formatChampionshipPeriod(null, '2027-02-22T22:00:00Z'), 'Até 22/02/2027')
})

test('date and time travel in separate inputs through one converter', () => {
  assert.deepEqual(plain(datetime.splitLocalInput('2027-02-20T09:00')), { date: '2027-02-20', time: '09:00' })
  assert.deepEqual(plain(datetime.splitLocalInput('')), { date: '', time: '' })
  assert.deepEqual(plain(datetime.splitLocalInput(null)), { date: '', time: '' })
  assert.equal(datetime.joinLocalInput('2027-02-20', '09:00'), '2027-02-20T09:00')
  assert.equal(datetime.joinLocalInput('', ''), '')
  assert.equal(datetime.joinLocalInput('2027-02-20', ''), '2027-02-20T')
  assert.equal(datetime.joinLocalInput('', '09:00'), 'T09:00')

  const saved = datetime.instantToLocalInput('2027-02-20T12:00:00+00:00')
  const { date, time } = datetime.splitLocalInput(saved)
  assert.equal(datetime.localInputToInstant(datetime.joinLocalInput(date, time)), '2027-02-20T09:00:00-03:00')
  assert.equal(datetime.localInputToInstant(datetime.joinLocalInput(date, '10:30')), '2027-02-20T10:30:00-03:00')
  assert.equal(datetime.localInputToInstant(datetime.joinLocalInput('2027-02-22', time)), '2027-02-22T09:00:00-03:00')

  assert.equal(datetime.localInputIssue('', 'de início'), null)
  assert.equal(datetime.localInputIssue('2027-02-20T09:00', 'de início'), null)
  assert.equal(datetime.localInputIssue('2027-02-20T', 'de início'), 'Informe o horário de início.')
  assert.equal(datetime.localInputIssue('T09:00', 'de término'), 'Informe a data de término.')
  assert.equal(datetime.localInputIssue('2027-02-30T09:00', 'de início'), 'Data de início inválida.')
})

test('registration days cover the whole day in Brasília', () => {
  const opens = datetime.localDayStart('2027-02-10')
  const closes = datetime.localDayEnd('2027-02-10')
  assert.equal(opens, '2027-02-10T00:00:00-03:00')
  assert.equal(closes, '2027-02-10T23:59:59-03:00')
  assert.equal(datetime.localDayStart(''), null)
  assert.equal(datetime.localDayEnd(''), null)
  assert.equal(datetime.localDayEnd(null), null)
  assert.equal(datetime.localDayStart('2027-02-30'), null)
  assert.equal(datetime.localDayEnd('2027-02-30'), null)
  assert.equal(datetime.localDayEnd('10/02/2027'), null)

  assert.equal(datetime.instantToLocalDate(closes), '2027-02-10')
  assert.equal(datetime.formatChampionshipDate(closes), '10/02/2027')
  assert.equal(datetime.formatChampionshipPeriod(opens, closes), '10/02/2027')
  assert.equal(datetime.formatChampionshipPeriod(opens, datetime.localDayEnd('2027-02-12')), '10/02/2027 a 12/02/2027')
  assert.equal(datetime.formatRegistrationOpening(opens), '10/02/2027')
  assert.equal(datetime.formatRegistrationClosing(closes), '10/02/2027')
  assert.equal(datetime.formatRegistrationOpening('2027-02-10T12:00:00+00:00'), '10/02/2027 às 09:00')
  assert.equal(datetime.formatRegistrationClosing('2027-01-05T00:00:00+00:00'), '04/01/2027 às 21:00')
  assert.equal(datetime.formatRegistrationClosing(null), '—')
})

test('championship drafts normalize blanks to null and validate ranges', () => {
  const draft = { ...payload.emptyChampionshipDraft('Arena X'), name: '  Etapa Verão  ', startsAt: '2027-02-20T09:00', locationKind: 'to_confirm', locationDetails: 'Quadra 3' }
  const result = payload.validateChampionshipDraft(draft)
  assert.equal(result.ok, true)
  assert.equal(result.payload.ends_at, null)
  assert.equal(result.payload.name, 'Etapa Verão')
  assert.equal(result.payload.description, null)
  assert.equal(result.payload.organizer_display_name, 'Arena X')
  assert.equal(result.payload.starts_at, '2027-02-20T09:00:00-03:00')
  assert.equal(result.payload.location_details, null)
  assert.equal(result.payload.max_entries_per_athlete, null)

  assert.deepEqual(plain(payload.validateChampionshipDraft({ ...draft, name: ' ' })), { ok: false, error: 'Informe o nome do campeonato.' })
  assert.equal(payload.validateChampionshipDraft({ ...draft, endsAt: '2027-02-19T09:00' }).error, 'A data de término deve ser posterior ao início.')
  assert.equal(payload.validateChampionshipDraft({ ...draft, startsAt: '2027-02-20T' }).error, 'Informe o horário de início.')
  assert.equal(payload.validateChampionshipDraft({ ...draft, startsAt: 'T09:00' }).error, 'Informe a data de início.')
  assert.equal(payload.validateChampionshipDraft({ ...draft, endsAt: '2027-02-21T' }).error, 'Informe o horário de término.')
  assert.equal(payload.validateChampionshipDraft({ ...draft, endsAt: 'T18:00' }).error, 'Informe a data de término.')
  assert.equal(payload.validateChampionshipDraft({ ...draft, endsAt: '2027-02-20T18:00' }).payload.ends_at, '2027-02-20T18:00:00-03:00')
  assert.equal(payload.validateChampionshipDraft({ ...draft, maxEntriesPerAthlete: '21' }).ok, false)
  assert.equal(payload.validateChampionshipDraft({ ...draft, maxEntriesPerAthlete: 'dois' }).ok, false)
  assert.equal(payload.validateChampionshipDraft({ ...draft, contactEmail: 'sem-arroba' }).error, 'E-mail de contato inválido.')
  assert.equal(payload.validateChampionshipDraft({ ...draft, bannerUrl: 'http://inseguro' }).error, 'Imagem de capa inválida.')
})

test('saved championships hydrate back into identical payloads', () => {
  const saved = {
    name: 'Etapa',
    description: null,
    banner_url: null,
    organizer_display_name: 'Arena X',
    contact_phone: null,
    contact_email: null,
    target_audience: null,
    age_range_label: null,
    starts_at: '2027-02-20T12:00:00+00:00',
    ends_at: null,
    location_kind: 'arena',
    location_details: null,
    participation_mode: 'paid',
    max_entries_per_athlete: 2,
    cancellation_policy: null,
    regulation: null,
  }
  const restored = payload.championshipPayload(payload.championshipDraftFrom(saved))
  assert.equal(restored.starts_at, '2027-02-20T09:00:00-03:00')
  assert.equal(restored.max_entries_per_athlete, 2)
  assert.equal(restored.participation_mode, 'paid')
})

test('category drafts build the RPC payload', () => {
  const result = payload.validateCategoryDraft(categoryDraft({ fee: '80,5', capacity: '16', minEntries: '4' }))
  assert.equal(result.ok, true)
  assert.equal(result.payload.fee, '80.50')
  assert.equal(result.payload.capacity, 16)
  assert.equal(result.payload.min_entries, 4)
  assert.equal(result.payload.cash_hold_hours, 24)
  assert.equal(result.payload.pay_at_venue_enabled, false)
  assert.deepEqual(plain(result.payload.format_config), {
    sets_to_win: 1,
    decider: 'set',
    third_place: false,
    games_per_set: 6,
    group_size: 4,
    qualifiers_per_group: 2,
  })

  const knockout = payload.validateCategoryDraft(categoryDraft({ format: 'single_elimination', thirdPlace: true, scoring: 'best_of_three_super_tiebreak', gamesPerSet: '4' }))
  assert.deepEqual(plain(knockout.payload.format_config), { sets_to_win: 2, decider: 'super_tiebreak', third_place: true, games_per_set: 4 })
  assert.equal(payload.validateCategoryDraft(categoryDraft({ capacity: '' })).payload.capacity, null)
  assert.equal(payload.emptyCategoryDraft('free').fee, '0,00')
  assert.equal(payload.emptyCategoryDraft('paid').fee, '')
})

test('category drafts reject inconsistent rules', () => {
  const error = overrides => payload.validateCategoryDraft(categoryDraft(overrides)).error
  assert.equal(error({ sportId: '' }), 'Escolha o esporte da categoria.')
  assert.equal(error({ name: '' }), 'Informe o nome da categoria.')
  assert.equal(error({ minAge: '40', maxAge: '18' }), 'A idade mínima deve ser menor que a máxima.')
  assert.equal(error({ capacity: '8', minEntries: '10' }), 'O mínimo de inscrições não pode passar do número de vagas.')
  assert.equal(error({ fee: '-5' }), 'Valor de inscrição inválido.')
  assert.equal(error({ fee: '100000,01' }), 'Valor de inscrição inválido.')
  assert.equal(error({ capacity: '1' }), 'O número de vagas deve estar entre 2 e 1024.')
  assert.equal(error({ cashHoldHours: '0' }), 'O prazo de pagamento deve estar entre 1 e 720 horas.')
  assert.equal(error({ gamesPerSet: '10' }), 'Os games por set devem estar entre 1 e 9.')
  assert.equal(error({ groupSize: '2' }), 'Cada grupo precisa de 3 a 16 inscrições e de menos classificados que inscrições.')
  assert.equal(error({ groupSize: '4', qualifiersPerGroup: '4' }), 'Cada grupo precisa de 3 a 16 inscrições e de menos classificados que inscrições.')
  assert.equal(error({ registrationOpensOn: '2027-02-11', registrationClosesOn: '2027-02-10' }), 'O encerramento das inscrições não pode ser antes da abertura.')
})

test('registration opens at the start of its day and closes at the end of its day', () => {
  const sameDay = payload.validateCategoryDraft(categoryDraft({ registrationOpensOn: '2027-02-10', registrationClosesOn: '2027-02-10' }))
  assert.equal(sameDay.ok, true)
  assert.equal(sameDay.payload.registration_opens_at, '2027-02-10T00:00:00-03:00')
  assert.equal(sameDay.payload.registration_closes_at, '2027-02-10T23:59:59-03:00')

  const blank = payload.validateCategoryDraft(categoryDraft())
  assert.equal(blank.payload.registration_opens_at, null)
  assert.equal(blank.payload.registration_closes_at, null)
  const invalid = overrides => payload.validateCategoryDraft(categoryDraft(overrides))
  assert.deepEqual(plain(invalid({ registrationOpensOn: '2027-02-30' })), { ok: false, error: 'Data de abertura das inscrições inválida.' })
  assert.deepEqual(plain(invalid({ registrationClosesOn: 'amanhã' })), { ok: false, error: 'Data de encerramento das inscrições inválida.' })
  assert.equal(invalid({ registrationOpensOn: '2027-02-30', registrationClosesOn: 'amanhã' }).error, 'Data de abertura das inscrições inválida.')
  assert.deepEqual(plain(payload.keptRegistrationClocks(categoryDraft({ registrationOpensOn: '2027-02-10' }))), { opens: null, closes: null })
})

test('saved registration instants stay as they are while their day is unchanged', () => {
  const saved = {
    ...savedTeamCategory(),
    registration_opens_at: '2026-12-07T02:24:06.468867+00:00',
    registration_closes_at: '2027-01-05T00:00:00+00:00',
  }
  const draft = payload.categoryDraftFrom(saved)
  assert.equal(draft.registrationOpensOn, '2026-12-06')
  assert.equal(draft.registrationClosesOn, '2027-01-04')
  const untouched = payload.validateCategoryDraft(draft)
  assert.equal(untouched.ok, true)
  assert.equal(untouched.payload.registration_opens_at, saved.registration_opens_at)
  assert.equal(untouched.payload.registration_closes_at, saved.registration_closes_at)
  assert.deepEqual(plain(payload.keptRegistrationClocks(draft)), { opens: '23:24', closes: '21:00' })

  const moved = { ...draft, registrationClosesOn: '2027-01-10' }
  assert.equal(payload.categoryPayload(moved).registration_opens_at, saved.registration_opens_at)
  assert.equal(payload.categoryPayload(moved).registration_closes_at, '2027-01-10T23:59:59-03:00')
  assert.deepEqual(plain(payload.keptRegistrationClocks(moved)), { opens: '23:24', closes: null })
  const movedBack = { ...moved, registrationClosesOn: '2027-01-04' }
  assert.equal(payload.categoryPayload(movedBack).registration_closes_at, saved.registration_closes_at)
  const cleared = { ...draft, registrationOpensOn: '' }
  assert.equal(payload.categoryPayload(cleared).registration_opens_at, null)

  const lateOpening = payload.categoryDraftFrom({ ...savedTeamCategory(), registration_opens_at: '2027-02-21T02:30:00+00:00' })
  assert.equal(lateOpening.registrationOpensOn, '2027-02-20')
  const sameDay = payload.validateCategoryDraft({ ...lateOpening, registrationClosesOn: '2027-02-20' })
  assert.equal(sameDay.ok, true)
  assert.equal(sameDay.payload.registration_opens_at, '2027-02-21T02:30:00+00:00')
  assert.equal(sameDay.payload.registration_closes_at, '2027-02-20T23:59:59-03:00')
  assert.equal(
    payload.validateCategoryDraft({ ...lateOpening, registrationClosesOn: '2027-02-19' }).error,
    'O encerramento das inscrições não pode ser antes da abertura.',
  )

  const wholeDays = payload.categoryDraftFrom({
    ...savedTeamCategory(),
    registration_opens_at: '2027-02-10T00:00:00-03:00',
    registration_closes_at: '2027-02-12T23:59:59-03:00',
  })
  assert.equal(wholeDays.registrationOpensOn, '2027-02-10')
  assert.equal(wholeDays.registrationClosesOn, '2027-02-12')
  assert.equal(payload.categoryPayload(wholeDays).registration_opens_at, '2027-02-10T00:00:00-03:00')
  assert.equal(payload.categoryPayload(wholeDays).registration_closes_at, '2027-02-12T23:59:59-03:00')
  assert.deepEqual(plain(payload.keptRegistrationClocks(wholeDays)), { opens: null, closes: null })
})

test('team categories carry a size from 3 to 12 and other compositions send none', () => {
  const result = overrides => payload.validateCategoryDraft(categoryDraft(overrides))
  assert.equal(payload.emptyCategoryDraft('free').teamSize, '4')
  assert.equal(result({ composition: 'team' }).payload.team_size, 4)
  assert.equal(result({ composition: 'team', teamSize: '3' }).payload.team_size, 3)
  assert.equal(result({ composition: 'team', teamSize: '12' }).payload.team_size, 12)
  assert.equal(result({ composition: 'team', teamSize: '2' }).error, 'O número de atletas por equipe deve estar entre 3 e 12.')
  assert.equal(result({ composition: 'team', teamSize: '13' }).error, 'O número de atletas por equipe deve estar entre 3 e 12.')
  assert.equal(result({ composition: 'team', teamSize: '' }).error, 'Informe de 3 a 12 atletas por equipe.')
  assert.equal(result({ composition: 'double', teamSize: '7' }).payload.team_size, null)
  assert.equal(result({ composition: 'single', teamSize: '' }).payload.team_size, null)
  assert.equal(payload.categoryPayloadSchema.safeParse({ ...result({ composition: 'double' }).payload, team_size: 4 }).error.issues[0].message, 'Atletas por equipe só valem para categorias de equipe.')
  assert.equal(payload.categoryDraftFrom({ ...savedTeamCategory(), team_size: 9 }).teamSize, '9')
  assert.equal(payload.categoryDraftFrom({ ...savedTeamCategory(), composition: 'double', team_size: null }).teamSize, '4')
})

function savedTeamCategory() {
  return {
    sport_id: SPORT, name: 'Equipes', division: 'open', level_id: null, min_age: null, max_age: null, composition: 'team', team_size: 5,
    capacity: 8, min_entries: null, fee: '0.00', cash_hold_hours: null, registration_opens_at: null, registration_closes_at: null,
    format: 'single_elimination', format_config: { sets_to_win: 1, decider: 'set', third_place: false, games_per_set: 6 }, position: 0,
  }
}

test('pay at the venue starts off in new categories and stays on in categories saved before the option', () => {
  assert.equal(payload.emptyCategoryDraft('paid').payAtVenueEnabled, false)
  assert.equal(payload.emptyCategoryDraft('paid').cashHoldHours, '24')
  const legacy = payload.validateCategoryDraft(payload.categoryDraftFrom(savedTeamCategory()))
  assert.equal(legacy.ok, true)
  assert.equal(legacy.payload.pay_at_venue_enabled, true)
  assert.equal(legacy.payload.cash_hold_hours, 24)
  const off = payload.validateCategoryDraft(payload.categoryDraftFrom({ ...savedTeamCategory(), pay_at_venue_enabled: false, cash_hold_hours: 6 }))
  assert.equal(off.payload.pay_at_venue_enabled, false)
  assert.equal(off.payload.cash_hold_hours, 6)
  const dialog = readFileSync(new URL('../src/modules/championships/components/CategoryDialog.tsx', import.meta.url), 'utf8')
  assert.match(dialog, /<Checkbox checked=\{draft\.payAtVenueEnabled\}[\s\S]*?aria-label="Aceitar pagamento na arena"/)
})

test('saved categories hydrate back into the same payload', () => {
  const saved = {
    sport_id: SPORT,
    name: 'Feminino B',
    division: 'female',
    level_id: null,
    min_age: 16,
    max_age: null,
    composition: 'single',
    capacity: 12,
    min_entries: null,
    fee: '45.00',
    cash_hold_hours: 24,
    registration_opens_at: null,
    registration_closes_at: '2027-02-18T23:00:00+00:00',
    format: 'groups_knockout',
    format_config: { group_size: 3, qualifiers_per_group: 1, third_place: true, sets_to_win: 2, decider: 'set', tiebreakers: ['wins', 'head_to_head'], points_win: 2 },
    position: 2,
  }
  const result = payload.validateCategoryDraft(payload.categoryDraftFrom(saved))
  assert.equal(result.ok, true)
  assert.equal(result.payload.fee, '45.00')
  assert.equal(result.payload.cash_hold_hours, 24)
  assert.equal(result.payload.registration_closes_at, '2027-02-18T23:00:00+00:00')
  assert.deepEqual(plain(result.payload.format_config), {
    third_place: true,
    sets_to_win: 2,
    decider: 'set',
    tiebreakers: ['wins', 'head_to_head'],
    points_win: 2,
    games_per_set: 6,
    group_size: 3,
    qualifiers_per_group: 1,
  })
  const switched = payload.validateCategoryDraft({ ...payload.categoryDraftFrom(saved), format: 'single_elimination' })
  assert.deepEqual(Object.keys(plain(switched.payload.format_config)).sort(), ['decider', 'games_per_set', 'points_win', 'sets_to_win', 'third_place', 'tiebreakers'])
})

test('league legs travel in the format config of round robin only', () => {
  assert.equal(payload.emptyCategoryDraft('free').legs, 1)
  const returnLeg = payload.validateCategoryDraft(categoryDraft({ format: 'round_robin', legs: 2, capacity: '32' }))
  assert.equal(returnLeg.ok, true)
  assert.equal(returnLeg.payload.format_config.legs, 2)
  assert.equal(payload.validateCategoryDraft(categoryDraft({ format: 'round_robin' })).payload.format_config.legs, 1)
  const saved = {
    sport_id: SPORT, name: 'Liga', division: 'open', level_id: null, min_age: null, max_age: null, composition: 'double',
    capacity: 8, min_entries: null, fee: '0.00', cash_hold_hours: null, registration_opens_at: null, registration_closes_at: null,
    format: 'round_robin', format_config: { legs: 2, sets_to_win: 1 }, position: 0,
  }
  assert.equal(payload.categoryDraftFrom(saved).legs, 2)
  assert.equal(payload.categoryDraftFrom({ ...saved, format_config: {} }).legs, 1)
  assert.equal(payload.categoryDraftFrom({ ...saved, format_config: { legs: '2' } }).legs, 1)
  for (const format of ['groups_knockout', 'single_elimination', 'repechage', 'double_elimination']) {
    const switched = payload.validateCategoryDraft({ ...payload.categoryDraftFrom(saved), format, capacity: '8' })
    assert.equal(switched.ok, true, format)
    assert.equal('legs' in switched.payload.format_config, false, format)
  }
})

test('a return leg needs 2 to 32 slots and a single leg needs 2 to 45', () => {
  const error = overrides => payload.validateCategoryDraft(categoryDraft({ format: 'round_robin', legs: 2, ...overrides })).error
  assert.equal(error({ capacity: '' }), 'Com turno e returno, informe de 2 a 32 vagas.')
  assert.equal(error({ capacity: '33' }), 'Com turno e returno, informe de 2 a 32 vagas.')
  for (const capacity of ['2', '32']) {
    assert.equal(payload.validateCategoryDraft(categoryDraft({ format: 'round_robin', legs: 2, capacity })).ok, true, capacity)
  }
  const single = overrides => payload.validateCategoryDraft(categoryDraft({ format: 'round_robin', legs: 1, ...overrides }))
  assert.equal(single({ capacity: '' }).error, 'Com turno único, informe de 2 a 45 vagas.')
  assert.equal(single({ capacity: '46' }).error, 'Com turno único, informe de 2 a 45 vagas.')
  assert.equal(single({ capacity: '1' }).ok, false)
  for (const capacity of ['2', '45']) assert.equal(single({ capacity }).ok, true, capacity)
  assert.equal(payload.validateCategoryDraft(categoryDraft({ format: 'single_elimination', legs: 2, capacity: '' })).ok, true)
  const knockout = payload.validateCategoryDraft(categoryDraft({ format: 'single_elimination', capacity: '' })).payload
  assert.equal(payload.categoryPayloadSchema.safeParse({ ...knockout, format_config: { ...knockout.format_config, legs: 2 } }).success, true)
  const league = payload.validateCategoryDraft(categoryDraft({ format: 'round_robin', legs: 1, capacity: '8' })).payload
  for (const format_config of [{}, { ...league.format_config, legs: null }, { ...league.format_config, legs: undefined }]) {
    const parsed = payload.categoryPayloadSchema.safeParse({ ...league, capacity: null, format_config })
    assert.equal(parsed.error.issues[0].message, 'Com turno único, informe de 2 a 45 vagas.', JSON.stringify(format_config))
  }
})

test('repechage and double elimination need 4 to 512 slots and drop third place', () => {
  for (const format of ['repechage', 'double_elimination']) {
    const error = overrides => payload.validateCategoryDraft(categoryDraft({ format, ...overrides })).error
    assert.equal(error({ capacity: '' }), 'Neste formato, informe de 4 a 512 vagas.')
    assert.equal(error({ capacity: '3' }), 'Neste formato, informe de 4 a 512 vagas.')
    assert.equal(error({ capacity: '513' }), 'Neste formato, informe de 4 a 512 vagas.')
    for (const capacity of ['4', '512']) {
      const result = payload.validateCategoryDraft(categoryDraft({ format, capacity, thirdPlace: true }))
      assert.equal(result.ok, true)
      assert.equal(result.payload.format, format)
      assert.equal('third_place' in result.payload.format_config, false)
    }
    const saved = payload.categoryDraftFrom({
      sport_id: SPORT, name: 'Dupla', division: 'open', level_id: null, min_age: null, max_age: null, composition: 'single',
      capacity: 16, min_entries: null, fee: '0.00', cash_hold_hours: null, registration_opens_at: null, registration_closes_at: null,
      format: 'single_elimination', format_config: { third_place: true, sets_to_win: 1 }, position: 1,
    })
    assert.equal('third_place' in payload.validateCategoryDraft({ ...saved, format }).payload.format_config, false)
  }
  assert.equal(payload.validateCategoryDraft(categoryDraft({ format: 'single_elimination', capacity: '' })).ok, true)
})

test('action inputs require a reason and valid ids', () => {
  const id = '6a24953d-d08a-4e0f-af5c-fdcebc4a759f'
  assert.equal(payload.cancelChampionshipInputSchema.safeParse({ championshipId: id, expectedRevision: 3, reason: '   ', refundPaid: true }).success, false)
  assert.equal(payload.cancelChampionshipInputSchema.safeParse({ championshipId: id, expectedRevision: 3, reason: 'Chuva', refundPaid: true }).success, true)
  assert.equal(payload.cancelRegistrationInputSchema.safeParse({ registrationId: id, reason: 'x'.repeat(501), refund: false }).success, false)
  assert.equal(payload.entryInputSchema.safeParse({ categoryId: id, athleteIds: [id], teamName: null, operationId: id, paymentMethodId: null }).success, true)
  assert.equal(payload.entryInputSchema.safeParse({ categoryId: id, athleteIds: [id, id, id], teamName: null, operationId: id, paymentMethodId: null }).success, false)
  assert.equal(payload.entryInputSchema.safeParse({ categoryId: id, athleteIds: [id], teamName: null, operationId: 'nope', paymentMethodId: null }).success, false)
})

test('box office entries take up to 12 distinct athletes and an optional team name of up to 60 characters', () => {
  const ids = count => Array.from({ length: count }, (_, index) => `6a24953d-d08a-4e0f-af5c-${String(index + 1).padStart(12, '0')}`)
  const parse = overrides =>
    payload.entryInputSchema.safeParse({ categoryId: ids(1)[0], athleteIds: ids(4), teamName: 'Os Imbatíveis', operationId: ids(1)[0], paymentMethodId: null, ...overrides })
  assert.equal(parse({ athleteIds: ids(12) }).success, true)
  assert.equal(parse({ athleteIds: ids(13) }).success, false)
  assert.equal(parse({ athleteIds: [...ids(3), ids(1)[0]] }).success, false)
  assert.equal(parse({ athleteIds: [...ids(3), ids(1)[0]] }).error.issues[0].message, 'Cada atleta só pode aparecer uma vez na inscrição.')
  assert.equal(parse({ teamName: '  Os Imbatíveis  ' }).data.teamName, 'Os Imbatíveis')
  assert.equal(parse({ teamName: 'é'.repeat(60) }).success, true)
  assert.equal(parse({ teamName: 'é'.repeat(61) }).error.issues[0].message, 'O nome da equipe deve ter até 60 caracteres.')
  assert.equal(parse({ teamName: '🏐'.repeat(60) }).success, true)
  assert.equal(parse({ teamName: undefined }).success, false)
  assert.equal(parse({ teamName: '' }).success, true)
  assert.equal(parse({ teamName: 'Os\u200BImbatíveis' }).error.issues[0].message, INVISIBLE_TEAM_NAME)
  assert.equal(parse({ teamName: 'Os Imbatíveis \u{1F469}\u200D\u{1F4BB}' }).error.issues[0].message, INVISIBLE_TEAM_NAME)
  assert.equal(parse({ teamName: 'Os\u0007Imbatíveis' }).error.issues[0].message, 'O nome da equipe tem caracteres inválidos.')
  assert.equal(parse({ teamName: 'Os Imbatíveis 🇧🇷' }).success, true)
})

test('team name correction needs a revision and a non-blank name', () => {
  const id = '6a24953d-d08a-4e0f-af5c-fdcebc4a759f'
  const parse = teamName => payload.renameTeamInputSchema.safeParse({ registrationId: id, expectedRevision: 2, teamName })
  assert.equal(parse(' Novo nome ').data.teamName, 'Novo nome')
  assert.equal(parse('   ').error.issues[0].message, 'Dê um nome à equipe.')
  assert.equal(parse('x'.repeat(61)).error.issues[0].message, 'O nome da equipe deve ter até 60 caracteres.')
  assert.equal(parse('Novo\u3164nome').error.issues[0].message, INVISIBLE_TEAM_NAME)
  assert.equal(parse(' \uFEFFNovo nome\uFEFF ').data.teamName, 'Novo nome')
  assert.equal(payload.renameTeamInputSchema.safeParse({ registrationId: id, expectedRevision: 0, teamName: 'A' }).success, false)
})

test('publish checklist blocks only on required items', () => {
  assert.equal(readiness.canPublish(championship()), true)
  assert.equal(readiness.canPublish(championship({ status: 'published' })), false)
  assert.equal(readiness.canPublish(championship({ starts_at: null })), false)
  assert.equal(readiness.canPublish(championship({ location_kind: 'other', location_details: '  ' })), false)
  assert.equal(readiness.canPublish(championship({ location_kind: 'other', location_details: 'Rua A, 10' })), true)
  assert.equal(readiness.canPublish(championship({ categories: [{ id: 'c1', archived_at: '2027-01-01T00:00:00Z', fee: '0.00' }] })), false)
  assert.equal(readiness.canPublish(championship({ participation_mode: 'paid' })), false)
  assert.equal(readiness.canPublish(championship({ participation_mode: 'paid', categories: [{ id: 'c1', archived_at: null, fee: '80.00' }] })), false)
  assert.equal(
    readiness.canPublish(championship({ participation_mode: 'paid', cancellation_policy: 'Reembolso até 7 dias antes.', categories: [{ id: 'c1', archived_at: null, fee: '80.00' }] })),
    true,
  )

  const optional = readiness.publishChecklist(championship()).filter(item => !item.blocking).map(item => item.key)
  assert.deepEqual(plain(optional), ['banner', 'regulation'])
  assert.equal(readiness.canPublish(championship({ blocked_at: '2027-01-10T12:00:00Z', blocked_reason: 'Banner impróprio' })), false)
  assert.equal(readiness.publishChecklist(championship({ blocked_at: '2027-01-10T12:00:00Z' }))[0].key, 'platform')
  assert.equal(readiness.publishChecklist(championship()).some(item => item.key === 'platform'), false)
})

test('publish checklist mirrors the ticketing guards of publish_championship', () => {
  const ticketType = (overrides = {}) => ({ active: true, sales_ends_on: '2027-02-21', ...overrides })
  const withTickets = (types, overrides = {}) =>
    championship({
      ticketing_enabled: true,
      ends_at: '2027-02-21T23:30:00-03:00',
      cancellation_policy: 'Reembolso até 7 dias antes.',
      ticketing: { enabled: true, types },
      ...overrides,
    })
  const keys = value => readiness.publishChecklist(value).filter(item => item.blocking && !item.ok).map(item => item.key)

  assert.equal(readiness.canPublish(withTickets([ticketType()])), true)
  assert.deepEqual(plain(keys(withTickets([ticketType()], { cancellation_policy: '  ' }))), ['policy'])
  assert.deepEqual(plain(keys(withTickets([]))), ['tickets'])
  assert.deepEqual(plain(keys(withTickets([ticketType({ active: false })]))), ['tickets'])
  assert.deepEqual(plain(keys(withTickets([ticketType(), ticketType({ active: false, sales_ends_on: '2027-02-22' })]))), ['ticket_sales'])
  assert.deepEqual(plain(keys(withTickets([ticketType()], { ends_at: '2027-02-22T01:30:00+00:00' }))), [])
  assert.deepEqual(plain(keys(withTickets([ticketType({ sales_ends_on: '2027-02-21' })], { ends_at: null, starts_at: '2027-02-21T02:00:00+00:00' }))), ['ticket_sales'])
  assert.equal(readiness.publishChecklist(championship()).some(item => item.key === 'policy' || item.key === 'tickets'), false)
})

test('detail tabs fall back to the overview', () => {
  assert.deepEqual(plain([...tabs.CHAMPIONSHIP_TABS]), [
    'visao-geral',
    'categorias',
    'inscricoes',
    'participantes',
    'chaves',
    'resultados',
    'programacao',
    'resultado-geral',
    'regulamento',
    'bilheteria',
    'entrada',
    'relatorios',
    'configuracoes',
  ])
  assert.equal(tabs.championshipTabFrom('inscricoes'), 'inscricoes')
  assert.equal(tabs.championshipTabFrom('chaves'), 'chaves')
  assert.equal(tabs.championshipTabFrom('resultado-geral'), 'resultado-geral')
  assert.equal(tabs.championshipTabFrom('programacao'), 'programacao')
  assert.equal(tabs.championshipTabFrom('agenda'), 'visao-geral')
  assert.equal(tabs.championshipTabFrom(undefined), 'visao-geral')
  assert.equal(tabs.championshipTabFrom(['configuracoes']), 'visao-geral')
  for (const tab of tabs.CHAMPIONSHIP_TABS) assert.ok(tabs.CHAMPIONSHIP_TAB_LABEL[tab])
})
