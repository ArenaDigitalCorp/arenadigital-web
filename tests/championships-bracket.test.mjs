import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const formats = loadTypescriptModule('src/modules/championships/bracket/formats.ts')
const random = loadTypescriptModule('src/modules/championships/bracket/random.ts')
const generator = loadTypescriptModule('src/modules/championships/bracket/generate.ts')
const score = loadTypescriptModule('src/modules/championships/bracket/score.ts')
const csv = loadTypescriptModule('src/modules/championships/bracket/csv.ts')
const rulesModule = loadTypescriptModule('src/modules/championships/bracket/rules.ts')
const competition = loadTypescriptModule('src/modules/championships/competition.ts')

const plain = value => JSON.parse(JSON.stringify(value))

function rules(overrides = {}) {
  return {
    sets_to_win: 1,
    games_per_set: 6,
    win_by: 2,
    set_cap: 7,
    decider: 'set',
    decider_points: 10,
    points_win: 3,
    points_loss: 0,
    tiebreakers: ['head_to_head', 'set_diff', 'game_diff', 'games_won'],
    ...overrides,
  }
}

function entries(count, seeded = false) {
  return Array.from({ length: count }, (_, index) => ({
    id: `e${String(index + 1).padStart(3, '0')}`,
    seed: seeded ? index + 1 : null,
  }))
}

function draw(format, count, ruleOverrides = {}, seed = 'op-1', seeded = false) {
  return plain(generator.generateDraw({ format, rules: rules(ruleOverrides), entries: entries(count, seeded), seed }))
}

function knockout(result) {
  return result.draw.matches.filter(match => match.stage === 'knockout')
}

function assertPointers(matches) {
  const byKey = new Map(matches.map(match => [match.key, match]))
  const feeders = new Map()
  for (const match of matches) {
    for (const pointer of [match.next_winner, match.next_loser].filter(Boolean)) {
      const target = byKey.get(pointer.match)
      assert.ok(target, `pointer to ${pointer.match}`)
      assert.equal(target.stage, 'knockout')
      assert.equal(target.round, match.round + 1)
      const slotKey = `${pointer.match}:${pointer.slot}`
      assert.equal(feeders.has(slotKey), false, `single feeder for ${slotKey}`)
      feeders.set(slotKey, match.key)
    }
  }
  for (const match of matches.filter(item => item.stage === 'knockout' && item.round > 1)) {
    assert.ok(feeders.has(`${match.key}:a`) && feeders.has(`${match.key}:b`), `feeders for ${match.key}`)
  }
}

test('ported seed order matches the GTMS oracle table and bracket sizes', () => {
  assert.deepEqual(plain(formats.seedOrder(8)), [1, 8, 4, 5, 2, 7, 3, 6])
  assert.deepEqual(plain(formats.seedOrder(16)), [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11])
  assert.deepEqual([1, 2, 3, 5, 8, 9, 33].map(formats.bracketSize), [2, 2, 4, 8, 8, 16, 64])
})

test('round robin rounds pair everyone once with the circle method', () => {
  for (const count of [2, 3, 4, 5, 8, 9]) {
    const ids = Array.from({ length: count }, (_, index) => `t${index}`)
    const rounds = plain(formats.roundRobinRounds(ids))
    assert.equal(rounds.length, count % 2 ? count : count - 1)
    const pairs = new Set()
    for (const round of rounds) {
      const seen = new Set()
      for (const [a, b] of round) {
        assert.notEqual(a, b)
        assert.equal(seen.has(a) || seen.has(b), false)
        seen.add(a)
        seen.add(b)
        pairs.add([a, b].sort().join('|'))
      }
    }
    assert.equal(pairs.size, (count * (count - 1)) / 2)
  }
})

test('seeded shuffle is deterministic per operation id', () => {
  const items = Array.from({ length: 12 }, (_, index) => index)
  assert.deepEqual(plain(random.seededShuffle(items, 'abc')), plain(random.seededShuffle(items, 'abc')))
  assert.notDeepEqual(plain(random.seededShuffle(items, 'abc')), plain(random.seededShuffle(items, 'abd')))
  assert.deepEqual(plain(random.seededShuffle(items, 'abc')).sort((a, b) => a - b), items)
})

test('P1 single elimination from 2 to 64 entries keeps byes, halves and pointers consistent', () => {
  for (const thirdPlace of [false, true]) {
    for (let count = 2; count <= 64; count++) {
      const result = draw('single_elimination', count, { third_place: thirdPlace }, `p1-${count}`, true)
      assert.equal(result.ok, true)
      const matches = knockout(result)
      const size = formats.bracketSize(count)
      const rounds = Math.log2(size)
      const hasThird = thirdPlace && rounds >= 2
      assert.equal(result.draw.groups.length, 0)
      assert.equal(matches.length, size - 1 + (hasThird ? 1 : 0))
      const firstRound = matches.filter(match => match.round === 1 && match.key !== generator.THIRD_PLACE_KEY)
      const placed = firstRound.flatMap(match => [match.entry_a, match.entry_b]).filter(Boolean)
      assert.equal(placed.length, count)
      assert.equal(new Set(placed).size, count)
      assert.ok(firstRound.every(match => match.entry_a || match.entry_b), 'no bye against bye')
      const byes = firstRound.filter(match => !match.entry_a || !match.entry_b)
      assert.equal(byes.length, size - count)
      assert.equal(firstRound.length - byes.length + (size / 2 - 1), count - 1)
      const byeSeeds = byes.map(match => Number((match.entry_a ?? match.entry_b).slice(1))).sort((a, b) => a - b)
      assert.deepEqual(byeSeeds, Array.from({ length: size - count }, (_, index) => index + 1))
      if (count > 2) {
        const half = size / 4
        const positionOf = id => firstRound.find(match => match.entry_a === id || match.entry_b === id).position
        assert.ok(positionOf('e001') <= half && positionOf('e002') > half, 'seeds 1 and 2 meet only in the final')
      }
      assert.ok(matches.every(match => match.source_a === null && match.source_b === null))
      assertPointers(matches)
      const third = matches.find(match => match.key === generator.THIRD_PLACE_KEY)
      assert.equal(Boolean(third), hasThird)
      if (hasThird) {
        assert.deepEqual([third.round, third.position], [rounds, 2])
        const semis = matches.filter(match => match.next_loser)
        assert.deepEqual(semis.map(match => [match.round, match.next_loser.slot]).sort(), [[rounds - 1, 'a'], [rounds - 1, 'b']])
      }
      assert.equal(matches.filter(match => !match.next_winner).length, hasThird ? 2 : 1)
    }
  }
})

test('single elimination with three entries and third place feeds the bye loser slot', () => {
  const result = draw('single_elimination', 3, { third_place: true })
  assert.equal(result.ok, true)
  const third = knockout(result).find(match => match.key === '3p')
  assert.deepEqual([third.round, third.position], [2, 2])
  assert.deepEqual(result.warnings, ['1 vaga avança direto na primeira rodada do mata-mata.'])
})

test('draw is deterministic for the same operation and entries', () => {
  assert.deepEqual(draw('groups_knockout', 13, { group_size: 4, qualifiers_per_group: 2, third_place: true }, 'same'), draw('groups_knockout', 13, { group_size: 4, qualifiers_per_group: 2, third_place: true }, 'same'))
  assert.notDeepEqual(draw('single_elimination', 8, {}, 'one'), draw('single_elimination', 8, {}, 'two'))
})

test('P2 ten entries in groups of four make 4/3/3 groups without same-group first-round crossings', () => {
  const result = draw('groups_knockout', 10, { group_size: 4, qualifiers_per_group: 2, third_place: false })
  assert.equal(result.ok, true)
  assert.deepEqual(result.draw.groups.map(group => [group.key, group.name, group.entries.length]), [['A', 'Grupo A', 4], ['B', 'Grupo B', 3], ['C', 'Grupo C', 3]])
  assert.ok(result.warnings.includes('Os grupos ficaram com tamanhos diferentes (4, 3, 3).'))
  const groupMatches = result.draw.matches.filter(match => match.stage === 'group')
  assert.equal(groupMatches.length, 6 + 3 + 3)
  const matches = knockout(result)
  const firstRound = matches.filter(match => match.round === 1)
  assert.ok(firstRound.every(match => match.entry_a === null && match.entry_b === null))
  const sources = firstRound.flatMap(match => [match.source_a, match.source_b]).filter(Boolean)
  assert.deepEqual(sources.map(source => `${source.group}${source.rank}`).sort(), ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])
  assert.ok(firstRound.every(match => !(match.source_a && match.source_b && match.source_a.group === match.source_b.group)))
  const byes = firstRound.filter(match => !match.source_a || !match.source_b).map(match => match.source_a ?? match.source_b)
  assert.ok(byes.every(source => source.rank === 1))
  assertPointers(matches)
})

test('a single group feeding the knockout does not warn about same-group crossings', () => {
  const result = draw('groups_knockout', 4, { group_size: 4, qualifiers_per_group: 2, third_place: false })
  assert.equal(result.ok, true)
  assert.equal(result.draw.groups.length, 1)
  assert.deepEqual(result.warnings, [])
  const final = knockout(result)
  assert.deepEqual(final.map(match => [match.source_a, match.source_b]), [[{ group: 'A', rank: 1 }, { group: 'A', rank: 2 }]])
})

test('P2 control: plain interleaved crossing of 3 groups x 2 pairs C1 against C2', () => {
  const sources = ['A', 'B', 'C'].map(group => ({ group, rank: 1 })).concat(['A', 'B', 'C'].map(group => ({ group, rank: 2 })))
  const naive = formats.singleElimination(sources)
  assert.equal(generator.firstRoundConflicts(naive), 1)
  const pair = plain(naive).find(match => match.slotA && match.slotB && match.slotA.group === match.slotB.group)
  assert.deepEqual([pair.slotA, pair.slotB], [{ group: 'C', rank: 1 }, { group: 'C', rank: 2 }])
})

test('groups knockout sweep respects group sizes, coverage and crossings', () => {
  for (let count = 3; count <= 40; count++) {
    for (const groupSize of [3, 4, 5, 6]) {
      for (let qualifiers = 1; qualifiers < groupSize; qualifiers++) {
        const result = draw('groups_knockout', count, { group_size: groupSize, qualifiers_per_group: qualifiers, third_place: count % 2 === 0 }, `gk-${count}-${groupSize}-${qualifiers}`)
        const groupCount = Math.ceil(count / groupSize)
        const feasible = Math.floor(count / groupCount) >= Math.max(2, qualifiers) && groupCount * qualifiers >= 2
        assert.equal(result.ok, feasible, `${count}/${groupSize}/${qualifiers}`)
        if (!result.ok) continue
        const placed = result.draw.groups.flatMap(group => group.entries)
        assert.equal(new Set(placed).size, count)
        for (const group of result.draw.groups) {
          assert.ok(group.entries.length >= Math.max(2, qualifiers) && group.entries.length <= groupSize)
          const pairs = result.draw.matches.filter(match => match.group === group.key)
          assert.equal(pairs.length, (group.entries.length * (group.entries.length - 1)) / 2)
        }
        const firstRound = knockout(result).filter(match => match.round === 1)
        const sources = firstRound.flatMap(match => [match.source_a, match.source_b]).filter(Boolean)
        assert.equal(sources.length, groupCount * qualifiers)
        if (groupCount > 1) {
          assert.ok(firstRound.every(match => !(match.source_a && match.source_b && match.source_a.group === match.source_b.group)), `${count}/${groupSize}/${qualifiers}`)
        }
        assertPointers(knockout(result))
      }
    }
  }
})

test('round robin uses one group and the circle-method rounds', () => {
  const result = draw('round_robin', 5)
  assert.equal(result.ok, true)
  assert.deepEqual(result.draw.groups.map(group => [group.key, group.name, group.entries.length]), [['A', 'Pontos corridos', 5]])
  assert.equal(result.draw.matches.length, 10)
  assert.equal(Math.max(...result.draw.matches.map(match => match.round)), 5)
  assert.ok(result.draw.matches.every(match => match.stage === 'group' && match.group === 'A' && !match.next_winner))
  assert.equal(draw('round_robin', 45).draw.matches.length, 990)
  assert.deepEqual(draw('round_robin', 46), { ok: false, error: 'Pontos corridos aceita até 45 inscrições por categoria.' })
})

test('generator refuses impossible draws before calling the database', () => {
  assert.deepEqual(draw('single_elimination', 1), { ok: false, error: 'A chave precisa de pelo menos 2 inscrições confirmadas.' })
  assert.deepEqual(plain(generator.generateDraw({ format: 'single_elimination', rules: null, entries: entries(4), seed: 'x' })), { ok: false, error: 'As regras da categoria estão inválidas. Revise o formato antes de gerar a chave.' })
  assert.deepEqual(draw('groups_knockout', 5, { group_size: 4, qualifiers_per_group: 3 }), { ok: false, error: 'Com 5 inscrições, algum grupo ficaria com menos de 3 participantes. Ajuste o tamanho do grupo ou os classificados.' })
  assert.deepEqual(draw('groups_knockout', 3, { group_size: 4, qualifiers_per_group: 1 }), { ok: false, error: 'Com um único grupo, classifique pelo menos 2 para formar o mata-mata.' })
  assert.equal(draw('single_elimination', 1024, { third_place: true }).ok, true)
  assert.deepEqual(draw('groups_knockout', 200, { group_size: 16, qualifiers_per_group: 2 }), { ok: false, error: 'A chave passaria de 1024 jogos. Revise o formato da categoria.' })
})

test('group letters continue after Z', () => {
  assert.deepEqual([0, 25, 26, 27, 255].map(generator.groupLetter), ['A', 'Z', 'AA', 'AB', 'IV'])
})

test('score validation mirrors championship_score', () => {
  const oneSet = rules()
  const valid = (r, sets) => plain(score.validateScore(r, sets)).ok
  assert.equal(valid(oneSet, [[6, 4]]), true)
  assert.equal(valid(oneSet, [[6, 5]]), false)
  assert.equal(valid(oneSet, [[7, 5]]), true)
  assert.equal(valid(oneSet, [[7, 6]]), true)
  assert.equal(valid(oneSet, [[8, 6]]), false)
  assert.equal(valid(oneSet, [[5, 3]]), false)
  assert.equal(valid(oneSet, [[6, 6]]), false)
  assert.equal(valid(oneSet, [[6, 4], [6, 2]]), false)
  assert.equal(valid(rules({ set_cap: null }), [[9, 7]]), true)
  assert.equal(valid(rules({ win_by: 1, set_cap: null }), [[6, 5]]), true)
  assert.equal(valid(rules({ win_by: 1, set_cap: null }), [[7, 5]]), false)
  const bestOfThree = rules({ sets_to_win: 2 })
  assert.deepEqual(plain(score.validateScore(bestOfThree, [[6, 4], [4, 6], [7, 5]])), {
    ok: true,
    score: { sets: [[6, 4], [4, 6], [7, 5]], sets_a: 2, sets_b: 1, games_a: 17, games_b: 15, winner_slot: 'a' },
  })
  assert.equal(valid(bestOfThree, [[6, 4], [6, 4], [6, 4]]), false)
  assert.equal(valid(bestOfThree, [[6, 4], [4, 6]]), false)
  const superTiebreak = rules({ sets_to_win: 2, decider: 'super_tiebreak' })
  assert.deepEqual(plain(score.validateScore(superTiebreak, [[4, 6], [6, 3], [10, 8]])).score, { sets: [[4, 6], [6, 3], [10, 8]], sets_a: 2, sets_b: 1, games_a: 11, games_b: 9, winner_slot: 'a' })
  assert.equal(valid(superTiebreak, [[4, 6], [6, 3], [10, 9]]), false)
  assert.equal(valid(superTiebreak, [[4, 6], [6, 3], [12, 10]]), true)
  assert.equal(valid(superTiebreak, [[4, 6], [6, 3], [11, 8]]), false)
  assert.equal(valid(superTiebreak, [[10, 8], [6, 3]]), false)
  assert.equal(score.formatScore([[6, 4], [3, 6]]), '6-4 3-6')
})

test('scoring presets map to format config and back', () => {
  assert.deepEqual(plain(rulesModule.scoringConfigFor('one_set')), { sets_to_win: 1, decider: 'set' })
  assert.deepEqual(plain(rulesModule.scoringConfigFor('best_of_three_super_tiebreak')), { sets_to_win: 2, decider: 'super_tiebreak' })
  assert.equal(rulesModule.scoringPresetFrom({ sets_to_win: 2, decider: 'super_tiebreak' }), 'best_of_three_super_tiebreak')
  assert.equal(rulesModule.scoringPresetFrom({}), 'one_set')
  assert.equal(rulesModule.describeScoring(rules({ sets_to_win: 2, decider: 'super_tiebreak' })), 'Melhor de 3 sets de 6 games, super tie-break de 10 no decisivo')
})

test('csv uses semicolons, BOM and neutralizes formulas', () => {
  const text = csv.toCsv(['Lado A', 'Lado B'], [['=HYPERLINK("x")', 'Ana; Bia'], ['-1', null], ['+5', '@x']])
  assert.equal(text.startsWith('﻿'), true)
  assert.equal(text, '﻿Lado A;Lado B\r\n"\'=HYPERLINK(""x"")";"Ana; Bia"\r\n\'-1;\r\n\'+5;\'@x\r\n')
})

function match(overrides) {
  return {
    id: 'm', number: 1, stage: 'knockout', group_id: null, round: 1, position: 1, status: 'waiting', outcome: null,
    winner_slot: null, score: null, decided_at: null, revision: 1, entry_a: null, entry_b: null, source_a: null,
    source_b: null, next_winner: null, next_loser: null, ...overrides,
  }
}

test('competition labels describe sources, feeders, phases and the csv export', () => {
  const semi1 = match({ id: 's1', number: 1, entry_a: { id: 'x', label: 'Ana / Bia' }, source_b: null, status: 'completed', outcome: 'played', winner_slot: 'a', score: { sets: [[6, 2]] }, next_winner: { match_id: 'f', slot: 'a' }, next_loser: { match_id: 't', slot: 'a' } })
  const semi2 = match({ id: 's2', number: 2, position: 2, source_a: { group_id: 'g', group_name: 'Grupo A', rank: 1 }, next_winner: { match_id: 'f', slot: 'b' }, next_loser: { match_id: 't', slot: 'b' } })
  const final = match({ id: 'f', number: 3, round: 2 })
  const third = match({ id: 't', number: 4, round: 2, position: 2 })
  const matches = [semi1, semi2, final, third]
  assert.equal(competition.slotLabel(semi2, 'a', matches), '1º do Grupo A')
  assert.equal(competition.slotLabel(semi2, 'b', matches), 'Sem adversário')
  assert.equal(competition.slotLabel(final, 'b', matches), 'Vencedor do jogo 2')
  assert.equal(competition.slotLabel(third, 'a', matches), 'Perdedor do jogo 1')
  assert.deepEqual(matches.map(item => competition.matchPhaseLabel(item, matches)), ['Semifinal', 'Semifinal', 'Final', 'Disputa de 3º lugar'])
  assert.equal(competition.resultLabel(semi1), '6-2')
  assert.equal(competition.winnerLabel(semi1), 'Ana / Bia')
  assert.equal(competition.categoryLocked({ draw_status: 'pending' }), false)
  assert.equal(competition.categoryLocked({ draw_status: 'drawn' }), true)
  const exported = competition.competitionCsv({ category: { name: 'Masculino A' }, championship: { name: 'Copa' }, groups: [], matches })
  assert.equal(exported.split('\r\n')[1], 'Masculino A;Mata-mata;;Semifinal;1;Ana / Bia;Sem adversário;Encerrada;6-2;Ana / Bia')
  assert.equal(competition.competitionCsvFileName({ category: { name: 'Masculino A' }, championship: { name: 'Copa Verão' } }), 'chave-copa-verao-masculino-a.csv')
})
