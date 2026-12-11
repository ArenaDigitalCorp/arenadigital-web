import { instantToLocalInput, localInputIssue } from './datetime'
import type { ConfirmCopy } from './lifecycle'
import type { CircuitLifecycleAction } from './circuit-payload'
import type {
  Circuit,
  CircuitComposition,
  CircuitListItem,
  CircuitRankingCategory,
  CircuitRankingResult,
  CircuitRankingRow,
  CircuitStage,
  CircuitStageCategory,
  CircuitStatus,
  CircuitTiebreaker,
} from './circuit-types'
import type { ChampionshipStatus } from './types'

export const CIRCUIT_WEIGHT_OPTIONS = [50, 100, 150, 200] as const
export const DEFAULT_CIRCUIT_WEIGHT = 100

export type CircuitSituation = CircuitStatus | 'archived'

export const CIRCUIT_SITUATION_LABEL: Record<CircuitSituation, string> = {
  draft: 'Rascunho',
  published: 'Publicado',
  finished: 'Temporada encerrada',
  archived: 'Arquivado',
}

export const CIRCUIT_SITUATION_TONE: Record<CircuitSituation, string> = {
  draft: 'bg-slate-100 text-slate-700',
  published: 'bg-emerald-50 text-emerald-700',
  finished: 'bg-arena-navy-800 text-white',
  archived: 'bg-slate-200 text-slate-600',
}

export const COMPOSITION_CHOICE_LABEL = { single: 'Individual', double: 'Dupla' } as const

export const TIEBREAKER_LABEL: Record<CircuitTiebreaker, string> = {
  firsts: 'Mais primeiros lugares',
  last_stage: 'Melhor colocação na última etapa',
  stages_played: 'Mais etapas disputadas',
}

export function circuitSituation(circuit: Pick<Circuit | CircuitListItem, 'status' | 'archived_at'>): CircuitSituation {
  return circuit.archived_at ? 'archived' : circuit.status
}

export function circuitWritable(circuit: Pick<Circuit, 'status' | 'archived_at'>): boolean {
  return !circuit.archived_at && circuit.status !== 'finished'
}

export function weightLabel(percent: number): string {
  return `×${(percent / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`
}

export function weightOptions(current: number): number[] {
  const options: number[] = [...CIRCUIT_WEIGHT_OPTIONS]
  if (!options.includes(current)) options.push(current)
  return options.sort((left, right) => left - right)
}

export function formatSeasonDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '—'
}

export function stageRankingName(
  category: { name: string; circuit_category_id?: string | null },
  circuitNames: ReadonlyMap<string, string>,
): string | null {
  const name = category.circuit_category_id ? circuitNames.get(category.circuit_category_id) : undefined
  if (!name || name.trim() === category.name.trim()) return null
  return name
}

export function seasonLabel(circuit: Pick<Circuit, 'season_starts_on' | 'season_ends_on'>): string {
  return `${formatSeasonDay(circuit.season_starts_on)} a ${formatSeasonDay(circuit.season_ends_on)}`
}

export function stageDay(startsAt: string | null): string | null {
  const local = instantToLocalInput(startsAt)
  return local ? local.slice(0, 10) : null
}

export function stageInsideSeason(circuit: Pick<Circuit, 'season_starts_on' | 'season_ends_on'>, startsAt: string | null): boolean {
  const day = stageDay(startsAt)
  return day !== null && day >= circuit.season_starts_on && day <= circuit.season_ends_on
}

type ScoringCategory = { draw_status: string; archived_at: string | null }

export function categoryScores(category: ScoringCategory): boolean {
  return category.draw_status === 'completed' && !category.archived_at
}

export function nonScoringCategories<T extends ScoringCategory>(categories: T[]): T[] {
  return categories.filter(category => !category.archived_at && category.draw_status !== 'completed')
}

export function scoringLocked(circuit: Pick<Circuit, 'stages'>): boolean {
  return circuit.stages.some(stage => stage.status === 'finished')
}

export function stageWeightEditable(circuit: Pick<Circuit, 'status' | 'archived_at'>, stage: Pick<CircuitStage, 'status'>): boolean {
  return circuitWritable(circuit) && stage.status !== 'finished' && stage.status !== 'cancelled'
}

const FINAL_CLOSES_CIRCUIT: ChampionshipStatus[] = ['published', 'in_progress', 'finished']

export function closingFinal(circuit: Pick<Circuit, 'stages'>): CircuitStage | null {
  return circuit.stages.find(stage => stage.is_final && FINAL_CLOSES_CIRCUIT.includes(stage.status)) ?? null
}

export function canCreateStage(circuit: Pick<Circuit, 'status' | 'archived_at' | 'categories' | 'stages'>): boolean {
  return circuitWritable(circuit) && circuit.categories.length > 0 && !closingFinal(circuit)
}

export function newStageBlockedReason(circuit: Pick<Circuit, 'status' | 'archived_at' | 'stages'>): string | null {
  if (!circuitWritable(circuit)) return null
  const final = closingFinal(circuit)
  if (!final) return null
  return `A grande final (${final.name || final.code}) já foi publicada. O circuito não aceita etapas novas; se a final for cancelada, volta a aceitar.`
}

export function stageFinalEditable(circuit: Pick<Circuit, 'status' | 'archived_at'>, stage: Pick<CircuitStage, 'status'>): boolean {
  return circuitWritable(circuit) && stage.status === 'draft'
}

export function stageFinalLockedReason(circuit: Pick<Circuit, 'status' | 'archived_at'>, stage: Pick<CircuitStage, 'status' | 'is_final'>): string | null {
  if (stageFinalEditable(circuit, stage)) return null
  const readOnly = circuitReadOnlyReason(circuit)
  if (readOnly) return readOnly
  return stage.is_final
    ? 'A grande final e o critério de classificação só mudam com a etapa em rascunho.'
    : 'A etapa só vira grande final enquanto está em rascunho.'
}

export function circuitLifecycleActions(circuit: Pick<Circuit, 'status' | 'archived_at' | 'stages'>): CircuitLifecycleAction[] {
  if (circuit.archived_at) return []
  if (circuit.status === 'draft') return ['publish', 'archive']
  if (circuit.status === 'published') return ['finish']
  return ['reopen', 'archive']
}

export function openStages(circuit: Pick<Circuit, 'stages'>): CircuitStage[] {
  return circuit.stages.filter(stage => stage.status !== 'finished' && stage.status !== 'cancelled')
}

export function finishedStagesCount(circuit: Pick<Circuit, 'stages'>): number {
  return circuit.stages.filter(stage => stage.status === 'finished').length
}

export function countedStagesTotal(circuit: Pick<Circuit, 'stages'>): number {
  return circuit.stages.filter(stage => stage.status !== 'cancelled').length
}

export type CircuitTab = 'etapas' | 'pontuacao' | 'ranking'

export const CIRCUIT_TABS: CircuitTab[] = ['etapas', 'pontuacao', 'ranking']

export function circuitTabFrom(value: string | string[] | undefined): CircuitTab {
  const tab = Array.isArray(value) ? value[0] : value
  return CIRCUIT_TABS.includes(tab as CircuitTab) ? (tab as CircuitTab) : 'etapas'
}

export function circuitTabLabel(tab: CircuitTab, circuit: Pick<Circuit, 'status'>): string {
  if (tab === 'etapas') return 'Etapas'
  if (tab === 'pontuacao') return 'Pontuação'
  return circuit.status === 'finished' ? 'Classificação final' : 'Ranking'
}

export type RankingTrend = 'up' | 'down' | 'same' | 'new' | 'none'

export function rankingTrend(category: Pick<CircuitRankingCategory, 'has_previous'>, row: Pick<CircuitRankingRow, 'position' | 'previous_position'>): RankingTrend {
  if (!category.has_previous) return 'none'
  if (row.previous_position === null) return 'new'
  if (row.position < row.previous_position) return 'up'
  if (row.position > row.previous_position) return 'down'
  return 'same'
}

export function rankingTrendLabel(trend: RankingTrend, row: Pick<CircuitRankingRow, 'position' | 'previous_position'>): string {
  if (trend === 'new') return 'Entrou no ranking'
  if (trend === 'none') return ''
  if (trend === 'same') return 'Manteve a posição'
  const places = Math.abs((row.previous_position ?? row.position) - row.position)
  const unit = places === 1 ? 'posição' : 'posições'
  return trend === 'up' ? `Subiu ${places} ${unit}` : `Caiu ${places} ${unit}`
}

export function categoryPoints(category: Pick<CircuitRankingCategory, 'rows'>): number {
  return category.rows.reduce((sum, row) => sum + row.total, 0)
}

const pointsFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function formatPoints(value: number): string {
  return pointsFormat.format(value)
}

export function rankingDescription(final: boolean, composition: CircuitComposition): string {
  const kind = COMPOSITION_CHOICE_LABEL[composition].toLowerCase()
  return final
    ? `Classificação final da temporada, ${kind}.`
    : `Soma dos pontos das etapas concluídas até agora, ${kind}. Muda a cada etapa concluída.`
}

export function bestResultsNote(bestResults: number | null): string | null {
  if (bestResults === null) return null
  return bestResults === 1
    ? 'Vale o melhor resultado de cada atleta; riscados são descartes.'
    : `Valem os ${bestResults} melhores resultados de cada atleta; riscados são descartes.`
}

export function tiebreakSummary(tiebreakers: CircuitTiebreaker[]): string {
  return ['Total de pontos', ...tiebreakers.map(item => TIEBREAKER_LABEL[item])].join(' › ')
}

export function placementLabel(placement: number | null, played: boolean): string {
  if (!played) return 'Não disputou'
  return placement === null ? 'Participação' : `${placement}º lugar`
}

export type RankingCell =
  | { kind: 'absent'; title: string }
  | { kind: 'counted' | 'discarded'; title: string; points: number }

export function rankingCell(result: Pick<CircuitRankingResult, 'placement' | 'played' | 'points' | 'counted'> | undefined): RankingCell {
  if (!result?.played) return { kind: 'absent', title: placementLabel(null, false) }
  const label = placementLabel(result.placement, true)
  return result.counted
    ? { kind: 'counted', title: label, points: result.points }
    : { kind: 'discarded', title: `${label} · descartado`, points: result.points }
}

export function stageStartIssue(startsAtLocal: string, circuit: Pick<Circuit, 'season_starts_on' | 'season_ends_on'>): string | null {
  if (!startsAtLocal) return 'Informe a data e o horário da etapa.'
  const issue = localInputIssue(startsAtLocal, 'da etapa')
  if (issue) return issue
  const day = startsAtLocal.slice(0, 10)
  if (day < circuit.season_starts_on || day > circuit.season_ends_on) {
    return `A etapa precisa acontecer dentro da temporada (${seasonLabel(circuit)}).`
  }
  return null
}

export const CIRCUIT_LIFECYCLE_LABEL: Record<CircuitLifecycleAction, string> = {
  publish: 'Publicar circuito',
  finish: 'Encerrar temporada',
  reopen: 'Reabrir temporada',
  archive: 'Arquivar',
}

const CIRCUIT_CONFIRM_COPY: Record<CircuitLifecycleAction, ConfirmCopy> = {
  publish: {
    title: 'Publicar circuito?',
    description: 'Cada etapa continua com a própria publicação. Depois de publicado, o circuito não volta a rascunho.',
    confirmLabel: 'Publicar',
    success: 'Circuito publicado.',
  },
  finish: {
    title: 'Encerrar temporada?',
    description: 'O ranking vira a classificação final e o circuito para de aceitar mudanças. Dá para reabrir a temporada depois.',
    confirmLabel: 'Encerrar temporada',
    success: 'Temporada encerrada.',
  },
  reopen: {
    title: 'Reabrir temporada?',
    description: 'O ranking volta a ser parcial e o circuito aceita mudanças de novo.',
    confirmLabel: 'Reabrir',
    success: 'Temporada reaberta.',
  },
  archive: {
    title: 'Arquivar circuito?',
    description: 'O circuito arquivado não aceita mais nenhuma mudança. Não dá para desfazer.',
    confirmLabel: 'Arquivar',
    success: 'Circuito arquivado.',
  },
}

export function circuitConfirmCopy(action: CircuitLifecycleAction): ConfirmCopy {
  return CIRCUIT_CONFIRM_COPY[action]
}

export function circuitLifecycleBlock(action: CircuitLifecycleAction, circuit: Pick<Circuit, 'stages'>): string | null {
  if (action === 'publish' && circuit.stages.length === 0) return 'Crie ao menos uma etapa antes de publicar o circuito.'
  if ((action === 'finish' || action === 'archive') && openStages(circuit).length > 0) {
    return 'Encerre ou cancele todas as etapas antes.'
  }
  return null
}

export function circuitSportLocked(circuit: Pick<Circuit, 'stages'> | null): boolean {
  return circuit !== null && circuit.stages.length > 0
}

export function circuitReadOnlyReason(circuit: Pick<Circuit, 'status' | 'archived_at'>): string | null {
  if (circuit.archived_at) return 'Circuito arquivado não aceita mudanças.'
  if (circuit.status === 'finished') return 'Temporada encerrada. Reabra a temporada para mudar o circuito.'
  return null
}

export function bestResultsOptions(current: string, stagesTotal: number): number[] {
  const limit = Math.max(10, stagesTotal, Number(current) || 0)
  return Array.from({ length: Math.min(limit, 100) }, (_, index) => index + 1)
}

export function stageScoringNote(stage: Pick<CircuitStage, 'status'>, category: Pick<CircuitStageCategory, 'draw_status' | 'archived_at'>): string | null {
  if (stage.status !== 'finished' || categoryScores(category)) return null
  return category.archived_at ? 'Não pontuou: categoria arquivada.' : 'Não pontuou: a chave não foi concluída.'
}
