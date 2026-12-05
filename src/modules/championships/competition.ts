import { toCsv } from './bracket/csv'
import { formatScore } from './bracket/score'
import type { CategoryCompetition, CompetitionMatch, DrawStatus, MatchSlot, MatchStatus } from './types'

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

export function categoryLocked(category: { draw_status: string }): boolean {
  return category.draw_status !== 'pending'
}

export function isDecided(match: Pick<CompetitionMatch, 'status'>): boolean {
  return match.status === 'completed' || match.status === 'walkover'
}

export function thirdPlaceMatchIds(matches: CompetitionMatch[]): Set<string> {
  return new Set(matches.flatMap(match => (match.next_loser ? [match.next_loser.match_id] : [])))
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
  return matches.reduce((max, match) => (match.stage === 'knockout' ? Math.max(max, match.round) : max), 0)
}

export function matchPhaseLabel(match: CompetitionMatch, matches: CompetitionMatch[]): string {
  if (match.stage === 'group') return `Rodada ${match.round}`
  if (thirdPlaceMatchIds(matches).has(match.id)) return 'Disputa de 3º lugar'
  return knockoutRoundLabel(match.round, maxKnockoutRound(matches))
}

export function slotLabel(match: CompetitionMatch, slot: MatchSlot, matches: CompetitionMatch[]): string {
  const entry = slot === 'a' ? match.entry_a : match.entry_b
  if (entry) return entry.label
  const source = slot === 'a' ? match.source_a : match.source_b
  if (source) return `${source.rank}º do ${source.group_name}`
  const winnerFeeder = matches.find(other => other.next_winner?.match_id === match.id && other.next_winner.slot === slot)
  if (winnerFeeder) return `Vencedor do jogo ${winnerFeeder.number}`
  const loserFeeder = matches.find(other => other.next_loser?.match_id === match.id && other.next_loser.slot === slot)
  if (loserFeeder) return `Perdedor do jogo ${loserFeeder.number}`
  return match.stage === 'knockout' && match.round === 1 ? 'Sem adversário' : 'A definir'
}

export function resultLabel(match: CompetitionMatch): string {
  if (match.status === 'bye') return 'Avanço direto'
  if (match.outcome === 'double_walkover') return 'W.O. duplo'
  if (match.outcome === 'walkover') return 'W.O.'
  if (match.outcome === 'played') return formatScore(match.score?.sets)
  return ''
}

export function winnerLabel(match: CompetitionMatch): string {
  if (!match.winner_slot) return ''
  return (match.winner_slot === 'a' ? match.entry_a?.label : match.entry_b?.label) ?? ''
}

export function competitionCsv(competition: CategoryCompetition): string {
  const groupName = new Map(competition.groups.map(group => [group.id, group.name]))
  const rows = [...competition.matches]
    .sort((first, second) => first.number - second.number)
    .map(match => [
      competition.category.name,
      match.stage === 'group' ? 'Grupos' : 'Mata-mata',
      match.group_id ? groupName.get(match.group_id) ?? '' : '',
      matchPhaseLabel(match, competition.matches),
      match.number,
      slotLabel(match, 'a', competition.matches),
      slotLabel(match, 'b', competition.matches),
      MATCH_STATUS_LABEL[match.status],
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
