import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const schedule = loadTypescriptModule('src/modules/championships/schedule.ts')

const plain = value => JSON.parse(JSON.stringify(value))
const DAY = '2027-02-20'
const at = clock => `${DAY}T${clock}:00-03:00`
const iso = clock => new Date(at(clock)).toISOString()

function match(id, overrides = {}) {
  return {
    id,
    category_id: 'cat-a',
    category_name: 'Masculino A',
    number: Number(id.replace(/\D/g, '')) || 1,
    stage: 'knockout',
    round: 1,
    position: 1,
    group_name: null,
    status: 'ready',
    third_place: false,
    entry_a: null,
    entry_b: null,
    athlete_ids: [],
    court_id: null,
    scheduled_at: null,
    ...overrides,
  }
}

function window(courtId, from, to, overrides = {}) {
  return {
    id: `w-${courtId}-${from}`,
    booking_id: `b-${courtId}-${from}`,
    court_id: courtId,
    starts_at: iso(from),
    ends_at: iso(to),
    booking_status: 'confirmed',
    active: true,
    created_at: iso('07:00'),
    ...overrides,
  }
}

function baseSchedule(overrides = {}) {
  return {
    championship: {
      id: 'champ',
      arena_id: 'arena',
      name: 'Aberto',
      status: 'published',
      revision: 3,
      starts_at: at('08:00'),
      ends_at: '2027-02-21T18:00:00-03:00',
      location_kind: 'arena',
      match_minutes: 40,
      interval_minutes: 10,
      tolerance_minutes: 15,
    },
    courts: [
      { id: 'c1', name: 'Quadra 1', active: true },
      { id: 'c2', name: 'Quadra 2', active: true },
      { id: 'c3', name: 'Quadra 3', active: true },
    ],
    windows: [],
    matches: [],
    ...overrides,
  }
}

const clockOf = value => schedule.formatClock(schedule.localMinutes(value))

test('local days and minutes use the São Paulo calendar regardless of UTC', () => {
  assert.equal(schedule.localDay('2027-02-20T02:30:00Z'), '2027-02-19')
  assert.equal(schedule.localMinutes('2027-02-20T02:30:00Z'), 23 * 60 + 30)
  assert.equal(new Date(schedule.instantAt(DAY, 8 * 60)).toISOString(), '2027-02-20T11:00:00.000Z')
  assert.equal(schedule.parseClock('08:05'), 485)
  assert.equal(schedule.parseClock('24:00'), null)
  assert.equal(schedule.parseClock('8:05'), null)
  assert.equal(schedule.formatClock(1445), '00:05')
  assert.equal(schedule.formatDayShort(DAY), 'sáb 20/02')
  assert.equal(schedule.formatDayLong(DAY), 'Sábado, 20 de fevereiro')
})

test('event days follow the championship period and stop at fourteen pills', () => {
  assert.deepEqual(plain(schedule.eventDays(at('08:00'), '2027-02-22T21:00:00-03:00')), ['2027-02-20', '2027-02-21', '2027-02-22'])
  assert.deepEqual(plain(schedule.eventDays(at('08:00'), null)), [DAY])
  assert.deepEqual(plain(schedule.eventDays(null, null)), [])
  assert.equal(schedule.eventDays(at('08:00'), '2027-04-20T21:00:00-03:00').length, 14)
  assert.deepEqual(plain(schedule.eventDays('2027-02-20T23:30:00-03:00', '2027-02-21T00:30:00-03:00')), ['2027-02-20', '2027-02-21'])
})

test('labels qualify the match with its category and phase', () => {
  const final = match('m3', { round: 2 })
  const semi = match('m1', { round: 1 })
  const third = match('m4', { round: 2, position: 2, third_place: true })
  const group = match('m9', { stage: 'group', round: 2, group_name: 'Grupo B' })
  const all = baseSchedule({ matches: [final, semi, third, group], hidden_knockout_matches: [] })
  assert.equal(schedule.matchCode(final), 'Masculino A · Jogo 3')
  assert.equal(schedule.schedulePhaseLabel(final, all), 'Final')
  assert.equal(schedule.schedulePhaseLabel(semi, all), 'Semifinal')
  assert.equal(schedule.schedulePhaseLabel(third, all), 'Disputa de 3º lugar')
  assert.equal(schedule.schedulePhaseLabel(group, all), 'Grupo B · Rodada 2')
  assert.equal(schedule.sideLabel(match('m5', { entry_a: { id: 'e1', label: 'Ana / Bia' } }), 'a'), 'Ana / Bia')
  assert.equal(schedule.sideLabel(match('m5'), 'b'), 'A definir')
})

test('league matches in the schedule name the leg when the pair plays twice', () => {
  const side = id => ({ id, label: id.toUpperCase() })
  const league = (id, round, a, b, overrides = {}) =>
    match(id, { stage: 'group', round, group_name: 'Pontos corridos (turno e returno)', entry_a: side(a), entry_b: side(b), ...overrides })
  const matches = [
    league('m1', 1, 'a', 'b'),
    league('m2', 2, 'b', 'c'),
    league('m3', 3, 'c', 'a'),
    league('m4', 4, 'b', 'a'),
    league('m5', 5, 'c', 'b'),
    league('m6', 6, 'a', 'c'),
    league('m7', 1, 'a', 'b', { category_id: 'cat-b', category_name: 'Feminino', group_name: 'Todos contra todos' }),
  ]
  const loaded = baseSchedule({ matches, hidden_knockout_matches: [] })
  assert.deepEqual(matches.map(item => schedule.schedulePhaseLabel(item, loaded)), [
    'Pontos corridos (turno e returno) · Turno · Rodada 1',
    'Pontos corridos (turno e returno) · Turno · Rodada 2',
    'Pontos corridos (turno e returno) · Turno · Rodada 3',
    'Pontos corridos (turno e returno) · Returno · Rodada 4',
    'Pontos corridos (turno e returno) · Returno · Rodada 5',
    'Pontos corridos (turno e returno) · Returno · Rodada 6',
    'Todos contra todos · Rodada 1',
  ])
  assert.deepEqual([...schedule.matchSequence(matches).values()], [1, 2, 3, 4, 5, 6, 1])
})

test('second-chance matches show their bracket in the schedule', () => {
  const all = [
    match('m1', { round: 1, bracket: 'main' }),
    match('m2', { round: 1, position: 2, bracket: 'main' }),
    match('m3', { round: 2, bracket: 'main' }),
    match('m4', { round: 2, bracket: 'lower' }),
    match('m5', { round: 3, bracket: 'lower' }),
    match('m6', { round: 4, bracket: 'final' }),
    match('m9', { category_id: 'cat-b', category_name: 'Feminino', round: 1, bracket: 'main' }),
  ]
  const loaded = baseSchedule({ matches: all, hidden_knockout_matches: [] })
  assert.deepEqual(all.map(item => schedule.schedulePhaseLabel(item, loaded)), [
    'Chave principal · Semifinal',
    'Chave principal · Semifinal',
    'Chave principal · Final',
    'Repescagem · 1ª rodada',
    'Repescagem · Final',
    'Grande final',
    'Final',
  ])
})

function hidden(item) {
  return { category_id: item.category_id, stage: item.stage, bracket: item.bracket ?? null, round: item.round }
}

function splitSchedule(bracket, hiddenIds) {
  return baseSchedule({
    matches: bracket.filter(item => !hiddenIds.includes(item.id)),
    hidden_knockout_matches: bracket.filter(item => hiddenIds.includes(item.id)).map(hidden),
  })
}

test('phase labels keep the whole bracket when the schedule hides matches without an opponent or byes', () => {
  const doubleWalkover = [
    match('m1', { round: 1, status: 'walkover' }),
    match('m2', { round: 1, position: 2 }),
    match('m3', { round: 2, status: 'waiting' }),
    match('m4', { round: 2, position: 2, status: 'waiting', third_place: true }),
  ]
  const repechage = [
    match('r1', { round: 1, bracket: 'main', status: 'completed' }),
    match('r2', { round: 1, position: 2, bracket: 'main', status: 'bye' }),
    match('r3', { round: 2, bracket: 'main' }),
    match('r4', { round: 2, bracket: 'lower', status: 'waiting' }),
    match('r5', { round: 3, bracket: 'lower', status: 'waiting' }),
    match('r6', { round: 4, bracket: 'final', status: 'waiting' }),
    match('o1', { category_id: 'cat-b', category_name: 'Feminino', round: 1, status: 'bye' }),
    match('o2', { category_id: 'cat-b', category_name: 'Feminino', round: 2 }),
  ]
  for (const [bracket, hiddenIds] of [[doubleWalkover, ['m3', 'm4']], [repechage, ['r2', 'r4', 'o1']]]) {
    const whole = baseSchedule({ matches: bracket, hidden_knockout_matches: [] })
    const split = splitSchedule(bracket, hiddenIds)
    assert.deepEqual(
      split.matches.map(item => schedule.schedulePhaseLabel(item, split)),
      split.matches.map(item => schedule.schedulePhaseLabel(item, whole)),
    )
  }
  const afterWalkover = splitSchedule(doubleWalkover, ['m3', 'm4'])
  assert.equal(schedule.schedulePhaseLabel(doubleWalkover[1], afterWalkover), 'Semifinal')
  assert.equal(schedule.schedulePhaseLabel(doubleWalkover[1], { matches: afterWalkover.matches, hidden_knockout_matches: [] }), 'Final')
  const repechageSplit = splitSchedule(repechage, ['r2', 'r4', 'o1'])
  assert.deepEqual(repechageSplit.matches.map(item => schedule.schedulePhaseLabel(item, repechageSplit)), [
    'Chave principal · Semifinal',
    'Chave principal · Final',
    'Repescagem · Final',
    'Grande final',
    'Final',
  ])
  assert.equal(schedule.schedulePhaseLabel(doubleWalkover[1], { matches: afterWalkover.matches }), 'Final')
})

test('distribution and window counts only see the listed matches, never the hidden ones', () => {
  const loaded = splitSchedule([
    match('m1', { round: 1, status: 'walkover' }),
    match('m2', { round: 1, position: 2, court_id: 'c1', scheduled_at: iso('09:00') }),
    match('m3', { round: 2, status: 'waiting', court_id: 'c1', scheduled_at: iso('10:00') }),
    match('m4', { round: 2, position: 2, status: 'waiting', third_place: true }),
  ], ['m3', 'm4'])
  assert.deepEqual(schedule.distributionCandidates(loaded.matches, false).map(item => item.id), ['m2'])
  assert.equal(schedule.matchesInWindow(window('c1', '08:00', '12:00'), loaded.matches), 1)
  assert.equal(loaded.hidden_knockout_matches.length, 2)
})

test('knockout rounds come after the group rounds of the same category only', () => {
  const sequence = schedule.matchSequence([
    match('g1', { stage: 'group', round: 1 }),
    match('g3', { stage: 'group', round: 3 }),
    match('k1', { round: 1 }),
    match('o1', { category_id: 'cat-b', round: 1 }),
  ])
  assert.equal(sequence.get('g3'), 3)
  assert.equal(sequence.get('k1'), 4)
  assert.equal(sequence.get('o1'), 1)
})

test('window fit mirrors the server: start inside, end within, confirmed only', () => {
  const windows = [window('c1', '08:00', '10:00'), window('c2', '08:00', '10:00', { active: false })]
  assert.equal(schedule.fitsWindow(windows, 'c1', at('08:00'), 40), true)
  assert.equal(schedule.fitsWindow(windows, 'c1', at('09:20'), 40), true)
  assert.equal(schedule.fitsWindow(windows, 'c1', at('09:21'), 40), false)
  assert.equal(schedule.fitsWindow(windows, 'c1', at('07:59'), 40), false)
  assert.equal(schedule.fitsWindow(windows, 'c2', at('08:00'), 40), false)
  assert.equal(schedule.fitsWindow(windows, 'c3', at('08:00'), 40), false)
})

test('conflicts flag the same court, shared athletes across categories and matches outside windows', () => {
  const courtName = id => ({ c1: 'Quadra 1', c2: 'Quadra 2' })[id] ?? 'Quadra'
  const matches = [
    match('m1', { court_id: 'c1', scheduled_at: iso('08:00'), athlete_ids: ['x'] }),
    match('m2', { court_id: 'c1', scheduled_at: iso('08:30') }),
    match('m3', { category_id: 'cat-b', category_name: 'Mista', court_id: 'c2', scheduled_at: iso('09:00'), athlete_ids: ['y'] }),
    match('m4', { court_id: 'c2', scheduled_at: iso('09:20'), athlete_ids: ['y'] }),
    match('m5', { court_id: 'c1', scheduled_at: iso('08:40') }),
    match('m6', { court_id: 'c2', scheduled_at: iso('11:00') }),
    match('m7', { scheduled_at: iso('11:00') }),
  ]
  const conflicts = schedule.scheduleConflicts(matches, { matchMinutes: 40, courtName, windows: [window('c1', '08:00', '10:00'), window('c2', '08:00', '10:00')] })
  assert.equal(conflicts.get('m1'), 'Mesma quadra (Quadra 1) e horário de Masculino A · Jogo 2')
  assert.match(conflicts.get('m2'), /Mesma quadra \(Quadra 1\)/)
  assert.equal(conflicts.get('m3'), 'Participante também joga Masculino A · Jogo 4 no mesmo horário')
  assert.equal(conflicts.get('m4'), 'Participante também joga Mista · Jogo 3 no mesmo horário')
  assert.equal(conflicts.get('m6'), 'Fora das janelas reservadas para Quadra 2')
  assert.equal(conflicts.has('m7'), false)
  const withoutWindows = schedule.scheduleConflicts(matches, { matchMinutes: 40, courtName })
  assert.equal(withoutWindows.has('m6'), false)
  const boundary = schedule.scheduleConflicts(
    [match('a1', { court_id: 'c1', scheduled_at: iso('08:00') }), match('a2', { court_id: 'c1', scheduled_at: iso('08:40') })],
    { matchMinutes: 40, courtName },
  )
  assert.equal(boundary.size, 0)
})

test('distribution fills court windows in round order and opens the next round after the latest start', () => {
  const matches = [
    match('m1', { athlete_ids: ['a', 'b'] }),
    match('m2', { position: 2, athlete_ids: ['c', 'd'] }),
    match('m3', { position: 3, athlete_ids: ['e', 'f'] }),
    match('m4', { position: 4, athlete_ids: ['g', 'h'] }),
    match('m5', { round: 2 }),
    match('m6', { round: 2, position: 2 }),
    match('m7', { round: 3 }),
  ]
  const plan = schedule.distributeMatches({
    matches,
    day: DAY,
    startMinutes: 8 * 60,
    matchMinutes: 40,
    intervalMinutes: 10,
    onlyUnscheduled: true,
    target: { kind: 'courts', courtIds: ['c1', 'c2'], windows: [window('c1', '08:00', '12:00'), window('c2', '08:00', '12:00')] },
  })
  const placed = Object.fromEntries(plan.items.map(item => [item.match_id, `${item.court_id} ${clockOf(item.scheduled_at)}`]))
  assert.deepEqual(placed, {
    m1: 'c1 08:00',
    m2: 'c2 08:00',
    m3: 'c1 08:50',
    m4: 'c2 08:50',
    m5: 'c1 09:40',
    m6: 'c2 09:40',
    m7: 'c1 10:30',
  })
  assert.deepEqual({ eligible: plan.eligible, placed: plan.placed, unplaced: plan.unplaced, cleared: plan.cleared }, { eligible: 7, placed: 7, unplaced: 0, cleared: 0 })
})

test('distribution never places a match past the window end and reports what did not fit', () => {
  const matches = [match('m1'), match('m2', { position: 2 }), match('m3', { position: 3 })]
  const plan = schedule.distributeMatches({
    matches,
    day: DAY,
    startMinutes: 8 * 60,
    matchMinutes: 40,
    intervalMinutes: 10,
    onlyUnscheduled: true,
    target: { kind: 'courts', courtIds: ['c1'], windows: [window('c1', '08:00', '09:35')] },
  })
  assert.deepEqual(plain(plan.items.map(item => clockOf(item.scheduled_at))), ['08:00', '08:50'])
  assert.equal(plan.unplaced, 1)
  const late = schedule.distributeMatches({
    matches,
    day: DAY,
    startMinutes: 23 * 60,
    matchMinutes: 40,
    intervalMinutes: 10,
    onlyUnscheduled: true,
    target: { kind: 'simultaneous', count: 1 },
  })
  assert.deepEqual(plain(late.items.map(item => clockOf(item.scheduled_at))), ['23:00'])
  assert.equal(late.unplaced, 2)
})

test('distribution keeps a shared athlete apart and respects matches already on the grid', () => {
  const matches = [
    match('fixed', { category_id: 'cat-b', category_name: 'Mista', court_id: 'c1', scheduled_at: iso('08:00'), athlete_ids: ['z'] }),
    match('m1', { athlete_ids: ['z', 'k'] }),
    match('m2', { position: 2, athlete_ids: ['p', 'q'] }),
    match('done', { position: 3, status: 'completed' }),
  ]
  const plan = schedule.distributeMatches({
    matches,
    day: DAY,
    startMinutes: 8 * 60,
    matchMinutes: 40,
    intervalMinutes: 10,
    onlyUnscheduled: true,
    target: { kind: 'courts', courtIds: ['c1', 'c2'], windows: [window('c1', '08:00', '12:00'), window('c2', '08:00', '12:00')] },
  })
  const placed = Object.fromEntries(plan.items.map(item => [item.match_id, `${item.court_id} ${clockOf(item.scheduled_at)}`]))
  assert.deepEqual(placed, { m1: 'c1 08:50', m2: 'c2 08:00' })
  assert.equal(plan.eligible, 2)
})

test('simultaneous mode spreads matches without courts', () => {
  const matches = [match('m1'), match('m2', { position: 2 }), match('m3', { position: 3 })]
  const plan = schedule.distributeMatches({
    matches,
    day: DAY,
    startMinutes: 9 * 60,
    matchMinutes: 30,
    intervalMinutes: 0,
    onlyUnscheduled: true,
    target: { kind: 'simultaneous', count: 2 },
  })
  assert.deepEqual(
    plain(plan.items.map(item => [item.court_id, clockOf(item.scheduled_at)])),
    [
      [null, '09:00'],
      [null, '09:00'],
      [null, '09:30'],
    ],
  )
})

test('redistributing everything clears what no longer fits and skips decided matches', () => {
  const matches = [
    match('m1', { court_id: 'c1', scheduled_at: iso('15:00') }),
    match('m2', { position: 2, court_id: 'c1', scheduled_at: iso('16:00') }),
    match('m3', { position: 3, status: 'walkover', court_id: 'c1', scheduled_at: iso('17:00') }),
  ]
  const input = {
    matches,
    day: DAY,
    startMinutes: 8 * 60,
    matchMinutes: 40,
    intervalMinutes: 10,
    onlyUnscheduled: false,
    target: { kind: 'courts', courtIds: ['c1'], windows: [window('c1', '08:00', '08:45')] },
  }
  const plan = schedule.distributeMatches(input)
  assert.deepEqual(plain(plan.items), [
    { match_id: 'm1', court_id: 'c1', scheduled_at: iso('08:00') },
    { match_id: 'm2', court_id: null, scheduled_at: null },
  ])
  assert.deepEqual({ placed: plan.placed, unplaced: plan.unplaced, cleared: plan.cleared }, { placed: 1, unplaced: 1, cleared: 1 })
  assert.equal(schedule.distributeMatches({ ...input, target: { kind: 'courts', courtIds: [], windows: [] } }).items.length, 0)
  assert.equal(schedule.distributionCandidates(matches, true).length, 0)
  assert.equal(schedule.distributionCandidates(matches, false).length, 2)
})

test('grid starts at the earliest window and adds a column for timed matches without court', () => {
  const data = baseSchedule({
    windows: [window('c2', '09:00', '13:00'), window('c1', '10:00', '12:00')],
    matches: [match('m1', { court_id: 'c3', scheduled_at: iso('07:30') }), match('m2', { scheduled_at: iso('11:00') })],
  })
  assert.equal(schedule.dayStartMinutes(data, DAY), 9 * 60)
  assert.equal(schedule.dayStartMinutes(baseSchedule(), DAY), 8 * 60)
  const dayMatches = schedule.matchesOnDay(data.matches, DAY)
  assert.deepEqual(plain(schedule.gridColumns(data, DAY, dayMatches)), [
    { id: 'c1', name: 'Quadra 1' },
    { id: 'c2', name: 'Quadra 2' },
    { id: 'c3', name: 'Quadra 3' },
    { id: null, name: 'Sem quadra' },
  ])
  const rows = schedule.gridRows(9 * 60, [7 * 60 + 30, 11 * 60], 40, 10)
  assert.equal(rows[0], 7 * 60 + 30)
  assert.equal(rows.at(-1) < 9 * 60 + 480, true)
  assert.equal(rows[1] - rows[0], 50)
})

test('list order puts scheduled matches by time, then unscheduled by sequence', () => {
  const sorted = schedule.sortForList([
    match('m4', { round: 2 }),
    match('m2', { scheduled_at: iso('10:00') }),
    match('m3', { round: 1 }),
    match('m1', { scheduled_at: iso('09:00') }),
  ])
  assert.deepEqual(plain(sorted.map(item => item.id)), ['m1', 'm2', 'm3', 'm4'])
})

test('initial day prefers the first day with a pending scheduled match', () => {
  const data = baseSchedule({
    matches: [
      match('m1', { status: 'completed', scheduled_at: iso('09:00') }),
      match('m2', { scheduled_at: '2027-02-21T09:00:00-03:00' }),
    ],
  })
  assert.equal(schedule.initialScheduleDay(data, ['2027-02-20', '2027-02-21']), '2027-02-21')
  assert.equal(schedule.initialScheduleDay(baseSchedule(), ['2027-02-20', '2027-02-21']), '2027-02-20')
  assert.equal(schedule.scheduleEditable('in_progress'), true)
  assert.equal(schedule.scheduleEditable('finished'), false)
  assert.equal(schedule.windowState(window('c1', '08:00', '09:00'), Date.parse(iso('10:00'))), 'finished')
  assert.equal(schedule.windowState(window('c1', '08:00', '09:00', { active: false })), 'released')
})

test('the schedule dialog blocks what the server would reject', () => {
  const base = {
    days: ['2027-02-20', '2027-02-21'],
    day: DAY,
    clock: '08:00',
    courtId: 'c1',
    windows: [window('c1', '08:00', '10:00')],
    matchMinutes: 40,
    courtName: () => 'Quadra 1',
  }
  assert.equal(schedule.scheduleDraftError(base), null)
  assert.equal(schedule.scheduleDraftInstant(base), iso('08:00'))
  assert.equal(schedule.scheduleDraftError({ ...base, clock: '' }), 'Informe o horário da partida.')
  assert.equal(schedule.scheduleDraftError({ ...base, clock: '09:30' }), 'A partida precisa caber em uma janela reservada de Quadra 1.')
  assert.equal(schedule.scheduleDraftError({ ...base, courtId: null, clock: '09:30' }), null)
  assert.equal(schedule.scheduleDraftError({ ...base, windows: null, clock: '09:30' }), null)
  assert.match(schedule.scheduleDraftError({ ...base, day: '2027-02-21', clock: '23:40', courtId: null }), /dentro das datas/)
  assert.equal(schedule.scheduleDraftError({ ...base, day: '2027-02-21', clock: '23:20', courtId: null }), null)
  assert.match(schedule.scheduleDraftError({ ...base, day: '2027-02-19', courtId: null }), /dentro das datas/)
  assert.equal(schedule.addDays('2027-02-28', 1), '2027-03-01')
})

test('matches inside a window follow the server release rule', () => {
  const target = window('c1', '08:00', '10:00')
  const matches = [
    match('m1', { court_id: 'c1', scheduled_at: iso('08:00') }),
    match('m2', { court_id: 'c1', scheduled_at: iso('09:59') }),
    match('m3', { court_id: 'c1', scheduled_at: iso('10:00') }),
    match('m4', { court_id: 'c2', scheduled_at: iso('08:00') }),
    match('m5', { court_id: 'c1', scheduled_at: iso('08:50'), status: 'completed' }),
  ]
  assert.equal(schedule.matchesInWindow(target, matches), 2)
  const grouped = schedule.windowsByDay([window('c2', '14:00', '16:00'), window('c1', '08:00', '10:00')])
  assert.deepEqual(plain(grouped.map(([day, items]) => [day, items.map(item => item.court_id)])), [[DAY, ['c1', 'c2']]])
})

test('grid rows never wrap past midnight', () => {
  const rows = plain(schedule.gridRows(20 * 60, [23 * 60 + 30], 40, 10))
  assert.equal(rows[0], 1200)
  assert.ok(rows.every(row => row < 1440))
  assert.equal(rows.at(-1), 1200 + 4 * 50)
})
