import { formatLabel } from '../labels'
import { bracketSize, eliminationKey, roundRobinRounds, singleElimination, type EliminationMatch, type Slot } from './formats'
import { seededShuffle } from './random'
import {
  isSecondChanceFormat,
  leagueLegs,
  MAX_RETURN_LEG_ENTRIES,
  MAX_SECOND_CHANCE_ENTRIES,
  MIN_SECOND_CHANCE_ENTRIES,
  type ChampionshipFormat,
  type FormatRules,
} from './rules'

export const MAX_DRAW_MATCHES = 1024
export const MAX_DRAW_GROUPS = 256
export const MAX_ROUND_ROBIN_ENTRIES = 45

export interface DrawEntry {
  id: string
  seed: number | null
}

export interface DrawSource {
  group: string
  rank: number
}

export interface DrawPointer {
  match: string
  slot: Slot
}

export interface DrawGroup {
  key: string
  name: string
  entries: string[]
}

export type DrawBracket = 'main' | 'lower' | 'final'

export interface DrawMatch {
  key: string
  stage: 'group' | 'knockout'
  bracket: DrawBracket | null
  group: string | null
  round: number
  position: number
  entry_a: string | null
  entry_b: string | null
  source_a: DrawSource | null
  source_b: DrawSource | null
  next_winner: DrawPointer | null
  next_loser: DrawPointer | null
}

export interface DrawPayload {
  groups: DrawGroup[]
  matches: DrawMatch[]
}

export interface DrawInput {
  format: ChampionshipFormat
  rules: FormatRules | null
  entries: DrawEntry[]
  seed: string
}

export type DrawResult =
  | { ok: true; draw: DrawPayload; warnings: string[] }
  | { ok: false; error: string }

export const THIRD_PLACE_KEY = '3p'
export const GRAND_FINAL_KEY = 'gf'

export function groupLetter(index: number): string {
  let value = index + 1
  let letters = ''
  while (value > 0) {
    const remainder = (value - 1) % 26
    letters = String.fromCharCode(65 + remainder) + letters
    value = Math.floor((value - 1) / 26)
  }
  return letters
}

export function orderEntries(entries: DrawEntry[], seed: string): DrawEntry[] {
  const canonical = [...entries].sort((first, second) => (first.id < second.id ? -1 : first.id > second.id ? 1 : 0))
  return seededShuffle(canonical, seed).sort((first, second) => {
    if (first.seed === second.seed) return 0
    if (first.seed === null) return 1
    if (second.seed === null) return -1
    return first.seed - second.seed
  })
}

export function snakeGroups<T>(items: T[], groupCount: number): T[][] {
  const groups: T[][] = Array.from({ length: groupCount }, () => [])
  const capacity = groups.map((_, index) => Math.floor(items.length / groupCount) + (index < items.length % groupCount ? 1 : 0))
  let row = 0
  const remaining = [...items]
  while (remaining.length) {
    const order = groups.map((_, index) => (row % 2 === 0 ? index : groupCount - 1 - index))
    for (const index of order) {
      if (!remaining.length) break
      if (groups[index].length < capacity[index]) groups[index].push(remaining.shift() as T)
    }
    row += 1
  }
  return groups
}

function emptyMatch(
  key: string,
  stage: DrawMatch['stage'],
  round: number,
  position: number,
  bracket: DrawBracket | null = stage === 'knockout' ? 'main' : null,
): DrawMatch {
  return {
    key, stage, bracket, group: null, round, position,
    entry_a: null, entry_b: null, source_a: null, source_b: null, next_winner: null, next_loser: null,
  }
}

function groupStageMatches(group: DrawGroup, groupIndex: number): DrawMatch[] {
  return roundRobinRounds(group.entries).flatMap((pairs, roundIndex) => pairs.map(([entryA, entryB], pairIndex) => ({
    ...emptyMatch(`g${groupIndex + 1}-r${roundIndex + 1}-p${pairIndex + 1}`, 'group', roundIndex + 1, pairIndex + 1),
    group: group.key,
    entry_a: entryA,
    entry_b: entryB,
  })))
}

function sameGroup(first: DrawSource | null, second: DrawSource | null): boolean {
  return Boolean(first && second && first.group === second.group)
}

export function firstRoundConflicts(matches: EliminationMatch<DrawSource>[]): number {
  return matches.filter(match => match.round === 1 && sameGroup(match.slotA, match.slotB)).length
}

function separateGroups(matches: EliminationMatch<DrawSource>[]): void {
  const firstRound = matches.filter(match => match.round === 1)
  for (const strictRank of [true, false]) {
    for (const current of firstRound) {
      if (!sameGroup(current.slotA, current.slotB)) continue
      const partner = firstRound.find(other => other !== current
        && other.slotA !== null && other.slotB !== null && current.slotB !== null
        && (!strictRank || other.slotB.rank === current.slotB.rank)
        && other.slotA.group !== current.slotB.group
        && current.slotA?.group !== other.slotB.group)
      if (!partner) continue
      const moving = current.slotB
      current.slotB = partner.slotB
      partner.slotB = moving
    }
  }
}

function knockoutMatches<T>(
  bracket: EliminationMatch<T>[],
  thirdPlace: boolean,
  assign: (match: DrawMatch, slot: Slot, value: T) => void,
): DrawMatch[] {
  const rounds = Math.max(...bracket.map(match => match.round))
  const withThirdPlace = thirdPlace && rounds >= 2
  const matches = bracket.map(item => {
    const match = emptyMatch(item.key, 'knockout', item.round, item.position)
    if (item.slotA !== null) assign(match, 'a', item.slotA)
    if (item.slotB !== null) assign(match, 'b', item.slotB)
    if (item.winnerNextKey && item.winnerNextSlot) match.next_winner = { match: item.winnerNextKey, slot: item.winnerNextSlot }
    if (withThirdPlace && item.round === rounds - 1) {
      match.next_loser = { match: THIRD_PLACE_KEY, slot: item.position === 1 ? 'a' : 'b' }
    }
    return match
  })
  if (withThirdPlace) matches.push(emptyMatch(THIRD_PLACE_KEY, 'knockout', rounds, 2))
  return matches
}

function assignEntry(match: DrawMatch, slot: Slot, entryId: string): void {
  if (slot === 'a') match.entry_a = entryId
  else match.entry_b = entryId
}

function assignSource(match: DrawMatch, slot: Slot, source: DrawSource): void {
  if (slot === 'a') match.source_a = source
  else match.source_b = source
}

function byeWarning(participants: number): string | null {
  const byes = bracketSize(participants) - participants
  if (byes === 0) return null
  return byes === 1 ? '1 vaga avança direto na primeira rodada do mata-mata.' : `${byes} vagas avançam direto na primeira rodada do mata-mata.`
}

function finish(draw: DrawPayload, warnings: (string | null)[]): DrawResult {
  if (draw.groups.length > MAX_DRAW_GROUPS) return { ok: false, error: `A chave passaria de ${MAX_DRAW_GROUPS} grupos. Aumente o tamanho do grupo.` }
  if (draw.matches.length > MAX_DRAW_MATCHES) return { ok: false, error: `A chave passaria de ${MAX_DRAW_MATCHES} jogos. Revise o formato da categoria.` }
  return { ok: true, draw, warnings: warnings.filter((warning): warning is string => Boolean(warning)) }
}

function singleEliminationDraw(ordered: DrawEntry[], rules: FormatRules): DrawResult {
  const bracket = singleElimination(ordered.map(entry => entry.id))
  return finish({ groups: [], matches: knockoutMatches(bracket, Boolean(rules.third_place), assignEntry) }, [byeWarning(ordered.length)])
}

function returnLeg(firstLeg: DrawMatch[]): DrawMatch[] {
  const rounds = firstLeg.reduce((max, match) => Math.max(max, match.round), 0)
  return firstLeg.map(match => ({
    ...match,
    key: `g1-r${match.round + rounds}-p${match.position}`,
    round: match.round + rounds,
    entry_a: match.entry_b,
    entry_b: match.entry_a,
  }))
}

function roundRobinDraw(ordered: DrawEntry[], rules: FormatRules): DrawResult {
  const legs = leagueLegs(rules)
  const maxEntries = legs === 2 ? MAX_RETURN_LEG_ENTRIES : MAX_ROUND_ROBIN_ENTRIES
  if (ordered.length > maxEntries) {
    return { ok: false, error: `${formatLabel('round_robin', legs)} aceita até ${maxEntries} inscrições por categoria.` }
  }
  const group: DrawGroup = { key: groupLetter(0), name: formatLabel('round_robin', legs), entries: ordered.map(entry => entry.id) }
  const firstLeg = groupStageMatches(group, 0)
  return finish({ groups: [group], matches: legs === 2 ? [...firstLeg, ...returnLeg(firstLeg)] : firstLeg }, [])
}

function groupsKnockoutDraw(ordered: DrawEntry[], rules: FormatRules): DrawResult {
  const groupSize = rules.group_size ?? 4
  const qualifiers = rules.qualifiers_per_group ?? 2
  const groupCount = Math.ceil(ordered.length / groupSize)
  if (groupCount > MAX_DRAW_GROUPS) return { ok: false, error: `A chave passaria de ${MAX_DRAW_GROUPS} grupos. Aumente o tamanho do grupo.` }
  if (Math.floor(ordered.length / groupCount) < Math.max(2, qualifiers)) {
    return { ok: false, error: `Com ${ordered.length} inscrições, algum grupo ficaria com menos de ${Math.max(2, qualifiers)} participantes. Ajuste o tamanho do grupo ou os classificados.` }
  }
  if (groupCount * qualifiers < 2) {
    return { ok: false, error: 'Com um único grupo, classifique pelo menos 2 para formar o mata-mata.' }
  }
  const groups = snakeGroups(ordered.map(entry => entry.id), groupCount).map((entries, index) => ({
    key: groupLetter(index),
    name: `Grupo ${groupLetter(index)}`,
    entries,
  }))
  const sources: DrawSource[] = []
  for (let rank = 1; rank <= qualifiers; rank++) {
    for (const group of groups) sources.push({ group: group.key, rank })
  }
  const bracket = singleElimination(sources)
  separateGroups(bracket)
  const sizes = groups.map(group => group.entries.length)
  const unevenWarning = new Set(sizes).size > 1 ? `Os grupos ficaram com tamanhos diferentes (${sizes.join(', ')}).` : null
  const conflictWarning = groups.length > 1 && firstRoundConflicts(bracket) > 0 ? 'Não foi possível evitar confronto do mesmo grupo na primeira rodada do mata-mata.' : null
  const matches = [
    ...groups.flatMap((group, index) => groupStageMatches(group, index)),
    ...knockoutMatches(bracket, Boolean(rules.third_place), assignSource),
  ]
  return finish({ groups, matches }, [unevenWarning, byeWarning(sources.length), conflictWarning])
}

export function lowerKey(round: number, position: number): string {
  return `l${round}-${position}`
}

function lowerMatch(round: number, position: number): DrawMatch {
  return emptyMatch(lowerKey(round, position), 'knockout', round, position, 'lower')
}

function pairSlot(position: number): Slot {
  return position % 2 === 1 ? 'a' : 'b'
}

function firstRoundRange(round: number, position: number): [number, number] {
  const width = Math.pow(2, round - 1)
  return [(position - 1) * width + 1, position * width]
}

function overlaps(region: Set<number>, [from, to]: [number, number]): boolean {
  for (let index = from; index <= to; index++) if (region.has(index)) return true
  return false
}

function dropInOrder(regions: Set<number>[], mainRound: number): number[] {
  const free = regions.map((_, index) => index)
  return regions.map((_, index) => {
    const range = firstRoundRange(mainRound, index + 1)
    const pick = free.find(candidate => !overlaps(regions[candidate], range)) ?? free[0]
    free.splice(free.indexOf(pick), 1)
    return pick
  })
}

function secondChanceDraw(ordered: DrawEntry[], format: 'repechage' | 'double_elimination'): DrawResult {
  const size = bracketSize(ordered.length)
  const mainRounds = Math.log2(size)
  const main = knockoutMatches(singleElimination(ordered.map(entry => entry.id)), false, assignEntry)
  const mainAt = (round: number, position: number) => main.find(match => match.key === eliminationKey(round, position)) as DrawMatch
  const lower: DrawMatch[] = []
  let current = Array.from({ length: size / 4 }, (_, index) => lowerMatch(2, index + 1))
  let regions = current.map((_, index) => new Set([2 * index + 1, 2 * index + 2]))
  lower.push(...current)
  for (let position = 1; position <= size / 2; position++) {
    mainAt(1, position).next_loser = { match: lowerKey(2, Math.ceil(position / 2)), slot: pairSlot(position) }
  }
  const advance = (round: number): void => {
    const next = Array.from({ length: current.length / 2 }, (_, index) => lowerMatch(round, index + 1))
    current.forEach((match, index) => { match.next_winner = { match: next[Math.floor(index / 2)].key, slot: pairSlot(index + 1) } })
    regions = next.map((_, index) => new Set([...regions[2 * index], ...regions[2 * index + 1]]))
    current = next
    lower.push(...next)
  }
  if (format === 'repechage') {
    for (let round = 3; current.length > 1; round++) advance(round)
  } else {
    for (let mainRound = 2; mainRound <= mainRounds; mainRound++) {
      const round = 2 * mainRound - 1
      if (mainRound > 2) advance(round - 1)
      const order = dropInOrder(regions, mainRound)
      const next = current.map((_, index) => lowerMatch(round, index + 1))
      current.forEach((match, index) => { match.next_winner = { match: next[index].key, slot: 'b' } })
      order.forEach((target, index) => {
        mainAt(mainRound, index + 1).next_loser = { match: next[target].key, slot: 'a' }
        regions[target] = new Set([...regions[target], ...range(firstRoundRange(mainRound, index + 1))])
      })
      current = next
      lower.push(...next)
    }
  }
  const lastLower = current[0]
  const finalRound = lastLower.round + 1
  const grandFinal = emptyMatch(GRAND_FINAL_KEY, 'knockout', finalRound, 1, 'final')
  mainAt(mainRounds, 1).next_winner = { match: GRAND_FINAL_KEY, slot: 'a' }
  lastLower.next_winner = { match: GRAND_FINAL_KEY, slot: 'b' }
  return finish({ groups: [], matches: [...main, ...lower, grandFinal] }, [])
}

function range([from, to]: [number, number]): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index)
}

export function generateDraw(input: DrawInput): DrawResult {
  if (!input.rules) return { ok: false, error: 'As regras da categoria estão inválidas. Revise o formato antes de gerar a chave.' }
  if (input.entries.length < 2) return { ok: false, error: 'A chave precisa de pelo menos 2 inscrições confirmadas.' }
  if (isSecondChanceFormat(input.format)) {
    if (input.entries.length < MIN_SECOND_CHANCE_ENTRIES) {
      return { ok: false, error: `Neste formato, a chave precisa de pelo menos ${MIN_SECOND_CHANCE_ENTRIES} inscrições confirmadas.` }
    }
    if (input.entries.length > MAX_SECOND_CHANCE_ENTRIES) {
      return { ok: false, error: `Neste formato, a chave aceita até ${MAX_SECOND_CHANCE_ENTRIES} inscrições confirmadas.` }
    }
  }
  const ordered = orderEntries(input.entries, input.seed)
  if (input.format === 'single_elimination') return singleEliminationDraw(ordered, input.rules)
  if (input.format === 'round_robin') return roundRobinDraw(ordered, input.rules)
  if (input.format === 'repechage' || input.format === 'double_elimination') return secondChanceDraw(ordered, input.format)
  return groupsKnockoutDraw(ordered, input.rules)
}
