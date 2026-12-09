import { toCsv } from './bracket/csv'
import { leagueLegs } from './bracket/rules'
import { formatScore } from './bracket/score'
import { formatLabel } from './labels'
import type { CategoryCompetition, CompetitionGroup, CompetitionMatch, DrawStatus, MatchBracket, MatchSlot, MatchStatus } from './types'

export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  waiting: 'Aguardando',
  ready: 'Pronta',
  completed: 'Encerrada',
  walkover: 'W.O.',
  bye: 'Avanço direto',
}

export const DRAW_STATUS_LABEL: Record<DrawStatus, string> = {
  pending: 'Sem chave',
  drawn: 'Em andamento',
  completed: 'Concluída',
}

export const NO_CHAMPION_NOTE = 'Sem campeão: W.O. duplo na final.'

type PodiumPlace = Pick<NonNullable<CategoryCompetition['podium']>[number], 'place'>

export function podiumWithoutChampion(podium: readonly PodiumPlace[] | null | undefined): boolean {
  if (!podium) return false
  return podium.some(item => item.place === 2) && !podium.some(item => item.place === 1)
}

export function podiumPlaceLabel(place: number, withoutChampion: boolean): string {
  if (place === 1) return 'Campeão'
  if (place === 2) return withoutChampion ? '2º lugar' : 'Vice-campeão'
  return '3º lugar'
}

export function categoryLocked(category: { draw_status: string }): boolean {
  return category.draw_status !== 'pending'
}

export function isDecided(match: Pick<CompetitionMatch, 'status'>): boolean {
  return match.status === 'completed' || match.status === 'walkover'
}

export function isEmptyBye(match: Pick<CompetitionMatch, 'status' | 'entry_a' | 'entry_b'>): boolean {
  return match.status === 'bye' && !match.entry_a && !match.entry_b
}

export function matchStatusLabel(match: Pick<CompetitionMatch, 'status' | 'outcome' | 'entry_a' | 'entry_b'>): string {
  if (isEmptyBye(match)) return 'Sem jogo'
  if (match.outcome === 'double_walkover') return 'W.O. duplo'
  return MATCH_STATUS_LABEL[match.status]
}

export const BRACKET_LABEL: Record<MatchBracket, string> = {
  main: 'Chave principal',
  lower: 'Repescagem',
  final: 'Grande final',
}

export interface BracketPlacement {
  stage: 'group' | 'knockout'
  bracket?: MatchBracket | null
  round: number
}

export function matchBracket(match: BracketPlacement): MatchBracket | null {
  if (match.stage !== 'knockout') return null
  return match.bracket ?? 'main'
}

export function hasSecondChance(matches: BracketPlacement[]): boolean {
  return matches.some(match => {
    const bracket = matchBracket(match)
    return bracket === 'lower' || bracket === 'final'
  })
}

export function bracketRoundLabel(match: BracketPlacement, matches: BracketPlacement[]): string {
  const bracket = matchBracket(match)
  if (bracket === 'final') return BRACKET_LABEL.final
  if (bracket === 'lower') {
    const grandFinal = matches.find(other => matchBracket(other) === 'final')
    const lastRound = grandFinal
      ? grandFinal.round - 1
      : matches.reduce((max, other) => (matchBracket(other) === 'lower' ? Math.max(max, other.round) : max), match.round)
    return match.round >= lastRound ? 'Final' : `${match.round - 1}ª rodada`
  }
  const mainMax = matches.reduce((max, other) => (matchBracket(other) === 'main' ? Math.max(max, other.round) : max), match.round)
  return knockoutRoundLabel(match.round, mainMax)
}

export function knockoutPhaseLabel(match: BracketPlacement, matches: BracketPlacement[]): string {
  const bracket = matchBracket(match)
  const label = bracketRoundLabel(match, matches)
  if (bracket === 'final' || !hasSecondChance(matches)) return label
  return `${BRACKET_LABEL[bracket ?? 'main']} · ${label}`
}

export function thirdPlaceMatchIds(matches: CompetitionMatch[]): Set<string> {
  const loserTargets = new Set(matches.flatMap(match => (match.next_loser ? [match.next_loser.match_id] : [])))
  return new Set(matches.filter(match => loserTargets.has(match.id) && matchBracket(match) === 'main').map(match => match.id))
}

export function directAdvanceCount(matches: CompetitionMatch[]): number {
  return matches.filter(match => matchBracket(match) === 'main' && match.round === 1 && match.status === 'bye').length
}

export function knockoutRoundLabel(round: number, maxRound: number): string {
  const remaining = maxRound - round
  if (remaining === 0) return 'Final'
  if (remaining === 1) return 'Semifinal'
  if (remaining === 2) return 'Quartas de final'
  if (remaining === 3) return 'Oitavas de final'
  return `${round}ª rodada`
}

export function maxKnockoutRound(matches: CompetitionMatch[]): number {
  return matches.reduce((max, match) => (matchBracket(match) === 'main' ? Math.max(max, match.round) : max), 0)
}

export type MatchLeg = 'Turno' | 'Returno'

interface LegPlacement {
  id: string
  stage: 'group' | 'knockout'
  round: number
  entry_a: { id: string } | null
  entry_b: { id: string } | null
}

const legsCache = new WeakMap<readonly LegPlacement[], Map<string, MatchLeg>>()

function pairKey(scope: string, match: LegPlacement): string | null {
  if (match.stage !== 'group' || !match.entry_a || !match.entry_b) return null
  const [first, second] = [match.entry_a.id, match.entry_b.id].sort()
  return `${scope}|${first}|${second}`
}

export function matchLegs<T extends LegPlacement>(matches: readonly T[], scopeOf: (match: T) => string): Map<string, MatchLeg> {
  const cached = legsCache.get(matches)
  if (cached) return cached
  const firstRound = new Map<string, number>()
  const occurrences = new Map<string, number>()
  for (const match of matches) {
    const key = pairKey(scopeOf(match), match)
    if (!key) continue
    firstRound.set(key, Math.min(firstRound.get(key) ?? match.round, match.round))
    occurrences.set(key, (occurrences.get(key) ?? 0) + 1)
  }
  const legs = new Map<string, MatchLeg>()
  for (const match of matches) {
    const key = pairKey(scopeOf(match), match)
    if (!key || (occurrences.get(key) ?? 0) < 2) continue
    legs.set(match.id, match.round === firstRound.get(key) ? 'Turno' : 'Returno')
  }
  legsCache.set(matches, legs)
  return legs
}

export function legRoundLabel(leg: MatchLeg | undefined, round: number): string {
  return leg ? `${leg} · Rodada ${round}` : `Rodada ${round}`
}

export function groupTitle(competition: Pick<CategoryCompetition, 'category'>, group: Pick<CompetitionGroup, 'name'>): string {
  const { category } = competition
  return category.format === 'round_robin' ? formatLabel('round_robin', leagueLegs(category.rules)) : group.name
}

export function matchPhaseLabel(match: CompetitionMatch, matches: CompetitionMatch[]): string {
  if (match.stage === 'group') return legRoundLabel(matchLegs(matches, other => other.group_id ?? '').get(match.id), match.round)
  if (thirdPlaceMatchIds(matches).has(match.id)) return 'Disputa de 3º lugar'
  return knockoutPhaseLabel(match, matches)
}

function resolved(match: CompetitionMatch): boolean {
  return isDecided(match) || match.status === 'bye'
}

export function slotLabel(match: CompetitionMatch, slot: MatchSlot, matches: CompetitionMatch[]): string {
  const entry = slot === 'a' ? match.entry_a : match.entry_b
  if (entry) return entry.label
  const source = slot === 'a' ? match.source_a : match.source_b
  if (source) return `${source.rank}º do ${source.group_name}`
  const winnerFeeder = matches.find(other => other.next_winner?.match_id === match.id && other.next_winner.slot === slot)
  if (winnerFeeder) return resolved(winnerFeeder) ? 'Sem adversário' : `Vencedor do jogo ${winnerFeeder.number}`
  const loserFeeder = matches.find(other => other.next_loser?.match_id === match.id && other.next_loser.slot === slot)
  if (loserFeeder) return resolved(loserFeeder) ? 'Sem adversário' : `Perdedor do jogo ${loserFeeder.number}`
  return match.stage === 'knockout' && match.round === 1 ? 'Sem adversário' : 'A definir'
}

export function resultLabel(match: CompetitionMatch): string {
  if (match.status === 'bye') return isEmptyBye(match) ? 'Sem jogo' : 'Avanço direto'
  if (match.outcome === 'double_walkover') return 'W.O. duplo'
  if (match.outcome === 'walkover') return 'W.O.'
  if (match.outcome === 'played') return formatScore(match.score?.sets)
  return ''
}

export function winnerLabel(match: CompetitionMatch): string {
  if (!match.winner_slot) return ''
  return (match.winner_slot === 'a' ? match.entry_a?.label : match.entry_b?.label) ?? ''
}

function csvPhase(match: CompetitionMatch, matches: CompetitionMatch[]): string {
  const bracket = matchBracket(match)
  if (!bracket) return 'Grupos'
  return hasSecondChance(matches) ? BRACKET_LABEL[bracket] : 'Mata-mata'
}

export function competitionCsv(competition: CategoryCompetition): string {
  const groupName = new Map(competition.groups.map(group => [group.id, groupTitle(competition, group)]))
  const rows = [...competition.matches]
    .sort((first, second) => first.number - second.number)
    .map(match => [
      competition.category.name,
      csvPhase(match, competition.matches),
      match.group_id ? groupName.get(match.group_id) ?? '' : '',
      matchPhaseLabel(match, competition.matches),
      match.number,
      slotLabel(match, 'a', competition.matches),
      slotLabel(match, 'b', competition.matches),
      isEmptyBye(match) ? 'Sem jogo' : MATCH_STATUS_LABEL[match.status],
      resultLabel(match),
      winnerLabel(match),
    ])
  return toCsv(['Categoria', 'Fase', 'Grupo', 'Rodada', 'Jogo', 'Lado A', 'Lado B', 'Situação', 'Resultado', 'Vencedor'], rows)
}

export function competitionCsvFileName(competition: CategoryCompetition): string {
  const slug = `${competition.championship.name}-${competition.category.name}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `chave-${slug || 'categoria'}.csv`
}
