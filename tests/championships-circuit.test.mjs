import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const view = loadTypescriptModule('src/modules/championships/circuit-view.ts')
const payload = loadTypescriptModule('src/modules/championships/circuit-payload.ts')
const steps = loadTypescriptModule('src/modules/championships/wizard-steps.ts')
const lifecycle = loadTypescriptModule('src/modules/championships/lifecycle.ts')

const plain = value => JSON.parse(JSON.stringify(value))

const season = { season_starts_on: '2027-03-01', season_ends_on: '2027-11-30' }

function stage(overrides = {}) {
  return { championship_id: 'stage-1', status: 'published', categories: [], ...overrides }
}

function category(overrides = {}) {
  return { id: 'cat-a', name: 'Dupla A', composition: 'double', revision: 1, in_use: false, position: 0, ...overrides }
}

function circuit(overrides = {}) {
  return { status: 'published', archived_at: null, stages: [], categories: [category()], ...season, ...overrides }
}

function wizardDraft(overrides = {}) {
  return {
    name: 'Etapa de Março',
    description: 'Primeira etapa do circuito de beach tennis.',
    bannerUrl: '',
    organizerDisplayName: 'Arena Teste',
    contactPhone: '',
    contactEmail: '',
    targetAudience: '',
    ageRangeLabel: '',
    startsAt: '2027-03-10T09:00',
    endsAt: '2027-03-10T18:00',
    locationKind: 'arena',
    locationDetails: '',
    participationMode: 'free',
    maxEntriesPerAthlete: '',
    cancellationPolicy: '',
    regulation: '',
    ...overrides,
  }
}

function scoring(overrides = {}) {
  return {
    table: ['100', '70', '50'],
    participationEnabled: true,
    participation: '10',
    bestResults: '',
    tiebreakers: ['firsts'],
    ...overrides,
  }
}

test('weights read as multipliers and keep an unusual saved weight selectable', () => {
  assert.equal(view.weightLabel(100), '×1')
  assert.equal(view.weightLabel(150), '×1,5')
  assert.equal(view.weightLabel(50), '×0,5')
  assert.deepEqual(plain(view.weightOptions(100)), [50, 100, 150, 200])
  assert.deepEqual(plain(view.weightOptions(125)), [50, 100, 125, 150, 200])
})

test('stage day follows Brasília even when UTC already turned the day', () => {
  assert.equal(view.stageDay('2027-03-01T02:30:00Z'), '2027-02-28')
  assert.equal(view.stageDay('2027-03-01T03:00:00Z'), '2027-03-01')
  assert.equal(view.stageDay(null), null)
  assert.equal(view.stageInsideSeason(season, '2027-03-01T02:30:00Z'), false)
  assert.equal(view.stageInsideSeason(season, '2027-03-01T03:00:00Z'), true)
  assert.equal(view.stageInsideSeason(season, '2027-12-01T02:59:00Z'), true)
  assert.equal(view.stageInsideSeason(season, '2027-12-01T03:00:00Z'), false)
  assert.equal(view.stageInsideSeason(season, null), false)
})

test('stage start must be filled and fall inside the season, both edges included', () => {
  assert.equal(view.stageStartIssue('', season), 'Informe a data e o horário da etapa.')
  assert.equal(view.stageStartIssue('2027-03-10T', season), 'Informe o horário da etapa.')
  assert.equal(view.stageStartIssue('T09:00', season), 'Informe a data da etapa.')
  assert.equal(view.stageStartIssue('2027-02-28T23:30', season), 'A etapa precisa acontecer dentro da temporada (01/03/2027 a 30/11/2027).')
  assert.equal(view.stageStartIssue('2027-12-01T00:00', season), 'A etapa precisa acontecer dentro da temporada (01/03/2027 a 30/11/2027).')
  assert.equal(view.stageStartIssue('2027-03-01T00:00', season), null)
  assert.equal(view.stageStartIssue('2027-11-30T23:59', season), null)
})

test('wizard steps check the season only for circuit stages', () => {
  const outside = wizardDraft({ startsAt: '2027-02-28T09:00', endsAt: '2027-02-28T18:00' })
  assert.deepEqual(plain(steps.stepIssues('basic', outside, null)), [])
  assert.deepEqual(plain(steps.stepIssues('basic', outside, null, null, season)), [
    'A etapa precisa acontecer dentro da temporada (01/03/2027 a 30/11/2027).',
  ])
  assert.deepEqual(plain(steps.stepIssues('basic', wizardDraft({ startsAt: '' }), null, null, season)), ['Informe a data e o horário da etapa.'])
  assert.deepEqual(plain(steps.stepIssues('schedule', wizardDraft({ startsAt: '' }), null, null, season)), ['Informe a data e o horário de início.'])
  assert.deepEqual(plain(steps.stepIssues('basic', wizardDraft({ startsAt: '2027-03-10T' }), null, null, season)), ['Informe o horário da etapa.'])
  assert.deepEqual(plain(steps.stepIssues('schedule', wizardDraft({ startsAt: '2027-03-10T' }), null, null, season)), ['Informe o horário de início.'])
  assert.deepEqual(plain(steps.stepIssues('schedule', outside, null, null, season)), [
    'A etapa precisa acontecer dentro da temporada (01/03/2027 a 30/11/2027).',
  ])
  assert.deepEqual(plain(steps.stepIssues('schedule', wizardDraft(), null, null, season)), [])
})

test('scoring draft becomes the payload and rejects tables that reward a worse placement', () => {
  const valid = payload.validateScoringDraft(scoring({ bestResults: '3' }))
  assert.equal(valid.ok, true)
  assert.deepEqual(plain(valid.payload), { table: [100, 70, 50], participation: 10, best_results: 3, tiebreakers: ['firsts'] })
  assert.equal(payload.validateScoringDraft(scoring({ participationEnabled: false, participation: '500' })).payload.participation, 0)
  assert.equal(payload.validateScoringDraft(scoring({ bestResults: '' })).payload.best_results, null)
  assert.equal(payload.validateScoringDraft(scoring({ table: ['50', '70'] })).error, 'Uma colocação pior não pode valer mais pontos.')
  assert.equal(
    payload.validateScoringDraft(scoring({ participation: '60' })).error,
    'A participação não pode valer mais que a última colocação da tabela.',
  )
  assert.match(payload.validateScoringDraft(scoring({ table: ['100', '7.5'] })).error, /inteiros/)
  assert.match(payload.validateScoringDraft(scoring({ table: ['100', '-1'] })).error, /inteiros/)
  assert.equal(payload.validateScoringDraft(scoring({ table: [] })).error, 'A tabela de pontos precisa ter de 1 a 64 colocações.')
  assert.equal(payload.validateScoringDraft(scoring({ tiebreakers: ['firsts', 'firsts'] })).error, 'Cada critério de desempate aparece uma vez só.')
  assert.equal(payload.scoringDraftFrom({ table: [10], participation: 0, best_results: null, tiebreakers: [] }).participationEnabled, false)
})

test('saving a new category row adopts the created category without duplicating it', () => {
  const rows = [payload.circuitCategoryRowFrom(category()), { ...payload.newCircuitCategoryRow('new-1'), name: 'Simples B', composition: 'single' }]
  const saved = circuit({ categories: [category(), category({ id: 'cat-b', name: 'Simples B', composition: 'single', position: 1 })] })
  const merged = payload.mergeCircuitCategoryRows(rows, saved, 'new-1')
  assert.deepEqual(
    plain(merged.map(row => [row.key, row.id, row.name])),
    [
      ['cat-a', 'cat-a', 'Dupla A'],
      ['new-1', 'cat-b', 'Simples B'],
    ],
  )
  assert.equal(payload.pendingCircuitCategoryRows(merged).length, 0)
})

test('a saved row only adopts a new category with its own name and composition', () => {
  const rows = [payload.circuitCategoryRowFrom(category()), { ...payload.newCircuitCategoryRow('new-1'), name: ' Simples B ', composition: 'single' }]
  const elsewhere = category({ id: 'cat-x', name: 'Outra pessoa', composition: 'double', position: 1 })
  const mine = category({ id: 'cat-b', name: 'Simples B', composition: 'single', position: 2 })
  const merged = payload.mergeCircuitCategoryRows(rows, circuit({ categories: [category(), elsewhere, mine] }), 'new-1')
  assert.deepEqual(
    plain(merged.map(row => [row.key, row.id, row.name])),
    [
      ['cat-a', 'cat-a', 'Dupla A'],
      ['new-1', 'cat-b', 'Simples B'],
      ['cat-x', 'cat-x', 'Outra pessoa'],
    ],
  )
  const unmatched = payload.mergeCircuitCategoryRows(rows, circuit({ categories: [category(), elsewhere] }), 'new-1')
  assert.deepEqual(
    plain(unmatched.map(row => [row.key, row.id, row.name])),
    [
      ['cat-a', 'cat-a', 'Dupla A'],
      ['cat-x', 'cat-x', 'Outra pessoa'],
    ],
  )
})

test('the stage category shows its ranking only when the name differs', () => {
  const names = new Map([['circuit-a', 'Dupla A'], ['circuit-b', 'Dupla Mista']])
  assert.equal(view.stageRankingName({ name: 'Dupla A', circuit_category_id: 'circuit-a' }, names), null)
  assert.equal(view.stageRankingName({ name: ' Dupla A ', circuit_category_id: 'circuit-a' }, names), null)
  assert.equal(view.stageRankingName({ name: 'Dupla A Pro', circuit_category_id: 'circuit-a' }, names), 'Dupla A')
  assert.equal(view.stageRankingName({ name: 'Mista', circuit_category_id: 'circuit-b' }, names), 'Dupla Mista')
  assert.equal(view.stageRankingName({ name: 'Mista', circuit_category_id: 'circuit-z' }, names), null)
  assert.equal(view.stageRankingName({ name: 'Mista', circuit_category_id: null }, names), null)
  assert.equal(view.stageRankingName({ name: 'Mista' }, names), null)
})

test('refreshing keeps unsaved edits, drops deleted rows and shows categories added elsewhere', () => {
  const edited = { ...payload.circuitCategoryRowFrom(category()), name: 'Dupla A Pro' }
  const gone = payload.circuitCategoryRowFrom(category({ id: 'cat-gone', name: 'Removida' }))
  const goneEdited = { ...payload.circuitCategoryRowFrom(category({ id: 'cat-gone-2', name: 'Removida 2' })), name: 'Editada' }
  const blank = payload.newCircuitCategoryRow('blank')
  const server = circuit({
    categories: [category({ revision: 2, in_use: true }), category({ id: 'cat-other', name: 'Mista', position: 3 })],
  })
  const merged = payload.mergeCircuitCategoryRows([edited, gone, goneEdited, blank], server, null)
  assert.deepEqual(
    plain(merged.map(row => [row.key, row.name, row.revision, row.inUse])),
    [
      ['cat-a', 'Dupla A Pro', 1, true],
      ['cat-gone-2', 'Editada', 1, false],
      ['blank', '', null, false],
      ['cat-other', 'Mista', 1, false],
    ],
  )
  assert.deepEqual(
    plain(payload.pendingCircuitCategoryRows(merged).map(row => row.key)),
    ['cat-a', 'cat-gone-2'],
  )
})

test('a stale category row takes the current server version so the next save is not stale again', () => {
  const stale = { ...payload.circuitCategoryRowFrom(category()), name: 'Dupla A Pro' }
  const other = { ...payload.circuitCategoryRowFrom(category({ id: 'cat-b', name: 'B', position: 1 })), name: 'B editada' }
  const server = circuit({ categories: [category({ name: 'Dupla A Open', revision: 3 }), category({ id: 'cat-b', name: 'B', position: 1, revision: 2 })] })
  const merged = payload.settleCircuitCategoryConflict([stale, other], server, 'cat-a', payload.circuitCategoryConflict('stale'))
  assert.deepEqual(
    plain(merged.map(row => [row.key, row.name, row.revision])),
    [
      ['cat-a', 'Dupla A Open', 3],
      ['cat-b', 'B editada', 1],
    ],
  )
  assert.deepEqual(plain(payload.pendingCircuitCategoryRows(merged).map(row => row.key)), ['cat-b'])
})

test('a category already used by a stage keeps the edited name but returns to its saved composition', () => {
  const edited = { ...payload.circuitCategoryRowFrom(category()), name: 'Dupla A Pro', composition: 'single' }
  const server = circuit({ categories: [category({ in_use: true })] })
  const [row] = payload.settleCircuitCategoryConflict([edited], server, 'cat-a', payload.circuitCategoryConflict('circuit_category_in_use'))
  assert.deepEqual(plain([row.name, row.composition, row.inUse, row.revision]), ['Dupla A Pro', 'double', true, 1])
  assert.equal(payload.circuitCategoryConflict('not_found'), null)
  assert.equal(payload.circuitCategoryConflict(undefined), null)
})

test('a deleted row disappears after its own save', () => {
  const rows = [payload.circuitCategoryRowFrom(category()), payload.circuitCategoryRowFrom(category({ id: 'cat-b', name: 'B' }))]
  const merged = payload.mergeCircuitCategoryRows(rows, circuit({ categories: [category()] }), 'cat-b')
  assert.deepEqual(plain(merged.map(row => row.key)), ['cat-a'])
})

test('ranking trend compares with the ranking before the last stage', () => {
  assert.equal(view.rankingTrend({ has_previous: false }, { position: 1, previous_position: 3 }), 'none')
  assert.equal(view.rankingTrend({ has_previous: true }, { position: 4, previous_position: null }), 'new')
  assert.equal(view.rankingTrend({ has_previous: true }, { position: 1, previous_position: 3 }), 'up')
  assert.equal(view.rankingTrend({ has_previous: true }, { position: 2, previous_position: 1 }), 'down')
  assert.equal(view.rankingTrend({ has_previous: true }, { position: 2, previous_position: 2 }), 'same')
  assert.equal(view.rankingTrendLabel('up', { position: 1, previous_position: 3 }), 'Subiu 2 posições')
  assert.equal(view.rankingTrendLabel('down', { position: 2, previous_position: 1 }), 'Caiu 1 posição')
  assert.equal(view.rankingTrendLabel('new', { position: 4, previous_position: null }), 'Entrou no ranking')
})

test('circuit lifecycle offers the allowed moves and explains what blocks them', () => {
  assert.deepEqual(plain(view.circuitLifecycleActions(circuit({ status: 'draft' }))), ['publish', 'archive'])
  assert.deepEqual(plain(view.circuitLifecycleActions(circuit({ status: 'published' }))), ['finish'])
  assert.deepEqual(plain(view.circuitLifecycleActions(circuit({ status: 'finished' }))), ['reopen', 'archive'])
  assert.deepEqual(plain(view.circuitLifecycleActions(circuit({ status: 'finished', archived_at: '2027-12-01T00:00:00Z' }))), [])
  assert.equal(view.circuitLifecycleBlock('publish', circuit()), 'Crie ao menos uma etapa antes de publicar o circuito.')
  assert.equal(view.circuitLifecycleBlock('publish', circuit({ stages: [stage({ status: 'draft' })] })), null)
  const open = circuit({ stages: [stage({ status: 'finished' }), stage({ championship_id: 'stage-2', status: 'in_progress' })] })
  assert.equal(view.circuitLifecycleBlock('finish', open), 'Encerre ou cancele todas as etapas antes.')
  assert.equal(view.circuitLifecycleBlock('archive', open), 'Encerre ou cancele todas as etapas antes.')
  const closed = circuit({ stages: [stage({ status: 'finished' }), stage({ championship_id: 'stage-2', status: 'cancelled' })] })
  assert.equal(view.circuitLifecycleBlock('finish', closed), null)
  assert.equal(view.circuitLifecycleBlock('archive', closed), null)
  assert.equal(view.circuitLifecycleBlock('reopen', open), null)
})

test('finished or archived circuits are read only and the sport locks with the first stage', () => {
  assert.equal(view.circuitReadOnlyReason(circuit()), null)
  assert.equal(view.circuitReadOnlyReason(circuit({ status: 'finished' })), 'Temporada encerrada. Reabra a temporada para mudar o circuito.')
  assert.equal(view.circuitReadOnlyReason(circuit({ status: 'finished', archived_at: '2027-12-01T00:00:00Z' })), 'Circuito arquivado não aceita mudanças.')
  assert.equal(view.circuitSportLocked(null), false)
  assert.equal(view.circuitSportLocked(circuit()), false)
  assert.equal(view.circuitSportLocked(circuit({ stages: [stage({ status: 'draft' })] })), true)
  assert.equal(view.canCreateStage(circuit()), true)
  assert.equal(view.canCreateStage(circuit({ categories: [] })), false)
  assert.equal(view.canCreateStage(circuit({ status: 'finished' })), false)
})

test('scoring locks after the first finished stage and weight stays editable until the stage closes', () => {
  assert.equal(view.scoringLocked(circuit({ stages: [stage({ status: 'in_progress' })] })), false)
  assert.equal(view.scoringLocked(circuit({ stages: [stage({ status: 'finished' })] })), true)
  assert.equal(view.stageWeightEditable(circuit(), stage({ status: 'in_progress' })), true)
  assert.equal(view.stageWeightEditable(circuit(), stage({ status: 'finished' })), false)
  assert.equal(view.stageWeightEditable(circuit(), stage({ status: 'cancelled' })), false)
  assert.equal(view.stageWeightEditable(circuit({ status: 'finished' }), stage({ status: 'published' })), false)
  assert.equal(view.countedStagesTotal(circuit({ stages: [stage(), stage({ status: 'cancelled' })] })), 1)
})

test('only finished stages with a completed bracket score, and the stage table says why not', () => {
  const completed = { name: 'A', draw_status: 'completed', archived_at: null }
  const pending = { name: 'B', draw_status: 'generated', archived_at: null }
  const archived = { name: 'C', draw_status: 'generated', archived_at: '2027-03-11T00:00:00Z' }
  assert.equal(view.categoryScores(completed), true)
  assert.equal(view.categoryScores(pending), false)
  assert.equal(view.categoryScores({ ...completed, archived_at: '2027-03-11T00:00:00Z' }), false)
  assert.deepEqual(plain(view.nonScoringCategories([completed, pending, archived]).map(item => item.name)), ['B'])
  assert.equal(view.stageScoringNote(stage({ status: 'in_progress' }), pending), null)
  assert.equal(view.stageScoringNote(stage({ status: 'finished' }), completed), null)
  assert.equal(view.stageScoringNote(stage({ status: 'finished' }), pending), 'Não pontuou: a chave não foi concluída.')
  assert.equal(view.stageScoringNote(stage({ status: 'finished' }), archived), 'Não pontuou: categoria arquivada.')
})

test('finishing a stage warns which categories will not score, and reopening says the points leave', () => {
  const circuitStage = { name: 'Circuito Verão' }
  const completed = { name: 'Dupla A', draw_status: 'completed', archived_at: null }
  const pending = { name: 'Dupla B', draw_status: 'generated', archived_at: null }
  const other = { name: 'Simples', draw_status: 'not_generated', archived_at: null }
  assert.match(
    lifecycle.confirmCopy('finish', { name: 'Etapa 1', circuit_stage: circuitStage, categories: [completed] }).description,
    /Os pontos entram no ranking do circuito Circuito Verão\.$/,
  )
  assert.match(
    lifecycle.confirmCopy('finish', { name: 'Etapa 1', circuit_stage: circuitStage, categories: [completed, pending] }).description,
    /A categoria Dupla B está sem a chave concluída e não vai pontuar no circuito\.$/,
  )
  assert.match(
    lifecycle.confirmCopy('finish', { name: 'Etapa 1', circuit_stage: circuitStage, categories: [pending, other] }).description,
    /As categorias Dupla B, Simples estão sem a chave concluída e não vão pontuar no circuito\.$/,
  )
  assert.doesNotMatch(lifecycle.confirmCopy('finish', { name: 'Copa', categories: [pending] }).description, /circuito/)
  assert.equal(lifecycle.confirmCopy('finish', { name: 'Etapa 1', circuit_stage: circuitStage, categories: [completed] }).title, 'Encerrar etapa?')
  assert.equal(lifecycle.confirmCopy('finish', { name: 'Copa', categories: [pending] }).title, 'Encerrar campeonato?')
  assert.doesNotMatch(lifecycle.confirmCopy('finish', { name: 'Etapa 1', circuit_stage: circuitStage }).description, /ranking|pontuar/)
  assert.match(lifecycle.confirmCopy('reopen', { name: 'Etapa 1', circuit_stage: circuitStage }).description, /saem do ranking do circuito/)
  assert.equal(lifecycle.confirmCopy('reopen', { name: 'Copa' }).description, 'O registro volta para Publicado e os resultados podem ser corrigidos.')
})

test('circuit tabs come from the query string and the ranking tab turns final with the season', () => {
  assert.equal(view.circuitTabFrom('ranking'), 'ranking')
  assert.equal(view.circuitTabFrom(['pontuacao', 'ranking']), 'pontuacao')
  assert.equal(view.circuitTabFrom('inexistente'), 'etapas')
  assert.equal(view.circuitTabFrom(undefined), 'etapas')
  assert.equal(view.circuitTabLabel('ranking', { status: 'published' }), 'Ranking')
  assert.equal(view.circuitTabLabel('ranking', { status: 'finished' }), 'Classificação final')
})

test('best results options cover at least ten and every stage of the circuit', () => {
  assert.equal(view.bestResultsOptions('', 3).length, 10)
  assert.equal(view.bestResultsOptions('', 12).length, 12)
  assert.equal(view.bestResultsOptions('15', 3).length, 15)
  assert.equal(view.bestResultsOptions('', 400).length, 100)
})

test('placement labels separate participation from absence', () => {
  assert.equal(view.placementLabel(1, true), '1º lugar')
  assert.equal(view.placementLabel(null, true), 'Participação')
  assert.equal(view.placementLabel(null, false), 'Não disputou')
  assert.equal(view.placementLabel(9, false), 'Não disputou')
  assert.equal(view.tiebreakSummary(['firsts', 'last_stage']), 'Total de pontos › Mais primeiros lugares › Melhor colocação na última etapa')
})

test('a ranking cell strikes through only a played result that was discarded, and an absence never looks like a discard', () => {
  assert.deepEqual(plain(view.rankingCell({ placement: 2, played: true, points: 80, counted: true })), { kind: 'counted', title: '2º lugar', points: 80 })
  assert.deepEqual(plain(view.rankingCell({ placement: 5, played: true, points: 35, counted: false })), { kind: 'discarded', title: '5º lugar · descartado', points: 35 })
  assert.deepEqual(plain(view.rankingCell({ placement: 9, played: false, points: 0, counted: false })), { kind: 'absent', title: 'Não disputou' })
  assert.deepEqual(plain(view.rankingCell({ placement: null, played: false, points: 0, counted: false })), { kind: 'absent', title: 'Não disputou' })
  assert.deepEqual(plain(view.rankingCell(undefined)), { kind: 'absent', title: 'Não disputou' })
})
