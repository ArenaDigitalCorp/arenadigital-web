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
  assert.deepEqual(result.draw.groups.map(group => [group.key, group.name, group.entries.length]), [['A', 'Todos contra todos', 5]])
  assert.equal(result.draw.matches.length, 10)
  assert.equal(Math.max(...result.draw.matches.map(match => match.round)), 5)
  assert.ok(result.draw.matches.every(match => match.stage === 'group' && match.group === 'A' && !match.next_winner))
  assert.equal(draw('round_robin', 45).draw.matches.length, 990)
  assert.deepEqual(draw('round_robin', 46), { ok: false, error: 'Todos contra todos aceita até 45 inscrições por categoria.' })
  assert.deepEqual(draw('round_robin', 5, { legs: 1 }), result)
  assert.deepEqual(draw('round_robin', 5, { legs: '2' }), result)
})

function pairOf(match) {
  return [match.entry_a, match.entry_b].sort().join('|')
}

test('return leg replays the first leg after it, with sides swapped', () => {
  for (const count of [2, 3, 4, 5, 32]) {
    const firstLeg = draw('round_robin', count, { legs: 1 })
    const result = draw('round_robin', count, { legs: 2 })
    assert.equal(result.ok, true, `${count}`)
    assert.deepEqual(result.draw.groups.map(group => [group.key, group.name, group.entries.length]), [['A', 'Pontos corridos (turno e returno)', count]])
    const rounds = Math.max(...firstLeg.draw.matches.map(match => match.round))
    const turno = result.draw.matches.filter(match => match.round <= rounds)
    const returno = result.draw.matches.filter(match => match.round > rounds)
    assert.deepEqual(turno, firstLeg.draw.matches, `${count}`)
    assert.equal(returno.length, turno.length, `${count}`)
    assert.equal(result.draw.matches.length, count * (count - 1), `${count}`)
    assert.equal(new Set(result.draw.matches.map(match => match.key)).size, result.draw.matches.length, `${count}`)
    for (const match of turno) {
      const mirror = returno.find(other => other.round === match.round + rounds && other.position === match.position)
      assert.deepEqual(
        [mirror.key, mirror.stage, mirror.group, mirror.entry_a, mirror.entry_b, mirror.next_winner],
        [`g1-r${match.round + rounds}-p${match.position}`, 'group', 'A', match.entry_b, match.entry_a, null],
        `${count}`,
      )
    }
    const pairs = new Map()
    for (const match of result.draw.matches) pairs.set(pairOf(match), [...(pairs.get(pairOf(match)) ?? []), match])
    assert.equal(pairs.size, count * (count - 1) / 2, `${count}`)
    assert.ok([...pairs.values()].every(([first, second]) => first.round <= rounds && second.round > rounds && first.entry_a === second.entry_b), `${count}`)
  }
  assert.equal(draw('round_robin', 32, { legs: 2 }).draw.matches.length, 992)
  assert.deepEqual(draw('round_robin', 33, { legs: 2 }), { ok: false, error: 'Pontos corridos (turno e returno) aceita até 32 inscrições por categoria.' })
  assert.deepEqual(draw('round_robin', 6, { legs: 2 }, 'op-7'), draw('round_robin', 6, { legs: 2 }, 'op-7'))
})

function leagueMatches(result, groupId = 'g-a') {
  return result.draw.matches.map((match, index) => ({
    id: match.key,
    number: index + 1,
    stage: match.stage,
    bracket: null,
    group_id: groupId,
    round: match.round,
    position: match.position,
    status: 'ready',
    entry_a: { id: match.entry_a, label: match.entry_a },
    entry_b: { id: match.entry_b, label: match.entry_b },
    source_a: null,
    source_b: null,
    next_winner: null,
    next_loser: null,
  }))
}

test('league labels name the leg only when the pair plays twice', () => {
  const twoLegs = leagueMatches(draw('round_robin', 4, { legs: 2 }))
  assert.deepEqual(
    twoLegs.map(match => competition.matchPhaseLabel(match, twoLegs)),
    [...[1, 1, 2, 2, 3, 3].map(round => `Turno · Rodada ${round}`), ...[4, 4, 5, 5, 6, 6].map(round => `Returno · Rodada ${round}`)],
  )
  const oneLeg = leagueMatches(draw('round_robin', 4))
  assert.deepEqual(oneLeg.map(match => competition.matchPhaseLabel(match, oneLeg)), ['Rodada 1', 'Rodada 1', 'Rodada 2', 'Rodada 2', 'Rodada 3', 'Rodada 3'])
  const groups = leagueMatches(draw('groups_knockout', 8, { group_size: 4, qualifiers_per_group: 2 }), 'g').filter(match => match.stage === 'group')
  assert.ok(groups.every(match => competition.matchPhaseLabel(match, groups) === `Rodada ${match.round}`))
  const reversed = [...twoLegs].reverse()
  assert.equal(competition.matchPhaseLabel(reversed[0], reversed), 'Returno · Rodada 6')
  assert.equal(competition.matchPhaseLabel(reversed.at(-1), reversed), 'Turno · Rodada 1')
})

test('league titles follow the legs, whatever name the draw stored', () => {
  const group = { name: 'Pontos corridos' }
  assert.equal(competition.groupTitle({ category: { format: 'round_robin', rules: rules() } }, group), 'Todos contra todos')
  assert.equal(competition.groupTitle({ category: { format: 'round_robin', rules: rules({ legs: 1 }) } }, group), 'Todos contra todos')
  assert.equal(competition.groupTitle({ category: { format: 'round_robin', rules: rules({ legs: 2 }) } }, group), 'Pontos corridos (turno e returno)')
  assert.equal(competition.groupTitle({ category: { format: 'round_robin', rules: null } }, group), 'Todos contra todos')
  assert.equal(competition.groupTitle({ category: { format: 'groups_knockout', rules: rules({ legs: 2 }) } }, { name: 'Grupo B' }), 'Grupo B')
  const matches = leagueMatches(draw('round_robin', 3, { legs: 2 }))
  const exported = competition.competitionCsv({
    category: { name: 'Liga', format: 'round_robin', rules: rules({ legs: 2 }) },
    championship: { name: 'Copa' },
    groups: [{ id: 'g-a', name: 'Pontos corridos (turno e returno)' }],
    matches,
  })
  const rows = exported.trim().split(/\r?\n/).slice(1).map(line => line.split(';').slice(1, 4))
  assert.deepEqual(rows.map(row => row.join(' / ')), [
    'Grupos / Pontos corridos (turno e returno) / Turno · Rodada 1',
    'Grupos / Pontos corridos (turno e returno) / Turno · Rodada 2',
    'Grupos / Pontos corridos (turno e returno) / Turno · Rodada 3',
    'Grupos / Pontos corridos (turno e returno) / Returno · Rodada 4',
    'Grupos / Pontos corridos (turno e returno) / Returno · Rodada 5',
    'Grupos / Pontos corridos (turno e returno) / Returno · Rodada 6',
  ])
  const legacy = competition.competitionCsv({
    category: { name: 'Liga', format: 'round_robin', rules: rules() },
    championship: { name: 'Copa' },
    groups: [{ id: 'g-a', name: 'Pontos corridos' }],
    matches: leagueMatches(draw('round_robin', 3)),
  })
  assert.deepEqual(legacy.trim().split(/\r?\n/).slice(1).map(line => line.split(';').slice(2, 4).join(' / ')), [
    'Todos contra todos / Rodada 1',
    'Todos contra todos / Rodada 2',
    'Todos contra todos / Rodada 3',
  ])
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
  assert.equal(competition.slotLabel(third, 'a', matches), 'Sem adversário')
  assert.equal(competition.slotLabel(third, 'b', matches), 'Perdedor do jogo 2')
  assert.deepEqual(matches.map(item => competition.matchPhaseLabel(item, matches)), ['Semifinal', 'Semifinal', 'Final', 'Disputa de 3º lugar'])
  assert.equal(competition.resultLabel(semi1), '6-2')
  assert.equal(competition.winnerLabel(semi1), 'Ana / Bia')
  assert.equal(competition.categoryLocked({ draw_status: 'pending' }), false)
  assert.equal(competition.categoryLocked({ draw_status: 'drawn' }), true)
  const exported = competition.competitionCsv({ category: { name: 'Masculino A' }, championship: { name: 'Copa' }, groups: [], matches })
  assert.equal(exported.split('\r\n')[1], 'Masculino A;Mata-mata;;Semifinal;1;Ana / Bia;Sem adversário;Encerrada;6-2;Ana / Bia')
  assert.equal(competition.competitionCsvFileName({ category: { name: 'Masculino A' }, championship: { name: 'Copa Verão' } }), 'chave-copa-verao-masculino-a.csv')
})

function secondChanceDraw(format, count, seed = 'op-1', seeded = false) {
  const result = draw(format, count, {}, seed, seeded)
  assert.equal(result.ok, true, `${format} ${count}`)
  return result.draw.matches
}

function assertSecondChanceShape(format, count) {
  const matches = secondChanceDraw(format, count)
  const size = formats.bracketSize(count)
  const mainRounds = Math.log2(size)
  assert.equal(matches.length, format === 'repechage' ? (3 * size) / 2 - 1 : 2 * size - 2)
  const byKey = new Map(matches.map(match => [match.key, match]))
  assert.equal(byKey.size, matches.length)
  assert.equal(new Set(matches.map(match => `${match.bracket}:${match.round}:${match.position}`)).size, matches.length)
  assert.deepEqual(matches.filter(match => !match.next_winner).map(match => match.key), [generator.GRAND_FINAL_KEY])
  assert.deepEqual(matches.filter(match => match.bracket === 'final').map(match => match.key), [generator.GRAND_FINAL_KEY])
  assert.equal(byKey.get(generator.GRAND_FINAL_KEY).round, format === 'repechage' ? mainRounds + 1 : 2 * mainRounds)
  const firstRound = matches.filter(match => match.bracket === 'main' && match.round === 1)
  const placed = firstRound.flatMap(match => [match.entry_a, match.entry_b]).filter(Boolean)
  assert.equal(placed.length, count)
  assert.equal(new Set(placed).size, count)
  const feeders = new Map()
  for (const match of matches) {
    assert.equal(match.stage, 'knockout')
    assert.equal(match.group, null)
    assert.equal(match.source_a, null)
    assert.equal(match.source_b, null)
    if (match.bracket === 'main' && match.round === 1) assert.ok(match.entry_a || match.entry_b, `${match.key} has an entry`)
    else assert.deepEqual([match.entry_a, match.entry_b], [null, null], `${match.key} starts empty`)
    if (match.next_winner) {
      const target = byKey.get(match.next_winner.match)
      const sameBracket = target.bracket === match.bracket && target.round === match.round + 1
      const toFinal = target.bracket === 'final' && target.round > match.round && match.next_winner.slot === (match.bracket === 'main' ? 'a' : 'b')
      assert.ok(sameBracket || toFinal, `${match.key} winner flow`)
    }
    assert.equal(Boolean(match.next_loser), match.bracket === 'main' && (format === 'double_elimination' || match.round === 1), `${match.key} loser flow`)
    if (match.next_loser) {
      const target = byKey.get(match.next_loser.match)
      assert.equal(target.bracket, 'lower')
      assert.equal(target.round, Math.max(2, 2 * match.round - 1))
    }
    for (const pointer of [match.next_winner, match.next_loser].filter(Boolean)) {
      const slotKey = `${pointer.match}:${pointer.slot}`
      assert.equal(feeders.has(slotKey), false, `single feeder for ${slotKey}`)
      feeders.set(slotKey, match.key)
    }
  }
  for (const match of matches.filter(item => item.round > 1)) {
    assert.ok(feeders.has(`${match.key}:a`) && feeders.has(`${match.key}:b`), `feeders for ${match.key}`)
  }
}

test('repechage and double elimination keep the bracket flow the database checks from 4 to 512 entries', () => {
  for (let count = 4; count <= 512; count++) {
    assertSecondChanceShape('repechage', count)
    assertSecondChanceShape('double_elimination', count)
  }
})

test('the main bracket of the new formats is the single elimination draw for the same entries', () => {
  for (const count of [4, 5, 9, 16, 37]) {
    for (const seeded of [false, true]) {
      const single = draw('single_elimination', count, {}, 'op-7', seeded).draw.matches
      for (const format of ['repechage', 'double_elimination']) {
        const main = secondChanceDraw(format, count, 'op-7', seeded).filter(match => match.bracket === 'main')
        const strip = ({ key, round, position, entry_a, entry_b }) => ({ key, round, position, entry_a, entry_b })
        assert.deepEqual(main.map(strip), single.map(strip))
        const finalKey = formats.eliminationKey(Math.log2(formats.bracketSize(count)), 1)
        assert.deepEqual(main.find(match => match.key === finalKey).next_winner, { match: generator.GRAND_FINAL_KEY, slot: 'a' })
      }
    }
  }
})

test('double elimination drops losers where they cannot meet a first-round rival again before the lower final', () => {
  for (const size of [8, 16, 64, 512]) {
    const matches = secondChanceDraw('double_elimination', size)
    const byKey = new Map(matches.map(match => [match.key, match]))
    const reach = new Map()
    const origins = key => {
      if (reach.has(key)) return reach.get(key)
      const match = byKey.get(key)
      const found = new Set(match.bracket === 'main' && match.round === 1 ? [match.position] : [])
      for (const feeder of matches) {
        if (feeder.next_winner?.match === key || feeder.next_loser?.match === key) for (const origin of origins(feeder.key)) found.add(origin)
      }
      reach.set(key, found)
      return found
    }
    const repeated = matches
      .filter(match => match.bracket === 'main' && match.round > 1)
      .filter(match => {
        const other = matches.find(feeder => feeder.next_winner?.match === match.next_loser.match)
        const mine = origins(match.key)
        return [...origins(other.key)].some(origin => mine.has(origin))
      })
      .map(match => match.key)
    assert.deepEqual(repeated, [formats.eliminationKey(Math.log2(size), 1)])
  }
})

test('the new formats need 4 to 512 entries and leave the direct-advance notice to the screen', () => {
  for (const format of ['repechage', 'double_elimination']) {
    assert.deepEqual(draw(format, 3), { ok: false, error: 'Neste formato, a chave precisa de pelo menos 4 inscrições confirmadas.' })
    assert.deepEqual(draw(format, 513), { ok: false, error: 'Neste formato, a chave aceita até 512 inscrições confirmadas.' })
    assert.deepEqual(draw(format, 5).warnings, [])
  }
  assert.equal(secondChanceDraw('double_elimination', 512).length, 1022)
  assert.equal(rulesModule.secondChanceByeNotice('repechage', 0), null)
  assert.equal(
    rulesModule.secondChanceByeNotice('repechage', 3),
    '3 inscrições avançam direto para a 2ª rodada da chave principal, sem jogo na 1ª. A repescagem só recebe quem perde na 1ª rodada; quem avança direto e perde depois não tem segunda chance.',
  )
  assert.equal(rulesModule.secondChanceByeNotice('double_elimination', 1), '1 inscrição avança direto para a 2ª rodada da chave principal, sem jogo na 1ª.')
  assert.equal(rulesModule.isSecondChanceFormat('single_elimination'), false)
})

function competitionMatches(format, count) {
  const generated = secondChanceDraw(format, count)
  const byes = new Set(generated.filter(item => item.round === 1 && !(item.entry_a && item.entry_b)).map(item => item.key))
  const fedOnlyByByes = key => {
    const feeders = generated.filter(item => item.next_loser?.match === key)
    return feeders.length === 2 && feeders.every(item => byes.has(item.key))
  }
  return generated.map((item, index) => match({
    id: item.key,
    number: index + 1,
    bracket: item.bracket,
    round: item.round,
    position: item.position,
    entry_a: item.entry_a ? { id: item.entry_a, label: item.entry_a } : null,
    entry_b: item.entry_b ? { id: item.entry_b, label: item.entry_b } : null,
    status: item.entry_a && item.entry_b ? 'ready' : byes.has(item.key) || fedOnlyByByes(item.key) ? 'bye' : 'waiting',
    next_winner: item.next_winner && { match_id: item.next_winner.match, slot: item.next_winner.slot },
    next_loser: item.next_loser && { match_id: item.next_loser.match, slot: item.next_loser.slot },
  }))
}

test('second-chance labels name the main bracket, the repechage rounds and the grand final', () => {
  const double = competitionMatches('double_elimination', 4)
  assert.deepEqual(
    double.map(item => [item.id, competition.matchPhaseLabel(item, double)]),
    [
      ['k1-1', 'Chave principal · Semifinal'],
      ['k1-2', 'Chave principal · Semifinal'],
      ['k2-1', 'Chave principal · Final'],
      ['l2-1', 'Repescagem · 1ª rodada'],
      ['l3-1', 'Repescagem · Final'],
      ['gf', 'Grande final'],
    ],
  )
  assert.equal(competition.thirdPlaceMatchIds(double).size, 0)
  assert.equal(competition.slotLabel(double.find(item => item.id === 'l3-1'), 'a', double), 'Perdedor do jogo 3')
  assert.equal(competition.slotLabel(double.find(item => item.id === 'gf'), 'b', double), 'Vencedor do jogo 5')
  const repechage = competitionMatches('repechage', 5)
  const labels = new Map(repechage.map(item => [item.id, competition.matchPhaseLabel(item, repechage)]))
  assert.equal(labels.get('k1-1'), 'Chave principal · Quartas de final')
  assert.equal(labels.get('l2-2'), 'Repescagem · 1ª rodada')
  assert.equal(labels.get('l3-1'), 'Repescagem · Final')
  assert.equal(competition.directAdvanceCount(repechage), 3)
  const emptyLower = repechage.find(item => item.id === 'l2-2')
  assert.deepEqual([competition.slotLabel(emptyLower, 'a', repechage), competition.slotLabel(emptyLower, 'b', repechage)], ['Sem adversário', 'Sem adversário'])
  assert.equal(emptyLower.status, 'bye')
  assert.deepEqual([competition.matchStatusLabel(emptyLower), competition.resultLabel(emptyLower)], ['Sem jogo', 'Sem jogo'])
  const directAdvance = repechage.find(item => item.status === 'bye' && item.entry_a)
  assert.deepEqual([competition.matchStatusLabel(directAdvance), competition.resultLabel(directAdvance)], ['Avanço direto', 'Avanço direto'])
  assert.equal(competition.matchStatusLabel(match({ status: 'walkover', outcome: 'double_walkover' })), 'W.O. duplo')
  const exported = competition.competitionCsv({ category: { name: 'Dupla' }, championship: { name: 'Copa' }, groups: [], matches: double })
  assert.deepEqual(exported.split('\r\n').slice(1, -1).map(line => line.split(';').slice(1, 4).join(';')), [
    'Chave principal;;Chave principal · Semifinal',
    'Chave principal;;Chave principal · Semifinal',
    'Chave principal;;Chave principal · Final',
    'Repescagem;;Repescagem · 1ª rodada',
    'Repescagem;;Repescagem · Final',
    'Grande final;;Grande final',
  ])
})

test('single elimination keeps its labels and third place when matches carry no bracket', () => {
  const semi = match({ id: 's1', next_winner: { match_id: 'f', slot: 'a' }, next_loser: { match_id: 't', slot: 'a' } })
  const legacy = [semi, match({ id: 'f', number: 2, round: 2 }), match({ id: 't', number: 3, round: 2, position: 2 })]
  assert.deepEqual(legacy.map(item => competition.matchPhaseLabel(item, legacy)), ['Semifinal', 'Final', 'Disputa de 3º lugar'])
  const tagged = legacy.map(item => ({ ...item, bracket: 'main' }))
  assert.deepEqual(tagged.map(item => competition.matchPhaseLabel(item, tagged)), ['Semifinal', 'Final', 'Disputa de 3º lugar'])
  assert.equal(competition.hasSecondChance(tagged), false)
})

test('a podium without a champion labels both finalists as second place', () => {
  const doubleWalkover = [{ place: 2 }, { place: 2 }, { place: 3 }]
  assert.equal(competition.podiumWithoutChampion(doubleWalkover), true)
  assert.deepEqual(doubleWalkover.map(item => competition.podiumPlaceLabel(item.place, true)), ['2º lugar', '2º lugar', '3º lugar'])
  assert.equal(competition.NO_CHAMPION_NOTE, 'Sem campeão: W.O. duplo na final.')
  const decided = [{ place: 1 }, { place: 2 }, { place: 3 }]
  assert.equal(competition.podiumWithoutChampion(decided), false)
  assert.deepEqual(decided.map(item => competition.podiumPlaceLabel(item.place, false)), ['Campeão', 'Vice-campeão', '3º lugar'])
  assert.equal(competition.podiumWithoutChampion([{ place: 3 }]), false)
  assert.equal(competition.podiumWithoutChampion([{ place: 1 }]), false)
  assert.equal(competition.podiumWithoutChampion([]), false)
  assert.equal(competition.podiumWithoutChampion(null), false)
})
