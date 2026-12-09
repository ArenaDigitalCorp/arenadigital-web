'use server'

import { assertArenaResourceAccess } from '@/lib/server-auth'
import { generateDraw } from './bracket/generate'
import { validateScore } from './bracket/score'
import { championshipFailure, ChampionshipActionError } from './errors'
import {
  cancelChampionshipInputSchema,
  cancelRegistrationInputSchema,
  categoryPayloadSchema,
  championshipPayloadSchema,
  courtWindowInputSchema,
  deleteDraftInputSchema,
  discardDrawInputSchema,
  drawInputSchema,
  duplicateInputSchema,
  entryInputSchema,
  lifecycleInputSchema,
  matchResultInputSchema,
  registrationSeedInputSchema,
  releaseCourtWindowInputSchema,
  renameTeamInputSchema,
  reopenResultInputSchema,
  scheduleMatchesInputSchema,
  scheduleSettingsInputSchema,
} from './payload'
import { ChampionshipPixError, invokeChampionshipPix } from './pix-edge'
import { localInputToInstant } from './datetime'
import { CHAMPIONSHIP_NOT_FOUND, ownedChampionship } from './ownership'
import { championshipRpc } from './server'
import type {
  ActionResult,
  CategoryCompetition,
  Championship,
  ChampionshipListItem,
  ChampionshipRegistration,
  ChampionshipSchedule,
  CompetitionWriteResult,
  DeletedChampionship,
  PendingRefund,
  PendingTicketRefund,
  ProcessRefundsResult,
} from './types'

const NOT_FOUND = CHAMPIONSHIP_NOT_FOUND

function sameArena(arenaId: string, championship: Championship): Championship {
  if (championship.arena_id !== arenaId) throw new ChampionshipActionError(NOT_FOUND, 'P0002')
  return championship
}

const CATEGORY_NOT_FOUND = 'Categoria não encontrada.'
const MATCH_NOT_FOUND = 'Partida não encontrada.'

async function ownedCompetition(arenaId: string, categoryId: string): Promise<CategoryCompetition> {
  const competition = await championshipRpc('get_championship_category_competition', { p_category_id: categoryId })
  if (competition.championship.arena_id !== arenaId) throw new ChampionshipActionError(CATEGORY_NOT_FOUND, 'P0002')
  return competition
}

export async function listChampionshipsAction(arenaId: string): Promise<ActionResult<ChampionshipListItem[]>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const data = await championshipRpc('list_arena_championships', { p_arena_id: arenaId })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar os campeonatos.')
  }
}

export async function getChampionshipAction(arenaId: string, championshipId: string): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    return { success: true, data: await ownedChampionship(arenaId, championshipId) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar o campeonato.')
  }
}

export async function saveChampionshipAction(
  arenaId: string,
  championshipId: string | null,
  expectedRevision: number | null,
  payload: unknown,
): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = championshipPayloadSchema.parse(payload)
    const data = await championshipRpc('save_championship', {
      p_arena_id: arenaId,
      p_championship_id: championshipId,
      p_expected_revision: championshipId ? expectedRevision : null,
      p_payload: parsed,
    })
    return { success: true, data: sameArena(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar o campeonato.')
  }
}

export async function saveChampionshipCategoryAction(
  arenaId: string,
  championshipId: string,
  categoryId: string | null,
  expectedRevision: number | null,
  payload: unknown,
): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    await ownedChampionship(arenaId, championshipId)
    const parsed = categoryPayloadSchema.parse(payload)
    const data = await championshipRpc('save_championship_category', {
      p_championship_id: championshipId,
      p_category_id: categoryId,
      p_expected_revision: categoryId ? expectedRevision : null,
      p_payload: parsed,
    })
    return { success: true, data: sameArena(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar a categoria.')
  }
}

export async function archiveChampionshipCategoryAction(
  arenaId: string,
  categoryId: string,
  expectedRevision: number,
): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const data = await championshipRpc('archive_championship_category', {
      p_category_id: categoryId,
      p_expected_revision: expectedRevision,
    })
    return { success: true, data: sameArena(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível arquivar a categoria.')
  }
}

export async function publishChampionshipAction(
  arenaId: string,
  championshipId: string,
  expectedRevision: number,
): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    await ownedChampionship(arenaId, championshipId)
    const data = await championshipRpc('publish_championship', {
      p_championship_id: championshipId,
      p_expected_revision: expectedRevision,
    })
    return { success: true, data: sameArena(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível publicar o campeonato.')
  }
}

export async function cancelChampionshipAction(arenaId: string, input: unknown): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = cancelChampionshipInputSchema.parse(input)
    await ownedChampionship(arenaId, parsed.championshipId)
    const data = await championshipRpc('cancel_championship', {
      p_championship_id: parsed.championshipId,
      p_expected_revision: parsed.expectedRevision,
      p_reason: parsed.reason,
      p_refund_paid: parsed.refundPaid,
    })
    return { success: true, data: sameArena(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível cancelar o campeonato.')
  }
}

export async function changeChampionshipLifecycleAction(arenaId: string, input: unknown): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = lifecycleInputSchema.parse(input)
    await ownedChampionship(arenaId, parsed.championshipId)
    const target = { p_championship_id: parsed.championshipId, p_expected_revision: parsed.expectedRevision }
    const data = await (() => {
      switch (parsed.action) {
        case 'close_registrations':
          return championshipRpc('set_championship_registrations_closed', { ...target, p_closed: true })
        case 'reopen_registrations':
          return championshipRpc('set_championship_registrations_closed', { ...target, p_closed: false })
        case 'finish':
          return championshipRpc('finish_championship', target)
        case 'reopen':
          return championshipRpc('reopen_championship', target)
        case 'revert':
          return championshipRpc('revert_championship_to_draft', target)
        case 'archive':
          return championshipRpc('archive_championship', target)
      }
    })()
    return { success: true, data: sameArena(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível atualizar o campeonato.')
  }
}

export async function deleteChampionshipDraftAction(arenaId: string, input: unknown): Promise<ActionResult<DeletedChampionship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = deleteDraftInputSchema.parse(input)
    await ownedChampionship(arenaId, parsed.championshipId)
    const data = await championshipRpc('delete_championship_draft', {
      p_championship_id: parsed.championshipId,
      p_expected_revision: parsed.expectedRevision,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível excluir o rascunho.')
  }
}

export async function duplicateChampionshipAction(arenaId: string, input: unknown): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = duplicateInputSchema.parse(input)
    await ownedChampionship(arenaId, parsed.championshipId)
    const data = await championshipRpc('duplicate_championship', { p_championship_id: parsed.championshipId })
    return { success: true, data: sameArena(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível duplicar o campeonato.')
  }
}

export async function registerChampionshipEntryAction(
  arenaId: string,
  input: unknown,
): Promise<ActionResult<ChampionshipRegistration & { replayed?: boolean }>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = entryInputSchema.parse(input)
    const data = await championshipRpc('backoffice_register_championship_entry', {
      p_category_id: parsed.categoryId,
      p_athlete_ids: parsed.athleteIds,
      p_operation_id: parsed.operationId,
      p_payment_method_id: parsed.paymentMethodId,
      p_team_name: parsed.teamName,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível inscrever os atletas.')
  }
}

export async function confirmChampionshipCashAction(
  arenaId: string,
  registrationId: string,
  paymentMethodId: string,
): Promise<ActionResult<ChampionshipRegistration & { replayed?: boolean }>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    if (!paymentMethodId) throw new ChampionshipActionError('Escolha a forma de pagamento.')
    const data = await championshipRpc('confirm_championship_registration_cash', {
      p_registration_id: registrationId,
      p_payment_method_id: paymentMethodId,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível confirmar o pagamento.')
  }
}

export async function cancelChampionshipRegistrationAction(
  arenaId: string,
  input: unknown,
): Promise<ActionResult<ChampionshipRegistration>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = cancelRegistrationInputSchema.parse(input)
    const data = await championshipRpc('cancel_championship_registration', {
      p_registration_id: parsed.registrationId,
      p_reason: parsed.reason,
      p_refund: parsed.refund,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível cancelar a inscrição.')
  }
}

export async function setRegistrationSeedAction(arenaId: string, input: unknown): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = registrationSeedInputSchema.parse(input)
    const data = await championshipRpc('set_championship_registration_seed', {
      p_registration_id: parsed.registrationId,
      p_expected_revision: parsed.expectedRevision,
      p_seed: parsed.seed,
    })
    return { success: true, data: sameArena(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível definir o cabeça de chave.')
  }
}

export async function renameChampionshipTeamAction(arenaId: string, input: unknown): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = renameTeamInputSchema.parse(input)
    const data = await championshipRpc('rename_championship_team', {
      p_registration_id: parsed.registrationId,
      p_expected_revision: parsed.expectedRevision,
      p_team_name: parsed.teamName,
    })
    return { success: true, data: sameArena(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível corrigir o nome da equipe.')
  }
}

export async function getCategoryCompetitionAction(arenaId: string, categoryId: string): Promise<ActionResult<CategoryCompetition>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    return { success: true, data: await ownedCompetition(arenaId, categoryId) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar a chave.')
  }
}

export async function generateDrawAction(
  arenaId: string,
  input: unknown,
): Promise<ActionResult<{ competition: CompetitionWriteResult; warnings: string[] }>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = drawInputSchema.parse(input)
    const current = await ownedCompetition(arenaId, parsed.categoryId)
    const generated = generateDraw({
      format: current.category.format,
      rules: current.category.rules,
      entries: current.entries.map(entry => ({ id: entry.id, seed: entry.seed })),
      seed: parsed.operationId,
    })
    if (!generated.ok) throw new ChampionshipActionError(generated.error)
    const competition = await championshipRpc('persist_championship_category_draw', {
      p_category_id: parsed.categoryId,
      p_expected_revision: parsed.expectedRevision,
      p_draw: generated.draw,
      p_operation_id: parsed.operationId,
    })
    return { success: true, data: { competition, warnings: generated.warnings } }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível gerar a chave.')
  }
}

export async function discardDrawAction(arenaId: string, input: unknown): Promise<ActionResult<CompetitionWriteResult>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = discardDrawInputSchema.parse(input)
    await ownedCompetition(arenaId, parsed.categoryId)
    const data = await championshipRpc('discard_championship_category_draw', {
      p_category_id: parsed.categoryId,
      p_expected_revision: parsed.expectedRevision,
      p_reason: parsed.reason || null,
      p_operation_id: parsed.operationId,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível descartar a chave.')
  }
}

export async function recordResultAction(arenaId: string, input: unknown): Promise<ActionResult<CompetitionWriteResult>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = matchResultInputSchema.parse(input)
    const current = await ownedCompetition(arenaId, parsed.categoryId)
    if (!current.matches.some(match => match.id === parsed.matchId)) throw new ChampionshipActionError(MATCH_NOT_FOUND, 'P0002')
    if (parsed.outcome === 'played' && current.category.rules) {
      const score = validateScore(current.category.rules, parsed.sets)
      if (!score.ok) throw new ChampionshipActionError(score.error)
    }
    const data = await championshipRpc('record_championship_match_result', {
      p_match_id: parsed.matchId,
      p_expected_revision: parsed.expectedRevision,
      p_result: {
        outcome: parsed.outcome,
        winner: parsed.outcome === 'double_walkover' ? null : parsed.winner,
        sets: parsed.outcome === 'played' ? parsed.sets : [],
        reason: parsed.reason || null,
      },
      p_operation_id: parsed.operationId,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar o resultado.')
  }
}

export async function reopenResultAction(arenaId: string, input: unknown): Promise<ActionResult<CompetitionWriteResult>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = reopenResultInputSchema.parse(input)
    const current = await ownedCompetition(arenaId, parsed.categoryId)
    if (!current.matches.some(match => match.id === parsed.matchId)) throw new ChampionshipActionError(MATCH_NOT_FOUND, 'P0002')
    const data = await championshipRpc('reopen_championship_match_result', {
      p_match_id: parsed.matchId,
      p_expected_revision: parsed.expectedRevision,
      p_reason: parsed.reason,
      p_operation_id: parsed.operationId,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível reabrir o resultado.')
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type ProcessedRefunds = ProcessRefundsResult & { refunds: PendingRefund[]; ticketRefunds: PendingTicketRefund[] }

const REFUND_EDGE_MESSAGE: Record<string, string> = {
  championship_forbidden: 'Seu perfil não tem acesso aos campeonatos desta arena.',
  championship_not_found: NOT_FOUND,
  pending_refunds_lookup_failed: 'Não foi possível carregar os estornos pendentes. Tente novamente.',
}

export async function listPendingRefundsAction(arenaId: string, championshipId: string): Promise<ActionResult<PendingRefund[]>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    if (!UUID.test(championshipId)) throw new ChampionshipActionError(NOT_FOUND, 'P0002')
    const data = await championshipRpc('list_championship_pending_refunds', { p_championship_id: championshipId })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar os estornos pendentes.')
  }
}

export async function processChampionshipRefundsAction(
  arenaId: string,
  championshipId: string,
): Promise<ActionResult<ProcessedRefunds>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    await ownedChampionship(arenaId, championshipId)
    const result = await invokeChampionshipPix<ProcessedRefunds>({ action: 'process-refunds', championshipId })
    return {
      success: true,
      data: {
        processed: result.processed,
        refunded: result.refunded,
        pending: result.pending,
        manualReviewRequired: result.manualReviewRequired,
        failed: result.failed,
        refunds: result.refunds,
        ticketRefunds: result.ticketRefunds ?? [],
      },
    }
  } catch (error) {
    if (error instanceof ChampionshipPixError) {
      return { success: false, error: (error.code && REFUND_EDGE_MESSAGE[error.code]) || 'Não foi possível processar os estornos agora. Tente novamente.' }
    }
    return championshipFailure(error, 'Não foi possível processar os estornos agora. Tente novamente.')
  }
}

const WINDOW_NOT_FOUND = 'Janela de quadra não encontrada.'

async function ownedSchedule(arenaId: string, championshipId: string): Promise<ChampionshipSchedule> {
  const schedule = await championshipRpc('get_championship_schedule', { p_championship_id: championshipId })
  if (schedule.championship.arena_id !== arenaId) throw new ChampionshipActionError(NOT_FOUND, 'P0002')
  return schedule
}

export async function getChampionshipScheduleAction(arenaId: string, championshipId: string): Promise<ActionResult<ChampionshipSchedule>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    return { success: true, data: await ownedSchedule(arenaId, championshipId) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar a programação.')
  }
}

export async function saveScheduleSettingsAction(arenaId: string, input: unknown): Promise<ActionResult<ChampionshipSchedule>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = scheduleSettingsInputSchema.parse(input)
    await ownedSchedule(arenaId, parsed.championshipId)
    const data = await championshipRpc('save_championship_schedule_settings', {
      p_championship_id: parsed.championshipId,
      p_expected_revision: parsed.expectedRevision,
      p_match_minutes: parsed.matchMinutes,
      p_interval_minutes: parsed.intervalMinutes,
      p_tolerance_minutes: parsed.toleranceMinutes,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar as regras da programação.')
  }
}

export async function reserveCourtWindowAction(arenaId: string, input: unknown): Promise<ActionResult<ChampionshipSchedule>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = courtWindowInputSchema.parse(input)
    await ownedSchedule(arenaId, parsed.championshipId)
    const startsAt = localInputToInstant(parsed.startsAt)
    const endsAt = localInputToInstant(parsed.endsAt)
    if (!startsAt || !endsAt) throw new ChampionshipActionError('Informe o início e o fim da janela.')
    const data = await championshipRpc('reserve_championship_court_window', {
      p_championship_id: parsed.championshipId,
      p_court_id: parsed.courtId,
      p_starts_at: startsAt,
      p_ends_at: endsAt,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível reservar a quadra.')
  }
}

export async function releaseCourtWindowAction(arenaId: string, input: unknown): Promise<ActionResult<ChampionshipSchedule>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = releaseCourtWindowInputSchema.parse(input)
    const current = await ownedSchedule(arenaId, parsed.championshipId)
    if (!current.windows.some(window => window.id === parsed.windowId)) throw new ChampionshipActionError(WINDOW_NOT_FOUND, 'P0002')
    const data = await championshipRpc('release_championship_court_window', { p_window_id: parsed.windowId })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível liberar a quadra.')
  }
}

export async function scheduleMatchesAction(arenaId: string, input: unknown): Promise<ActionResult<ChampionshipSchedule>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = scheduleMatchesInputSchema.parse(input)
    const current = await ownedSchedule(arenaId, parsed.championshipId)
    const known = new Set(current.matches.map(match => match.id))
    if (!parsed.items.every(item => known.has(item.match_id))) throw new ChampionshipActionError(MATCH_NOT_FOUND, 'P0002')
    const data = await championshipRpc('schedule_championship_matches', {
      p_championship_id: parsed.championshipId,
      p_items: parsed.items,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar a programação.')
  }
}
