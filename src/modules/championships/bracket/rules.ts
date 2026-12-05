import type { ChampionshipFormat } from '../types'

export type { ChampionshipFormat }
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
