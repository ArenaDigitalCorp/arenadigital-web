import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const paths = loadTypescriptModule('src/modules/athlete-events/paths.ts')
const showcase = loadTypescriptModule('src/modules/athlete-events/circuit-showcase.ts')
const view = loadTypescriptModule('src/modules/championships/circuit-view.ts')

const circuitId = '7f000000-0000-4000-8000-000000000001'
const stageA = 'a1000000-0000-4000-8000-000000000001'
const stageFinal = 'a1000000-0000-4000-8000-000000000009'
const singles = 'c1000000-0000-4000-8000-000000000001'
const doubles = 'c1000000-0000-4000-8000-000000000002'

const visibleColumn = { key: 1, state: 'visible', championship_id: stageA, name: 'Etapa Verão', starts_at: '2026-02-15T02:30:00Z', weight_percent: 100, is_final: false }
const archivedColumn = { key: 2, state: 'archived', championship_id: null, name: 'Etapa Arquivada', starts_at: '2026-04-10T13:00:00Z', weight_percent: 150, is_final: false }
const blockedColumn = { key: 3, state: 'blocked', championship_id: null, name: null, starts_at: null, weight_percent: null, is_final: null }

function result(stage, points, counted = true, placement = 1) {
  return { stage, placement, played: true, points, counted }
}

function fixture(overrides = {}) {
  return {
    id: circuitId,
    name: 'Circuito TESTE CLAUDE',
    description: 'Temporada de teste',
    sport_name: 'Beach Tennis',
    season_starts_on: '2026-01-10',
    season_ends_on: '2026-12-20',
    status: 'published',
    scoring: { table: [100, 80, 60], participation: 10, best_results: 2, tiebreakers: ['firsts', 'last_stage'] },
    arena: { id: 'b1000000-0000-4000-8000-000000000001', name: 'Arena TESTE CLAUDE', city: 'Florianópolis', uf: 'SC' },
    stages: [
      { championship_id: stageA, name: 'Etapa Verão', status: 'finished', starts_at: '2026-02-15T02:30:00Z', ends_at: '2026-02-16T20:00:00Z', weight_percent: 100, is_final: false, final_eligibility: null },
      { championship_id: stageFinal, name: 'Final', status: 'published', starts_at: '2026-11-20T13:00:00Z', ends_at: null, weight_percent: 200, is_final: true, final_eligibility: { kind: 'top_n', value: 8 } },
    ],
    ranking: {
      stages: [visibleColumn, archivedColumn, blockedColumn],
      categories: [
        {
          id: singles,
          name: 'Simples A',
          composition: 'single',
          position: 1,
          has_previous: true,
          last_stage: 3,
          rows: [
            { name: 'Ana TESTE CLAUDE', position: 1, previous_position: 2, total: 240, firsts: 2, stages_played: 3, last_stage_placement: 1, results: [result(1, 100), result(2, 45, false, 3), result(3, 140)] },
            { name: 'Bia TESTE CLAUDE', position: 2, previous_position: 1, total: 180, firsts: 0, stages_played: 2, last_stage_placement: 2, results: [result(1, 80, true, 2), result(3, 100, true, 2)] },
          ],
          me: { position: 2, total: 180 },
        },
        { id: doubles, name: 'Duplas B', composition: 'double', position: 2, has_previous: false, last_stage: null, rows: [], me: null },
      ],
    },
    ...overrides,
  }
}

function plain(value) {
  return JSON.parse(JSON.stringify(value))
}

function Link({ href, children, ...rest }) {
  return createElement('a', { href, ...rest }, children)
}

function loadPage(getPublicCircuit) {
  const calls = []
  const page = loadTypescriptModule('src/app/eventos/circuitos/[id]/page.tsx', {
    react: { cache: callback => callback },
    'next/link': { __esModule: true, default: Link },
    'next/navigation': {
      notFound() {
        throw new Error('NEXT_NOT_FOUND')
      },
    },
    '@/modules/athlete-events/server': {
      async getPublicCircuit(id) {
        calls.push(id)
        return getPublicCircuit(id)
      },
    },
  })
  return { page, calls }
}

async function renderPage(circuit, search = {}, id = circuitId) {
  const { page } = loadPage(() => circuit)
  const element = await page.default({ params: Promise.resolve({ id }), searchParams: Promise.resolve(search) })
  return renderToStaticMarkup(element)
}

async function inTimezone(timezone, callback) {
  const previous = process.env.TZ
  process.env.TZ = timezone
  try {
    await callback()
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
}

test('circuit paths keep ranking as the default tab and the category only on the ranking', () => {
  assert.deepEqual([...paths.PUBLIC_CIRCUIT_TABS], ['etapas', 'ranking', 'categorias'])
  assert.equal(paths.circuitPath(circuitId), `/eventos/circuitos/${circuitId}`)
  assert.equal(paths.circuitPath(circuitId, 'ranking', doubles), `/eventos/circuitos/${circuitId}?categoria=${doubles}`)
  assert.equal(paths.circuitPath(circuitId, 'etapas'), `/eventos/circuitos/${circuitId}?aba=etapas`)
  assert.equal(paths.circuitPath(circuitId, 'categorias', doubles), `/eventos/circuitos/${circuitId}?aba=categorias`)
  assert.equal(paths.publicCircuitTabFrom(undefined), 'ranking')
  assert.equal(paths.publicCircuitTabFrom('pontuacao'), 'ranking')
  assert.equal(paths.publicCircuitTabFrom(['categorias', 'etapas']), 'categorias')
  assert.equal(paths.isEventsPath(paths.circuitPath(circuitId, 'ranking', doubles)), true)
})

test('the stage cites its circuit and the final says so', () => {
  assert.equal(showcase.stageCircuitLabel({ name: 'Circuito Verão', is_final: false }), 'Etapa · Circuito Verão')
  assert.equal(showcase.stageCircuitLabel({ name: 'Circuito Verão', is_final: true }), 'Grande final · Circuito Verão')
})

test('ranking columns: visible links to the stage, archived keeps the name without a link, blocked hides everything', () => {
  assert.equal(showcase.columnLabel(visibleColumn), 'Etapa Verão')
  assert.equal(showcase.columnHref(visibleColumn), `/eventos/${stageA}`)
  assert.equal(showcase.columnLabel(archivedColumn), 'Etapa Arquivada')
  assert.equal(showcase.columnHref(archivedColumn), null)
  assert.equal(showcase.columnDetail(archivedColumn), '10/04 · peso ×1,5')
  assert.equal(showcase.columnLabel(blockedColumn), 'Etapa indisponível')
  assert.equal(showcase.columnHref(blockedColumn), null)
  assert.equal(showcase.columnDetail(blockedColumn), null)
  assert.equal(showcase.columnDetail({ ...visibleColumn, is_final: true, starts_at: null, weight_percent: 200 }), 'Grande final · peso ×2')
  assert.equal(showcase.lastStageLabel({ last_stage: 3 }, [visibleColumn, archivedColumn, blockedColumn]), 'Última etapa no ranking: Etapa indisponível')
  assert.equal(showcase.lastStageLabel({ last_stage: 1 }, [visibleColumn]), 'Última etapa no ranking: Etapa Verão')
  assert.equal(showcase.lastStageLabel({ last_stage: null }, [visibleColumn]), null)
})

test('column dates are the São Paulo day whatever the server time zone', async () => {
  for (const timezone of ['UTC', 'America/Sao_Paulo', 'Asia/Tokyo']) {
    await inTimezone(timezone, async () => {
      assert.equal(showcase.columnDetail(visibleColumn), '14/02 · peso ×1', timezone)
      const html = await renderPage(fixture(), { aba: 'etapas' })
      assert.match(html, /14\/02\/2026/, timezone)
    })
  }
})

test('category counts are athletes, the standing shows position and points, and the selection falls back to the first', () => {
  const { categories } = fixture().ranking
  assert.equal(showcase.athletesInRankingLabel(categories[0]), '2 atletas no ranking')
  assert.equal(showcase.athletesInRankingLabel({ rows: [{}] }), '1 atleta no ranking')
  assert.equal(showcase.athletesInRankingLabel(categories[1]), '0 atletas no ranking')
  assert.equal(showcase.standingLabel({ position: 3, total: 1250.5 }), 'Sua posição: 3º, 1.250,5 pts')
  assert.equal(showcase.selectRankingCategory(categories, doubles)?.id, doubles)
  assert.equal(showcase.selectRankingCategory(categories, 'other')?.id, singles)
  assert.equal(showcase.selectRankingCategory([], singles), null)
  assert.equal(showcase.resultsByStage(categories[0].rows[0]).get(3)?.points, 140)
})

test('tabs, final label and scoring notes', () => {
  const circuit = fixture()
  assert.equal(showcase.circuitTabLabel('ranking', circuit), 'Ranking')
  assert.equal(showcase.circuitTabLabel('ranking', { ...circuit, status: 'finished' }), 'Classificação final')
  assert.equal(showcase.circuitTabLabel('etapas', circuit), 'Etapas (2)')
  assert.equal(showcase.circuitTabLabel('categorias', circuit), 'Categorias (2)')
  assert.equal(showcase.stageFinalLabel(circuit.stages[0]), null)
  assert.equal(showcase.stageFinalLabel(circuit.stages[1]), 'Grande final · Top 8')
  assert.equal(showcase.stageFinalLabel({ is_final: true, final_eligibility: null }), 'Grande final · Livre')
  assert.equal(showcase.scoringTableLabel([1000, 750.5]), '1º 1.000 · 2º 750,5')
  assert.equal(showcase.participationLabel(0), null)
  assert.equal(showcase.participationLabel(1), 'Quem disputa a etapa e fica fora da tabela recebe 1 ponto de participação.')
  assert.equal(view.bestResultsNote(null), null)
  assert.equal(view.bestResultsNote(1), 'Vale o melhor resultado de cada atleta; riscados são descartes.')
  assert.equal(view.rankingDescription(true, 'double'), 'Classificação final da temporada, dupla.')
  assert.match(view.rankingDescription(false, 'single'), /Muda a cada etapa concluída\.$/)
})

test('the ranking page shows the blocked column with its points, the archived one without a link and the visitor standing', async () => {
  const html = await renderPage(fixture())
  assert.match(html, /aria-current="page"[^>]*>Ranking</)
  assert.match(html, /Ranking parcial · Simples A/)
  assert.match(html, new RegExp(`<a href="/eventos/${stageA}"[^>]*>Etapa Verão</a>`))
  assert.match(html, /<span class="line-clamp-2">Etapa Arquivada<\/span>/)
  assert.doesNotMatch(html, /<a [^>]*>Etapa Arquivada/)
  assert.doesNotMatch(html, /\/eventos\/null/)
  assert.match(html, /Etapa indisponível<\/span>/)
  assert.match(html, /<td>140<\/td>/)
  assert.match(html, /<td class="text-arena-navy-800\/40 line-through">45<span class="sr-only"> \(descartado\)<\/span><\/td>/)
  assert.match(html, /<td class="text-arena-navy-800\/30">—<\/td>/)
  assert.match(html, /Subiu 1 posição/)
  assert.match(html, /Caiu 1 posição/)
  assert.match(html, /Sua posição: 2º, 180 pts/)
  assert.match(html, /2 atletas no ranking · Última etapa no ranking: Etapa indisponível/)
  assert.match(html, /Pontos por colocação: 1º 100 · 2º 80 · 3º 60\./)
  assert.match(html, /Valem os 2 melhores resultados/)
  assert.match(html, /Desempate: Total de pontos › /)
  assert.match(html, new RegExp(`href="/eventos/circuitos/${circuitId}\\?categoria=${doubles}"`))
  assert.doesNotMatch(html, /Temporada encerrada/)
})

test('an empty category shows the empty state and no standing when the visitor has none', async () => {
  const html = await renderPage(fixture(), { categoria: doubles })
  assert.match(html, /Ranking parcial · Duplas B/)
  assert.match(html, /Ninguém pontuou ainda/)
  assert.match(html, /0 atletas no ranking/)
  assert.doesNotMatch(html, /Sua posição/)
  assert.doesNotMatch(html, /<table/)
})

test('without login the ranking hides the standing', async () => {
  const anonymous = fixture()
  anonymous.ranking.categories = anonymous.ranking.categories.map(category => ({ ...category, me: null }))
  const html = await renderPage(anonymous)
  assert.doesNotMatch(html, /Sua posição/)
  assert.match(html, /Ana TESTE CLAUDE/)
})

test('a circuit without categories or stages shows empty states on every tab', async () => {
  const empty = fixture({ stages: [], ranking: { stages: [], categories: [] } })
  assert.match(await renderPage(empty), /Este circuito ainda não tem categorias no ranking\./)
  assert.match(await renderPage(empty, { aba: 'etapas' }), /As etapas aparecem aqui quando a organização publicar a primeira\./)
  assert.match(await renderPage(empty, { aba: 'categorias' }), /Este circuito ainda não tem categorias\./)
})

test('the stages tab lists each stage with its link, weight and final criterion', async () => {
  const html = await renderPage(fixture(), { aba: 'etapas' })
  assert.match(html, new RegExp(`href="/eventos/${stageA}"`))
  assert.match(html, new RegExp(`href="/eventos/${stageFinal}"`))
  assert.match(html, /peso ×1</)
  assert.match(html, /peso ×2</)
  assert.match(html, /Grande final · Top 8/)
  assert.match(html, />Concluído</)
})

test('the categories tab counts athletes, shows the standing and links to each ranking', async () => {
  const html = await renderPage(fixture(), { aba: 'categorias' })
  assert.match(html, /Individual · 2 atletas no ranking/)
  assert.match(html, /Dupla · 0 atletas no ranking/)
  assert.equal((html.match(/Sua posição: /g) ?? []).length, 1)
  assert.match(html, /Sua posição: 2º, 180 pts/)
  assert.doesNotMatch(html, /duplas no ranking|inscritos|vagas/i)
  assert.match(html, new RegExp(`href="/eventos/circuitos/${circuitId}\\?categoria=${singles}"`))
  assert.match(html, new RegExp(`href="/eventos/circuitos/${circuitId}\\?categoria=${doubles}"`))
})

test('a finished season says so and calls the ranking the final classification', async () => {
  const html = await renderPage(fixture({ status: 'finished' }))
  assert.match(html, /Temporada encerrada/)
  assert.match(html, /aria-current="page"[^>]*>Classificação final</)
  assert.match(html, /Classificação final · Simples A/)
  assert.match(html, /Classificação final da temporada, individual\./)
  assert.doesNotMatch(html, /Muda a cada etapa concluída/)
})

test('an invalid id never reaches the database and a refused circuit is not found', async () => {
  const invalid = loadPage(() => fixture())
  await assert.rejects(invalid.page.default({ params: Promise.resolve({ id: 'circuitos' }), searchParams: Promise.resolve({}) }), /NEXT_NOT_FOUND/)
  assert.deepEqual(invalid.calls, [])
  const refused = loadPage(() => null)
  await assert.rejects(refused.page.default({ params: Promise.resolve({ id: circuitId }), searchParams: Promise.resolve({}) }), /NEXT_NOT_FOUND/)
  assert.deepEqual(refused.calls, [circuitId])
  assert.deepEqual(plain(await refused.page.generateMetadata({ params: Promise.resolve({ id: circuitId }) })), {})
})

test('getPublicCircuit calls the public RPC and turns every P0002 refusal into null', async () => {
  const responses = []
  const calls = []
  const server = loadTypescriptModule('src/modules/athlete-events/server.ts', {
    'server-only': {},
    react: { cache: callback => callback },
    '@/lib/supabase/server': {
      async createSupabaseServerClient() {
        return {
          async rpc(name, args) {
            calls.push({ name, args })
            return responses.shift()
          },
        }
      },
    },
  })
  responses.push({ data: fixture(), error: null })
  assert.equal((await server.getPublicCircuit(circuitId)).id, circuitId)
  assert.deepEqual(plain(calls[0]), { name: 'get_public_championship_circuit', args: { p_circuit_id: circuitId } })
  responses.push({ data: null, error: { code: 'P0002', message: 'Circuito não encontrado.' } })
  assert.equal(await server.getPublicCircuit(circuitId), null)
  responses.push({ data: null, error: null })
  assert.equal(await server.getPublicCircuit(circuitId), null)
  responses.push({ data: null, error: { code: '42501', message: 'permission denied' } })
  await assert.rejects(server.getPublicCircuit(circuitId))
})
