import type { ChampionshipFormat } from '../types'

export type { ChampionshipFormat }
export const MIN_SECOND_CHANCE_ENTRIES = 4
export const MAX_SECOND_CHANCE_ENTRIES = 512

export function isSecondChanceFormat(format: ChampionshipFormat): boolean {
  return format === 'repechage' || format === 'double_elimination'
}

export function secondChanceByeNotice(format: ChampionshipFormat, byes: number): string | null {
  if (byes <= 0) return null
  const advance = byes === 1
    ? '1 inscrição avança direto para a 2ª rodada da chave principal, sem jogo na 1ª.'
    : `${byes} inscrições avançam direto para a 2ª rodada da chave principal, sem jogo na 1ª.`
  if (format === 'repechage') return `${advance} A repescagem só recebe quem perde na 1ª rodada; quem avança direto e perde depois não tem segunda chance.`
  return advance
}

export type Tiebreaker = 'head_to_head' | 'set_diff' | 'game_diff' | 'games_won' | 'sets_won' | 'wins'

export interface FormatRules {
  sets_to_win: number
  games_per_set: number
  win_by: number
  set_cap: number | null
  decider: 'set' | 'super_tiebreak'
  decider_points: number
  points_win: number
  points_loss: number
  tiebreakers: Tiebreaker[]
  third_place?: boolean
  group_size?: number
  qualifiers_per_group?: number
  legs?: number
}

export type LeagueLegs = 1 | 2

export const MAX_RETURN_LEG_ENTRIES = 32
export const MAX_ROUND_ROBIN_ENTRIES = 45

export function leagueLegs(source: { legs?: unknown } | null | undefined): LeagueLegs {
  return source?.legs === 2 ? 2 : 1
}

export const DEFAULT_TIEBREAKERS: Tiebreaker[] = ['head_to_head', 'set_diff', 'game_diff', 'games_won']

export const TIEBREAKER_LABEL: Record<Tiebreaker, string> = {
  head_to_head: 'Confronto direto',
  set_diff: 'Saldo de sets',
  game_diff: 'Saldo de games',
  games_won: 'Games pró',
  sets_won: 'Sets pró',
  wins: 'Vitórias',
}

export type ScoringPreset = 'one_set' | 'best_of_three' | 'best_of_three_super_tiebreak'

export const SCORING_PRESETS: { value: ScoringPreset; label: string }[] = [
  { value: 'one_set', label: '1 set' },
  { value: 'best_of_three', label: 'Melhor de 3 sets' },
  { value: 'best_of_three_super_tiebreak', label: 'Melhor de 3 com super tie-break' },
]

export function scoringPresetFrom(config: Record<string, unknown> | null | undefined): ScoringPreset {
  const sets = typeof config?.sets_to_win === 'number' ? config.sets_to_win : 1
  if (sets < 2) return 'one_set'
  return config?.decider === 'super_tiebreak' ? 'best_of_three_super_tiebreak' : 'best_of_three'
}

export function scoringConfigFor(preset: ScoringPreset): { sets_to_win: number; decider: 'set' | 'super_tiebreak' } {
  if (preset === 'one_set') return { sets_to_win: 1, decider: 'set' }
  return { sets_to_win: 2, decider: preset === 'best_of_three_super_tiebreak' ? 'super_tiebreak' : 'set' }
}

export function describeScoring(rules: FormatRules): string {
  const sets = rules.sets_to_win === 1 ? '1 set' : `Melhor de ${rules.sets_to_win * 2 - 1} sets`
  const decider = rules.decider === 'super_tiebreak' ? `, super tie-break de ${rules.decider_points} no decisivo` : ''
  return `${sets} de ${rules.games_per_set} games${decider}`
}
