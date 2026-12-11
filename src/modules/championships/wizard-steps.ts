import type { Circuit } from './circuit-types'
import { stageStartIssue } from './circuit-view'
import { localInputIssue, localInputToInstant } from './datetime'
import type { ChampionshipDraft } from './payload'
import { draftLastDay, publishTicketingIssues, type TicketingDraft } from './ticketing-draft'
import type { Championship } from './types'

export const WIZARD_STEPS = [
  { id: 'basic', title: 'Informações básicas', description: 'Nome, descrição, capa e organização' },
  { id: 'categories', title: 'Modalidades e categorias', description: 'Divisões competitivas independentes' },
  { id: 'schedule', title: 'Data, horário e local', description: 'Período de realização e endereço' },
  { id: 'participation', title: 'Inscrição paga e bilheteria', description: 'Regras de inscrição, valores e ingressos' },
  { id: 'regulation', title: 'Regulamento', description: 'Regras, orientações e cancelamento' },
  { id: 'review', title: 'Revisão e publicação', description: 'Confira tudo antes de publicar' },
] as const

export type WizardStepId = (typeof WIZARD_STEPS)[number]['id']

export interface WizardStepState {
  current: boolean
  done: boolean
  error: boolean
}

function activeCategoryCount(championship: Championship | null): number {
  return championship ? championship.categories.filter(category => !category.archived_at).length : 0
}

function chargesSomeCategory(championship: Championship | null): boolean {
  return Boolean(championship?.categories.some(category => !category.archived_at && Number(category.fee) > 0))
}

export type StageSeason = Pick<Circuit, 'season_starts_on' | 'season_ends_on'>

export const CANCELLATION_POLICY_REQUIRED = 'Informe a política de cancelamento. Ela é obrigatória para inscrição paga e bilheteria.'

export function stepIssues(
  id: WizardStepId,
  draft: ChampionshipDraft,
  championship: Championship | null,
  ticketing: TicketingDraft | null = null,
  season: StageSeason | null = null,
): string[] {
  const issues: string[] = []
  if (id === 'basic') {
    if (draft.name.trim().length < 3) issues.push('Informe um nome com pelo menos 3 caracteres.')
    if (draft.description.trim().length < 10) issues.push('Descreva em pelo menos 10 caracteres. É o que o público lê primeiro.')
    if (!draft.organizerDisplayName.trim()) issues.push('Informe o organizador.')
    const stageIssue = season ? stageStartIssue(draft.startsAt, season) : null
    if (stageIssue) issues.push(stageIssue)
  }
  if (id === 'categories' && activeCategoryCount(championship) === 0) {
    issues.push('Crie ao menos uma categoria competitiva.')
  }
  if (id === 'schedule') {
    const startsAt = localInputToInstant(draft.startsAt)
    const endsAt = localInputToInstant(draft.endsAt)
    const startIssue = draft.startsAt ? localInputIssue(draft.startsAt, 'de início') : 'Informe a data e o horário de início.'
    const endIssue = localInputIssue(draft.endsAt, 'de término')
    if (startIssue) issues.push(startIssue)
    if (endIssue) issues.push(endIssue)
    if (startsAt && endsAt && endsAt < startsAt) issues.push('A data de término deve ser posterior ao início.')
    const stageIssue = season && startsAt ? stageStartIssue(draft.startsAt, season) : null
    if (stageIssue) issues.push(stageIssue)
    if (draft.locationKind === 'other' && !draft.locationDetails.trim()) issues.push('Informe o endereço do local.')
  }
  if (id === 'participation') {
    if (draft.participationMode === 'paid' && !chargesSomeCategory(championship)) {
      issues.push('Defina o valor de inscrição em ao menos uma categoria.')
    }
    if (ticketing) issues.push(...publishTicketingIssues(ticketing, draftLastDay(draft)).map(issue => issue.message))
  }
  if (id === 'regulation' && (draft.participationMode === 'paid' || ticketing?.enabled) && !draft.cancellationPolicy.trim()) {
    issues.push(CANCELLATION_POLICY_REQUIRED)
  }
  return issues
}

export function pendingSteps(
  draft: ChampionshipDraft,
  championship: Championship | null,
  ticketing: TicketingDraft | null = null,
  season: StageSeason | null = null,
): WizardStepId[] {
  return WIZARD_STEPS.filter(step => stepIssues(step.id, draft, championship, ticketing, season).length > 0).map(step => step.id)
}

export function stepStates(
  current: number,
  attempted: ReadonlySet<WizardStepId>,
  draft: ChampionshipDraft,
  championship: Championship | null,
  ticketing: TicketingDraft | null = null,
  season: StageSeason | null = null,
): WizardStepState[] {
  return WIZARD_STEPS.map((step, index) => {
    const valid = stepIssues(step.id, draft, championship, ticketing, season).length === 0
    return {
      current: index === current,
      done: index < current && valid,
      error: attempted.has(step.id) && !valid,
    }
  })
}
