import type { FormatRules } from './rules'

export type SetScore = [number, number]

export interface ScoreSummary {
  sets: SetScore[]
  sets_a: number
  sets_b: number
  games_a: number
  games_b: number
  winner_slot: 'a' | 'b'
}

export type ScoreValidation = { ok: true; score: ScoreSummary } | { ok: false; error: string }

export const INVALID_SCORE_MESSAGE = 'Placar inválido para as regras desta categoria.'

export function maxSets(rules: FormatRules): number {
  return rules.sets_to_win * 2 - 1
}

export function isSuperTiebreakSet(rules: FormatRules, index: number): boolean {
  return rules.decider === 'super_tiebreak' && index === maxSets(rules) - 1
}

function validSet(rules: FormatRules, index: number, high: number, low: number): boolean {
  if (isSuperTiebreakSet(rules, index)) {
    if (high < rules.decider_points) return false
    return high === rules.decider_points ? high - low >= 2 : high - low === 2
  }
  if (high < rules.games_per_set) return false
  if (rules.set_cap !== null && high > rules.set_cap) return false
  if (high === rules.games_per_set) return high - low >= rules.win_by
  if (rules.win_by === 1) return false
  if (rules.set_cap !== null && high === rules.set_cap) return low === rules.set_cap - 1 || high - low === 2
  return high - low === 2
}

export function validateScore(rules: FormatRules, sets: SetScore[]): ScoreValidation {
  const invalid: ScoreValidation = { ok: false, error: INVALID_SCORE_MESSAGE }
  if (sets.length < 1 || sets.length > maxSets(rules)) return invalid
  let setsA = 0
  let setsB = 0
  let gamesA = 0
  let gamesB = 0
  for (const [index, set] of sets.entries()) {
    if (setsA === rules.sets_to_win || setsB === rules.sets_to_win) return invalid
    const [a, b] = set
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a === b) return invalid
    if (!validSet(rules, index, Math.max(a, b), Math.min(a, b))) return invalid
    if (isSuperTiebreakSet(rules, index)) {
      if (a > b) gamesA += 1
      else gamesB += 1
    } else {
      gamesA += a
      gamesB += b
    }
    if (a > b) setsA += 1
    else setsB += 1
  }
  if (setsA !== rules.sets_to_win && setsB !== rules.sets_to_win) return invalid
  return {
    ok: true,
    score: {
      sets: sets.map(([a, b]) => [a, b]),
      sets_a: setsA,
      sets_b: setsB,
      games_a: gamesA,
      games_b: gamesB,
      winner_slot: setsA === rules.sets_to_win ? 'a' : 'b',
    },
  }
}

export function formatScore(sets: SetScore[] | null | undefined): string {
  if (!sets?.length) return ''
  return sets.map(([a, b]) => `${a}-${b}`).join(' ')
}
