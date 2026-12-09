import type { CircuitComposition, CircuitRankingRow, CircuitStage, FinalEligibility, FinalEligibilityKind } from './circuit-types'
import type { ChampionshipStatus } from './types'

const integerFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

const FORECAST_STATUSES: ChampionshipStatus[] = ['draft', 'published']

export const FINAL_ELIGIBILITY_CHOICE_LABEL: Record<'free' | FinalEligibilityKind, string> = {
  free: 'Livre',
  top_n: 'Top N do ranking',
  min_points: 'Pontuação mínima',
}

type EligibilitySource = Pick<CircuitStage, 'is_final' | 'final_eligibility' | 'final_eligibility_value'>

export function finalEligibilityOf(stage: EligibilitySource): FinalEligibility | null {
  const kind = stage.final_eligibility ?? null
  const value = stage.final_eligibility_value ?? null
  if (!stage.is_final || kind === null || value === null) return null
  return { kind, value }
}

export function finalEligibilityLabel(eligibility: FinalEligibility | null): string {
  if (!eligibility) return 'Livre'
  const value = integerFormat.format(eligibility.value)
  if (eligibility.kind === 'top_n') return `Top ${value}`
  return `Mínimo de ${value} ${eligibility.value === 1 ? 'ponto' : 'pontos'}`
}

export function finalEligibilityRule(eligibility: FinalEligibility): string {
  const value = integerFormat.format(eligibility.value)
  if (eligibility.kind === 'top_n') {
    return eligibility.value === 1 ? 'o primeiro do ranking do circuito' : `os ${value} primeiros do ranking do circuito`
  }
  return eligibility.value === 1 ? 'pelo menos 1 ponto no ranking do circuito' : `pelo menos ${value} pontos no ranking do circuito`
}

export function meetsFinalEligibility(eligibility: FinalEligibility, row: Pick<CircuitRankingRow, 'position' | 'total'>): boolean {
  return eligibility.kind === 'top_n' ? row.position <= eligibility.value : row.total >= eligibility.value
}

export function qualifiedAthletes(eligibility: FinalEligibility, rows: Pick<CircuitRankingRow, 'position' | 'total'>[]): number {
  return rows.filter(row => meetsFinalEligibility(eligibility, row)).length
}

export interface FinalForecast {
  stage: CircuitStage
  eligibility: FinalEligibility
}

export function finalForecast(stages: CircuitStage[]): FinalForecast | null {
  const stage = stages.find(item => item.is_final && FORECAST_STATUSES.includes(item.status))
  const eligibility = stage ? finalEligibilityOf(stage) : null
  return stage && eligibility ? { stage, eligibility } : null
}

export function finalForecastCaption({ stage, eligibility }: FinalForecast): string {
  const rule = `Critério de ${stage.name || stage.code}: ${finalEligibilityRule(eligibility)}.`
  return stage.status === 'published'
    ? `${rule} A final já está publicada e as outras etapas terminaram, então a conta não muda mais.`
    : `${rule} A conta usa o ranking de hoje e muda a cada etapa concluída.`
}

export function finalForecastHeadline(eligibility: FinalEligibility, rows: Pick<CircuitRankingRow, 'position' | 'total'>[]): string {
  const count = qualifiedAthletes(eligibility, rows)
  return `Hoje, ${count} ${count === 1 ? 'atleta se classificaria' : 'atletas se classificariam'}`
}

export function finalEligibilityNotes(eligibility: FinalEligibility, composition: CircuitComposition | null): string[] {
  const notes: string[] = []
  if (eligibility.kind === 'top_n') notes.push('Quem empata no corte também se classifica.')
  if (composition === 'double') notes.push('Na dupla, os dois atletas precisam atender ao critério.')
  notes.push('As vagas da categoria na final são preenchidas por ordem de inscrição.')
  return notes
}

export function hasDoubleCategory(categories: { composition: string; registration_state?: string }[]): boolean {
  return categories.some(category => category.composition === 'double' && category.registration_state !== 'archived')
}

export function publicFinalEligibilityLines(eligibility: FinalEligibility, hasDouble: boolean): string[] {
  const value = integerFormat.format(eligibility.value)
  const rule =
    eligibility.kind === 'top_n'
      ? eligibility.value === 1
        ? 'Inscrição só para o primeiro do ranking do circuito em cada categoria. Quem empata no corte também pode se inscrever.'
        : `Inscrição só para os ${value} primeiros do ranking do circuito em cada categoria. Quem empata no corte também pode se inscrever.`
      : `Inscrição só para quem tem pelo menos ${value} ${eligibility.value === 1 ? 'ponto' : 'pontos'} no ranking do circuito da categoria.`
  const vacancies = 'As vagas são preenchidas por ordem de inscrição.'
  return [rule, hasDouble ? `Em dupla, os dois atletas precisam atender ao critério. ${vacancies}` : vacancies]
}
