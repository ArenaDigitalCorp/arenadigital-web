import { formatPoints, weightLabel, type RankingTrend } from '@/modules/championships/circuit-view'
import { formatChampionshipDate } from '@/modules/championships/datetime'
import { finalEligibilityLabel } from '@/modules/championships/final-eligibility'
import { championshipPath, type PublicCircuitTab } from './paths'
import type {
  PublicCircuit,
  PublicCircuitCategory,
  PublicCircuitColumn,
  PublicCircuitResult,
  PublicCircuitRow,
  PublicCircuitStage,
  PublicCircuitStanding,
  PublicStageCircuit,
} from './types'

export const UNAVAILABLE_STAGE_LABEL = 'Etapa indisponível'

export const TREND_GLYPH: Record<Exclude<RankingTrend, 'none'>, string> = {
  up: '▲',
  down: '▼',
  same: '–',
  new: '●',
}

export function stageCircuitLabel(circuit: Pick<PublicStageCircuit, 'name' | 'is_final'>): string {
  return `${circuit.is_final ? 'Grande final' : 'Etapa'} · ${circuit.name}`
}

export function circuitTabLabel(tab: PublicCircuitTab, circuit: Pick<PublicCircuit, 'status' | 'stages' | 'ranking'>): string {
  if (tab === 'etapas') return `Etapas (${circuit.stages.length})`
  if (tab === 'categorias') return `Categorias (${circuit.ranking.categories.length})`
  return circuit.status === 'finished' ? 'Classificação final' : 'Ranking'
}

export function selectRankingCategory(categories: PublicCircuitCategory[], requestedId: string | null): PublicCircuitCategory | null {
  return categories.find(category => category.id === requestedId) ?? categories[0] ?? null
}

export function athletesInRankingLabel(category: Pick<PublicCircuitCategory, 'rows'>): string {
  const count = category.rows.length
  return `${count} ${count === 1 ? 'atleta' : 'atletas'} no ranking`
}

export function standingLabel(me: PublicCircuitStanding): string {
  return `Sua posição: ${me.position}º, ${formatPoints(me.total)} pts`
}

export function columnLabel(column: PublicCircuitColumn): string {
  return column.state === 'blocked' ? UNAVAILABLE_STAGE_LABEL : column.name
}

export function columnHref(column: PublicCircuitColumn): string | null {
  return column.state === 'visible' ? championshipPath(column.championship_id) : null
}

function shortDay(value: string | null): string | null {
  const day = formatChampionshipDate(value)
  return day === '—' ? null : day.slice(0, 5)
}

export function columnDetail(column: PublicCircuitColumn): string | null {
  if (column.state === 'blocked') return null
  return [column.is_final ? 'Grande final' : null, shortDay(column.starts_at), `peso ${weightLabel(column.weight_percent)}`].filter(Boolean).join(' · ')
}

export function lastStageLabel(category: Pick<PublicCircuitCategory, 'last_stage'>, columns: PublicCircuitColumn[]): string | null {
  const column = columns.find(item => item.key === category.last_stage)
  return column ? `Última etapa no ranking: ${columnLabel(column)}` : null
}

export function resultsByStage(row: Pick<PublicCircuitRow, 'results'>): Map<number, PublicCircuitResult> {
  return new Map(row.results.map(result => [result.stage, result]))
}

export function stageFinalLabel(stage: Pick<PublicCircuitStage, 'is_final' | 'final_eligibility'>): string | null {
  if (!stage.is_final) return null
  return `Grande final · ${finalEligibilityLabel(stage.final_eligibility)}`
}

export function scoringTableLabel(table: number[]): string {
  return table.map((value, index) => `${index + 1}º ${formatPoints(value)}`).join(' · ')
}

export function participationLabel(points: number): string | null {
  if (points <= 0) return null
  return `Quem disputa a etapa e fica fora da tabela recebe ${formatPoints(points)} ${points === 1 ? 'ponto' : 'pontos'} de participação.`
}
