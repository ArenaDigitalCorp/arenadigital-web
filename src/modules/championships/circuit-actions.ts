'use server'

import { assertArenaResourceAccess } from '@/lib/server-auth'
import {
  circuitCategoryInputSchema,
  circuitInputSchema,
  circuitLifecycleInputSchema,
  circuitScoringInputSchema,
  circuitStageFinalInputSchema,
  circuitStageFinalPayload,
  circuitStageWeightInputSchema,
  createCircuitStageInputSchema,
  deleteCircuitCategoryInputSchema,
} from './circuit-payload'
import type { Circuit, CircuitListItem, CircuitRanking } from './circuit-types'
import { championshipFailure, ChampionshipActionError } from './errors'
import { CHAMPIONSHIP_NOT_FOUND, ownedChampionship } from './ownership'
import { championshipRpc } from './server'
import type { ActionResult, Championship } from './types'

const CIRCUIT_NOT_FOUND = 'Circuito não encontrado.'
const CIRCUIT_CATEGORY_NOT_FOUND = 'Categoria não encontrada.'
const STAGE_NOT_FOUND = 'Etapa não encontrada.'

const LIFECYCLE_RPC = {
  publish: 'publish_championship_circuit',
  finish: 'finish_championship_circuit',
  reopen: 'reopen_championship_circuit',
  archive: 'archive_championship_circuit',
} as const

const LIFECYCLE_FAILURE = {
  publish: 'Não foi possível publicar o circuito.',
  finish: 'Não foi possível encerrar a temporada.',
  reopen: 'Não foi possível reabrir a temporada.',
  archive: 'Não foi possível arquivar o circuito.',
} as const

function lifecycleFailure(input: unknown): string {
  const parsed = circuitLifecycleInputSchema.safeParse(input)
  return parsed.success ? LIFECYCLE_FAILURE[parsed.data.action] : 'Não foi possível atualizar o circuito.'
}

function sameArenaCircuit(arenaId: string, circuit: Circuit): Circuit {
  if (circuit.arena_id !== arenaId) throw new ChampionshipActionError(CIRCUIT_NOT_FOUND, 'P0002')
  return circuit
}

async function ownedCircuit(arenaId: string, circuitId: string): Promise<Circuit> {
  return sameArenaCircuit(arenaId, await championshipRpc('get_arena_championship_circuit', { p_circuit_id: circuitId }))
}

function assertCircuitCategory(circuit: Circuit, categoryId: string): void {
  if (!circuit.categories.some(category => category.id === categoryId)) {
    throw new ChampionshipActionError(CIRCUIT_CATEGORY_NOT_FOUND, 'P0002')
  }
}

export async function listCircuitsAction(arenaId: string): Promise<ActionResult<CircuitListItem[]>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const data = await championshipRpc('list_arena_championship_circuits', { p_arena_id: arenaId })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar os circuitos.')
  }
}

export async function getCircuitAction(arenaId: string, circuitId: string): Promise<ActionResult<Circuit>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    return { success: true, data: await ownedCircuit(arenaId, circuitId) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar o circuito.')
  }
}

export async function saveCircuitAction(arenaId: string, input: unknown): Promise<ActionResult<Circuit>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = circuitInputSchema.parse(input)
    if (parsed.circuitId) await ownedCircuit(arenaId, parsed.circuitId)
    const data = await championshipRpc('save_championship_circuit', {
      p_arena_id: arenaId,
      p_circuit_id: parsed.circuitId,
      p_expected_revision: parsed.expectedRevision,
      p_payload: parsed.payload,
    })
    return { success: true, data: sameArenaCircuit(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar o circuito.')
  }
}

export async function saveCircuitCategoryAction(arenaId: string, input: unknown): Promise<ActionResult<Circuit>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = circuitCategoryInputSchema.parse(input)
    const circuit = await ownedCircuit(arenaId, parsed.circuitId)
    if (parsed.categoryId) assertCircuitCategory(circuit, parsed.categoryId)
    const data = await championshipRpc('save_championship_circuit_category', {
      p_circuit_id: parsed.circuitId,
      p_category_id: parsed.categoryId,
      p_expected_revision: parsed.expectedRevision,
      p_payload: parsed.payload,
    })
    return { success: true, data: sameArenaCircuit(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar a categoria.')
  }
}

export async function deleteCircuitCategoryAction(arenaId: string, input: unknown): Promise<ActionResult<Circuit>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = deleteCircuitCategoryInputSchema.parse(input)
    assertCircuitCategory(await ownedCircuit(arenaId, parsed.circuitId), parsed.categoryId)
    const data = await championshipRpc('delete_championship_circuit_category', {
      p_category_id: parsed.categoryId,
      p_expected_revision: parsed.expectedRevision,
    })
    return { success: true, data: sameArenaCircuit(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível excluir a categoria.')
  }
}

export async function saveCircuitScoringAction(arenaId: string, input: unknown): Promise<ActionResult<Circuit>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = circuitScoringInputSchema.parse(input)
    await ownedCircuit(arenaId, parsed.circuitId)
    const data = await championshipRpc('save_championship_circuit_scoring', {
      p_circuit_id: parsed.circuitId,
      p_expected_revision: parsed.expectedRevision,
      p_scoring: parsed.scoring,
    })
    return { success: true, data: sameArenaCircuit(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar a pontuação.')
  }
}

export async function changeCircuitLifecycleAction(arenaId: string, input: unknown): Promise<ActionResult<Circuit>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = circuitLifecycleInputSchema.parse(input)
    await ownedCircuit(arenaId, parsed.circuitId)
    const data = await championshipRpc(LIFECYCLE_RPC[parsed.action], {
      p_circuit_id: parsed.circuitId,
      p_expected_revision: parsed.expectedRevision,
    })
    return { success: true, data: sameArenaCircuit(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, lifecycleFailure(input))
  }
}

export async function saveCircuitStageWeightAction(arenaId: string, input: unknown): Promise<ActionResult<Circuit>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = circuitStageWeightInputSchema.parse(input)
    const championship = await ownedChampionship(arenaId, parsed.championshipId)
    if (championship.circuit_stage?.circuit_id !== parsed.circuitId) {
      throw new ChampionshipActionError(STAGE_NOT_FOUND, 'P0002')
    }
    const data = await championshipRpc('save_championship_circuit_stage', {
      p_championship_id: parsed.championshipId,
      p_expected_revision: parsed.expectedRevision,
      p_payload: { weight_percent: parsed.weightPercent },
    })
    return { success: true, data: sameArenaCircuit(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar o peso da etapa.')
  }
}

export async function saveCircuitStageFinalAction(arenaId: string, input: unknown): Promise<ActionResult<Circuit>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = circuitStageFinalInputSchema.parse(input)
    const championship = await ownedChampionship(arenaId, parsed.championshipId)
    if (championship.circuit_stage?.circuit_id !== parsed.circuitId) {
      throw new ChampionshipActionError(STAGE_NOT_FOUND, 'P0002')
    }
    const data = await championshipRpc('save_championship_circuit_stage', {
      p_championship_id: parsed.championshipId,
      p_expected_revision: parsed.expectedRevision,
      p_payload: circuitStageFinalPayload(parsed.final),
    })
    return { success: true, data: sameArenaCircuit(arenaId, data) }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar a grande final.')
  }
}

export async function createCircuitStageAction(arenaId: string, input: unknown): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = createCircuitStageInputSchema.parse(input)
    await ownedCircuit(arenaId, parsed.circuitId)
    const data = await championshipRpc('create_championship_circuit_stage', {
      p_circuit_id: parsed.circuitId,
      p_payload: { ...parsed.payload, ...circuitStageFinalPayload(parsed.final), weight_percent: parsed.weightPercent, categories: [] },
    })
    if (data.arena_id !== arenaId) throw new ChampionshipActionError(CHAMPIONSHIP_NOT_FOUND, 'P0002')
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível criar a etapa.')
  }
}

export async function getCircuitRankingAction(arenaId: string, circuitId: string): Promise<ActionResult<CircuitRanking>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    await ownedCircuit(arenaId, circuitId)
    const data = await championshipRpc('get_championship_circuit_ranking', { p_circuit_id: circuitId })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar o ranking.')
  }
}
