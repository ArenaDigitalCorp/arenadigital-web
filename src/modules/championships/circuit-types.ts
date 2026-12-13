import type { ChampionshipFormat, ChampionshipStatus, DrawStatus, LocationKind } from './types'

export type CircuitStatus = 'draft' | 'published' | 'finished'
export type CircuitComposition = 'single' | 'double'
export type CircuitTiebreaker = 'firsts' | 'last_stage' | 'stages_played'
export type FinalEligibilityKind = 'top_n' | 'min_points'

export interface FinalEligibility {
  kind: FinalEligibilityKind
  value: number
}

export interface CircuitScoring {
  table: number[]
  participation: number
  best_results: number | null
  tiebreakers: CircuitTiebreaker[]
}

export interface CircuitCategory {
  id: string
  name: string
  composition: CircuitComposition
  position: number
  revision: number
  in_use: boolean
}

export interface CircuitStageCategory {
  id: string
  name: string
  circuit_category_id: string | null
  format: ChampionshipFormat
  draw_status: DrawStatus
  archived_at: string | null
}

export interface CircuitStage {
  championship_id: string
  code: string
  name: string
  status: ChampionshipStatus
  starts_at: string | null
  ends_at: string | null
  location_kind: LocationKind
  blocked_at: string | null
  archived_at: string | null
  revision: number
  weight_percent: number
  is_final: boolean
  final_eligibility?: FinalEligibilityKind | null
  final_eligibility_value?: number | null
  categories: CircuitStageCategory[]
}

export interface Circuit {
  id: string
  arena_id: string
  code: string
  name: string
  description: string | null
  sport_id: string
  sport_name: string | null
  season_starts_on: string
  season_ends_on: string
  scoring: CircuitScoring
  status: CircuitStatus
  revision: number
  published_at: string | null
  finished_at: string | null
  archived_at: string | null
  created_at: string
  updated_at: string
  categories: CircuitCategory[]
  stages: CircuitStage[]
}

export interface CircuitListItem {
  id: string
  code: string
  name: string
  sport_id: string
  sport_name: string | null
  season_starts_on: string
  season_ends_on: string
  status: CircuitStatus
  archived_at: string | null
  revision: number
  created_at: string
  updated_at: string
  categories_count: number
  stages_count: number
  finished_stages_count: number
}

export interface CircuitRankingResult {
  championship_id: string
  placement: number | null
  played: boolean
  points: number
  counted: boolean
}

export interface CircuitRankingRow {
  athlete_id: string | null
  guest_email?: string | null
  name: string | null
  position: number
  previous_position: number | null
  total: number
  firsts: number
  stages_played: number
  last_stage_placement: number | null
  results: CircuitRankingResult[]
}

export interface CircuitRankingCategory {
  id: string
  name: string
  composition: CircuitComposition
  position: number
  last_stage_id: string | null
  has_previous: boolean
  rows: CircuitRankingRow[]
}

export interface CircuitRankingStage {
  championship_id: string
  code: string
  name: string
  starts_at: string | null
  weight_percent: number
  is_final: boolean
  blocked_at: string | null
  archived_at: string | null
}

export interface CircuitRanking {
  circuit_id: string
  revision: number
  scoring: CircuitScoring
  stages: CircuitRankingStage[]
  categories: CircuitRankingCategory[]
}

export interface ChampionshipCircuitLink {
  circuit_id: string
  code: string
  name: string
  status: CircuitStatus
  archived_at: string | null
  revision: number
  sport_id: string
  season_starts_on: string
  season_ends_on: string
  weight_percent: number
  is_final: boolean
  final_eligibility?: FinalEligibilityKind | null
  final_eligibility_value?: number | null
  categories: { id: string; name: string; composition: CircuitComposition; position: number }[]
}

export interface ChampionshipCircuitBadge {
  circuit_id: string
  code: string
  name: string
  weight_percent: number
  is_final: boolean
}
