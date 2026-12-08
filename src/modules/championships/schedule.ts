import { isDecided, knockoutPhaseLabel, legRoundLabel, matchLegs } from './competition'
import type { ChampionshipSchedule, ScheduleItem, ScheduleMatch, ScheduleWindow } from './types'

const MINUTE = 60_000
const DAY_MINUTES = 1440
const ZONE_OFFSET_MINUTES = -180
const GRID_MIN_SPAN = 480
const MAX_EVENT_DAYS = 14
const MAX_SLOT_ATTEMPTS = 1000
export const DEFAULT_START_MINUTES = 480
export const SCHEDULE_BATCH_LIMIT = 500

const EDITABLE_STATUSES = new Set(['draft', 'published', 'in_progress'])

const weekdayFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit' })
const longDayFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })

function toMs(value: string | number): number {
  return typeof value === 'number' ? value : Date.parse(value)
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function scheduleEditable(status: string): boolean {
  return EDITABLE_STATUSES.has(status)
}

export function localDay(instant: string | number): string {
  return new Date(toMs(instant) + ZONE_OFFSET_MINUTES * MINUTE).toISOString().slice(0, 10)
}

export function localMinutes(instant: string | number): number {
  const shifted = new Date(toMs(instant) + ZONE_OFFSET_MINUTES * MINUTE)
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes()
}

export function dayStartMs(day: string): number {
  const [year, month, date] = day.split('-').map(Number)
  return Date.UTC(year, month - 1, date) - ZONE_OFFSET_MINUTES * MINUTE
}

export function instantAt(day: string, minutes: number): number {
  return dayStartMs(day) + minutes * MINUTE
}

export function parseClock(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null
}

export function addDays(day: string, amount: number): string {
  return localDay(dayStartMs(day) + amount * DAY_MINUTES * MINUTE)
}

export function formatClock(minutes: number): string {
  const normalized = ((Math.round(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES
  return `${pad(Math.floor(normalized / 60))}:${pad(normalized % 60)}`
}

export function formatDayShort(day: string): string {
  return weekdayFormatter.format(new Date(`${day}T12:00:00Z`)).replace('.', '').replace(',', '')
}

export function formatDayLong(day: string): string {
  const label = longDayFormatter.format(new Date(`${day}T12:00:00Z`))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function eventDays(startsAt: string | null, endsAt: string | null, limit = MAX_EVENT_DAYS): string[] {
  if (!startsAt) return []
  const first = localDay(startsAt)
  const last = localDay(endsAt ?? startsAt)
  const days: string[] = []
  for (let ms = dayStartMs(first); days.length < limit; ms += DAY_MINUTES * MINUTE) {
    const day = localDay(ms)
    if (days.length > 0 && day > last) break
    days.push(day)
  }
  return days
}

export function matchCode(match: Pick<ScheduleMatch, 'category_name' | 'number'>): string {
  return `${match.category_name} · Jogo ${match.number}`
}

export function sideLabel(match: ScheduleMatch, slot: 'a' | 'b'): string {
  return (slot === 'a' ? match.entry_a?.label : match.entry_b?.label) ?? 'A definir'
}

export function schedulePhaseLabel(match: ScheduleMatch, schedule: Pick<ChampionshipSchedule, 'matches' | 'hidden_knockout_matches'>): string {
  if (match.stage === 'group') {
    const round = legRoundLabel(matchLegs(schedule.matches, other => other.category_id).get(match.id), match.round)
    return match.group_name ? `${match.group_name} · ${round}` : round
  }
  if (match.third_place) return 'Disputa de 3º lugar'
  const bracket = [...schedule.matches, ...(schedule.hidden_knockout_matches ?? [])]
  return knockoutPhaseLabel(match, bracket.filter(other => other.category_id === match.category_id))
}

export function matchSequence(matches: ScheduleMatch[]): Map<string, number> {
  const groupRounds = new Map<string, number>()
  for (const match of matches) {
    if (match.stage === 'group') groupRounds.set(match.category_id, Math.max(groupRounds.get(match.category_id) ?? 0, match.round))
  }
  return new Map(matches.map(match => [match.id, match.stage === 'group' ? match.round : (groupRounds.get(match.category_id) ?? 0) + match.round]))
}

function categoryOrder(matches: ScheduleMatch[]): Map<string, number> {
  const order = new Map<string, number>()
  for (const match of matches) if (!order.has(match.category_id)) order.set(match.category_id, order.size)
  return order
}

function overlaps(first: number, second: number, matchMinutes: number): boolean {
  const span = matchMinutes * MINUTE
  return first < second + span && second < first + span
}

function sharesAthlete(first: string[], second: string[]): boolean {
  return first.some(athlete => second.includes(athlete))
}

export function fitsWindow(windows: ScheduleWindow[], courtId: string, start: string | number, matchMinutes: number): boolean {
  const from = toMs(start)
  const to = from + matchMinutes * MINUTE
  return windows.some(window => window.active && window.court_id === courtId && Date.parse(window.starts_at) <= from && to <= Date.parse(window.ends_at))
}

export function scheduleConflicts(
  matches: ScheduleMatch[],
  options: { matchMinutes: number; courtName: (courtId: string) => string; windows?: ScheduleWindow[] | null },
): Map<string, string> {
  const timed = matches.filter(match => match.scheduled_at).map(match => ({ match, at: Date.parse(match.scheduled_at as string) }))
  const conflicts = new Map<string, string>()
  for (let index = 0; index < timed.length; index++) {
    for (let other = index + 1; other < timed.length; other++) {
      const first = timed[index]
      const second = timed[other]
      if (!overlaps(first.at, second.at, options.matchMinutes)) continue
      if (first.match.court_id && first.match.court_id === second.match.court_id) {
        const court = options.courtName(first.match.court_id)
        conflicts.set(first.match.id, `Mesma quadra (${court}) e horário de ${matchCode(second.match)}`)
        conflicts.set(second.match.id, `Mesma quadra (${court}) e horário de ${matchCode(first.match)}`)
      }
      if (sharesAthlete(first.match.athlete_ids, second.match.athlete_ids)) {
        conflicts.set(first.match.id, `Participante também joga ${matchCode(second.match)} no mesmo horário`)
        conflicts.set(second.match.id, `Participante também joga ${matchCode(first.match)} no mesmo horário`)
      }
    }
  }
  if (options.windows) {
    for (const { match, at } of timed) {
      if (!match.court_id || conflicts.has(match.id)) continue
      if (!fitsWindow(options.windows, match.court_id, at, options.matchMinutes)) {
        conflicts.set(match.id, `Fora das janelas reservadas para ${options.courtName(match.court_id)}`)
      }
    }
  }
  return conflicts
}

export function sortForList(matches: ScheduleMatch[]): ScheduleMatch[] {
  const sequence = matchSequence(matches)
  const order = categoryOrder(matches)
  const at = (match: ScheduleMatch) => (match.scheduled_at ? Date.parse(match.scheduled_at) : Number.POSITIVE_INFINITY)
  return [...matches].sort(
    (first, second) =>
      at(first) - at(second) ||
      (sequence.get(first.id) ?? 0) - (sequence.get(second.id) ?? 0) ||
      (order.get(first.category_id) ?? 0) - (order.get(second.category_id) ?? 0) ||
      first.number - second.number,
  )
}

export function matchesOnDay(matches: ScheduleMatch[], day: string): ScheduleMatch[] {
  return matches.filter(match => match.scheduled_at && localDay(match.scheduled_at) === day)
}

export function activeWindowsOnDay(windows: ScheduleWindow[], day: string): ScheduleWindow[] {
  const from = dayStartMs(day)
  const to = from + DAY_MINUTES * MINUTE
  return windows.filter(window => window.active && Date.parse(window.starts_at) < to && Date.parse(window.ends_at) > from)
}

export function initialScheduleDay(schedule: ChampionshipSchedule, days: string[]): string | null {
  const pending = schedule.matches.find(match => match.scheduled_at && !isDecided(match) && days.includes(localDay(match.scheduled_at)))
  return pending?.scheduled_at ? localDay(pending.scheduled_at) : (days[0] ?? null)
}

export function dayStartMinutes(schedule: ChampionshipSchedule, day: string): number {
  const windows = activeWindowsOnDay(schedule.windows, day)
  if (windows.length) {
    const from = dayStartMs(day)
    return Math.max(0, Math.min(...windows.map(window => Math.round((Date.parse(window.starts_at) - from) / MINUTE))))
  }
  return schedule.championship.starts_at ? localMinutes(schedule.championship.starts_at) : DEFAULT_START_MINUTES
}

export function gridRows(baseMinutes: number, starts: number[], matchMinutes: number, intervalMinutes: number): number[] {
  const step = Math.max(1, matchMinutes + intervalMinutes)
  const first = Math.min(baseMinutes, ...starts)
  const last = Math.min(DAY_MINUTES, Math.max(baseMinutes + GRID_MIN_SPAN, ...starts.map(start => start + matchMinutes)))
  const rows: number[] = []
  for (let minutes = first; minutes < last; minutes += step) rows.push(minutes)
  return rows
}

export type GridColumn = { id: string | null; name: string }

export function gridColumns(schedule: ChampionshipSchedule, day: string, dayMatches: ScheduleMatch[]): GridColumn[] {
  const withWindow = new Set(activeWindowsOnDay(schedule.windows, day).map(window => window.court_id))
  const withMatch = new Set(dayMatches.flatMap(match => (match.court_id ? [match.court_id] : [])))
  const columns: GridColumn[] = schedule.courts
    .filter(court => withWindow.has(court.id) || withMatch.has(court.id))
    .map(court => ({ id: court.id, name: court.name }))
  if (dayMatches.some(match => !match.court_id)) columns.push({ id: null, name: 'Sem quadra' })
  return columns
}

export type DistributionTarget =
  | { kind: 'courts'; courtIds: string[]; windows: ScheduleWindow[] }
  | { kind: 'simultaneous'; count: number }

export interface DistributionInput {
  matches: ScheduleMatch[]
  day: string
  startMinutes: number
  matchMinutes: number
  intervalMinutes: number
  onlyUnscheduled: boolean
  target: DistributionTarget
}

export interface DistributionPlan {
  items: ScheduleItem[]
  eligible: number
  placed: number
  unplaced: number
  cleared: number
}

export function distributionCandidates(matches: ScheduleMatch[], onlyUnscheduled: boolean): ScheduleMatch[] {
  return matches.filter(match => !isDecided(match) && (!onlyUnscheduled || !match.scheduled_at))
}

type Busy = { at: number; courtId: string | null; athletes: string[] }

function horizonMinutes(input: DistributionInput): number {
  if (input.target.kind === 'simultaneous') return DAY_MINUTES
  const courts = new Set(input.target.courtIds)
  const from = dayStartMs(input.day)
  const ends = activeWindowsOnDay(input.target.windows, input.day)
    .filter(window => courts.has(window.court_id))
    .map(window => Math.round((Date.parse(window.ends_at) - from) / MINUTE))
  return ends.length ? Math.max(...ends) : 0
}

function findSlot(
  match: ScheduleMatch,
  input: DistributionInput,
  busy: Busy[],
  cursor: number,
  horizon: number,
): { at: number; courtId: string | null } | null {
  const step = Math.max(1, input.matchMinutes + input.intervalMinutes)
  const from = dayStartMs(input.day)
  for (let attempt = 0, minutes = cursor; attempt < MAX_SLOT_ATTEMPTS && minutes + input.matchMinutes <= horizon; attempt++, minutes += step) {
    const at = from + minutes * MINUTE
    const overlapping = busy.filter(entry => overlaps(entry.at, at, input.matchMinutes))
    if (overlapping.some(entry => sharesAthlete(entry.athletes, match.athlete_ids))) continue
    if (input.target.kind === 'simultaneous') {
      if (overlapping.filter(entry => entry.courtId === null).length < input.target.count) return { at, courtId: null }
      continue
    }
    for (const courtId of input.target.courtIds) {
      if (!fitsWindow(input.target.windows, courtId, at, input.matchMinutes)) continue
      if (overlapping.some(entry => entry.courtId === courtId)) continue
      return { at, courtId }
    }
  }
  return null
}

export function distributeMatches(input: DistributionInput): DistributionPlan {
  const candidates = distributionCandidates(input.matches, input.onlyUnscheduled)
  const empty: DistributionPlan = { items: [], eligible: candidates.length, placed: 0, unplaced: candidates.length, cleared: 0 }
  if (input.target.kind === 'courts' && input.target.courtIds.length === 0) return empty
  if (input.target.kind === 'simultaneous' && input.target.count < 1) return empty
  const eligibleIds = new Set(candidates.map(match => match.id))
  const sequence = matchSequence(input.matches)
  const order = categoryOrder(input.matches)
  const seq = (match: ScheduleMatch) => sequence.get(match.id) ?? 0
  const queue = [...candidates].sort(
    (first, second) =>
      seq(first) - seq(second) ||
      (order.get(first.category_id) ?? 0) - (order.get(second.category_id) ?? 0) ||
      first.position - second.position ||
      first.number - second.number,
  )
  const busy: Busy[] = input.matches
    .filter(match => match.scheduled_at && !eligibleIds.has(match.id))
    .map(match => ({ at: Date.parse(match.scheduled_at as string), courtId: match.court_id, athletes: match.athlete_ids }))
  const step = Math.max(1, input.matchMinutes + input.intervalMinutes)
  const horizon = horizonMinutes(input)
  const latestBySequence = new Map<number, number>()
  const items: ScheduleItem[] = []
  let cursor = input.startMinutes
  let placed = 0
  let cleared = 0
  queue.forEach((match, index) => {
    const slot = findSlot(match, input, busy, cursor, horizon)
    if (slot) {
      items.push({ match_id: match.id, court_id: slot.courtId, scheduled_at: new Date(slot.at).toISOString() })
      busy.push({ at: slot.at, courtId: slot.courtId, athletes: match.athlete_ids })
      const minutes = Math.round((slot.at - dayStartMs(input.day)) / MINUTE)
      latestBySequence.set(seq(match), Math.max(latestBySequence.get(seq(match)) ?? minutes, minutes))
      placed++
    } else if (match.scheduled_at) {
      items.push({ match_id: match.id, court_id: null, scheduled_at: null })
      cleared++
    }
    const next = queue[index + 1]
    if (next && seq(next) !== seq(match)) {
      const latest = latestBySequence.get(seq(match))
      if (latest !== undefined) cursor = latest + step
    }
  })
  return { items, eligible: queue.length, placed, unplaced: queue.length - placed, cleared }
}

export function windowState(window: ScheduleWindow, now = Date.now()): 'reserved' | 'released' | 'finished' {
  if (!window.active) return 'released'
  return Date.parse(window.ends_at) <= now ? 'finished' : 'reserved'
}

export function matchesInWindow(window: ScheduleWindow, matches: ScheduleMatch[]): number {
  const from = Date.parse(window.starts_at)
  const to = Date.parse(window.ends_at)
  return matches.filter(match => {
    if (match.court_id !== window.court_id || !match.scheduled_at || isDecided(match)) return false
    const at = Date.parse(match.scheduled_at)
    return at >= from && at < to
  }).length
}

export function windowsByDay(windows: ScheduleWindow[]): [string, ScheduleWindow[]][] {
  const groups = new Map<string, ScheduleWindow[]>()
  for (const window of [...windows].sort((first, second) => Date.parse(first.starts_at) - Date.parse(second.starts_at))) {
    const day = localDay(window.starts_at)
    groups.set(day, [...(groups.get(day) ?? []), window])
  }
  return [...groups.entries()]
}

export interface ScheduleDraft {
  days: string[]
  day: string
  clock: string
  courtId: string | null
  windows: ScheduleWindow[] | null
  matchMinutes: number
  courtName: (courtId: string) => string
}

export function scheduleDraftInstant(draft: Pick<ScheduleDraft, 'day' | 'clock'>): string | null {
  const minutes = parseClock(draft.clock)
  if (minutes === null || !/^\d{4}-\d{2}-\d{2}$/.test(draft.day)) return null
  return new Date(instantAt(draft.day, minutes)).toISOString()
}

export function scheduleDraftError(draft: ScheduleDraft): string | null {
  const first = draft.days[0]
  const last = draft.days.at(-1)
  if (!first || !last) return 'Defina a data do campeonato antes de agendar.'
  if (!draft.day) return 'Escolha o dia da partida.'
  const instant = scheduleDraftInstant(draft)
  if (!instant) return 'Informe o horário da partida.'
  const start = Date.parse(instant)
  if (localDay(start) < first || localDay(start + draft.matchMinutes * MINUTE - 1) > last) {
    return 'A partida precisa começar e terminar dentro das datas do campeonato.'
  }
  if (draft.courtId && draft.windows && !fitsWindow(draft.windows, draft.courtId, start, draft.matchMinutes)) {
    return `A partida precisa caber em uma janela reservada de ${draft.courtName(draft.courtId)}.`
  }
  return null
}
