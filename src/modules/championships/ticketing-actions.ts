'use server'

import { assertArenaResourceAccess } from '@/lib/server-auth'
import { championshipFailure, ChampionshipActionError } from './errors'
import { CHAMPIONSHIP_NOT_FOUND, ownedChampionship } from './ownership'
import { championshipRpc } from './server'
import {
  cancelTicketOrderInputSchema,
  confirmTicketCashInputSchema,
  counterSaleInputSchema,
  credentialInputSchema,
  credentialListQuerySchema,
  ticketingInputSchema,
  TICKET_ORDERS_PAGE_SIZE,
  ticketOrdersQuerySchema,
} from './ticketing-payload'
import type {
  ActionResult,
  ArenaTicketOrder,
  Championship,
  CredentialList,
  CredentialLookup,
  PendingTicketRefund,
  TicketOrdersPage,
} from './types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type CounterOrder = ArenaTicketOrder & { replayed?: boolean }

export async function saveChampionshipTicketingAction(arenaId: string, input: unknown): Promise<ActionResult<Championship>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = ticketingInputSchema.parse(input)
    await ownedChampionship(arenaId, parsed.championshipId)
    const data = await championshipRpc('save_championship_ticketing', {
      p_championship_id: parsed.championshipId,
      p_expected_revision: parsed.expectedRevision,
      p_payload: { enabled: parsed.enabled, for_registrants: parsed.forRegistrants, types: parsed.types },
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível salvar a bilheteria.')
  }
}

export async function listTicketOrdersAction(arenaId: string, input: unknown): Promise<ActionResult<TicketOrdersPage>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = ticketOrdersQuerySchema.parse(input)
    await ownedChampionship(arenaId, parsed.championshipId)
    const data = await championshipRpc('list_championship_ticket_orders', {
      p_championship_id: parsed.championshipId,
      p_search: parsed.search,
      p_status: parsed.status,
      p_limit: TICKET_ORDERS_PAGE_SIZE,
      p_offset: parsed.page * TICKET_ORDERS_PAGE_SIZE,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar os pedidos.')
  }
}

export async function sellTicketsAtCounterAction(arenaId: string, input: unknown): Promise<ActionResult<CounterOrder>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = counterSaleInputSchema.parse(input)
    await ownedChampionship(arenaId, parsed.championshipId)
    const data = await championshipRpc('sell_championship_tickets_at_counter', {
      p_championship_id: parsed.championshipId,
      p_items: parsed.items,
      p_buyer_name: parsed.buyerName,
      p_buyer_email: parsed.buyerEmail,
      p_payment_method_id: parsed.paymentMethodId,
      p_operation_id: parsed.operationId,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível registrar a venda.')
  }
}

export async function confirmTicketOrderCashAction(arenaId: string, input: unknown): Promise<ActionResult<CounterOrder>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = confirmTicketCashInputSchema.parse(input)
    const data = await championshipRpc('confirm_championship_ticket_order_cash', {
      p_order_id: parsed.orderId,
      p_payment_method_id: parsed.paymentMethodId,
    })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível confirmar o pagamento.')
  }
}

export async function cancelTicketOrderAction(arenaId: string, input: unknown): Promise<ActionResult<ArenaTicketOrder>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = cancelTicketOrderInputSchema.parse(input)
    const data = await championshipRpc('cancel_championship_ticket_order', { p_order_id: parsed.orderId, p_reason: parsed.reason })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível cancelar o pedido.')
  }
}

export async function listPendingTicketRefundsAction(arenaId: string, championshipId: string): Promise<ActionResult<PendingTicketRefund[]>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    if (!UUID.test(championshipId)) throw new ChampionshipActionError(CHAMPIONSHIP_NOT_FOUND, 'P0002')
    const data = await championshipRpc('list_championship_ticket_order_pending_refunds', { p_championship_id: championshipId })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar os estornos pendentes.')
  }
}

export async function validateCredentialAction(arenaId: string, input: unknown): Promise<ActionResult<CredentialLookup>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = credentialInputSchema.parse(input)
    const data = await championshipRpc('validate_championship_credential', { p_championship_id: parsed.championshipId, p_code: parsed.code })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível validar o ingresso.')
  }
}

export async function checkInCredentialAction(arenaId: string, input: unknown): Promise<ActionResult<CredentialLookup>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = credentialInputSchema.parse(input)
    const data = await championshipRpc('check_in_championship_credential', { p_championship_id: parsed.championshipId, p_code: parsed.code })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível liberar a entrada.')
  }
}

export async function undoCheckInAction(arenaId: string, input: unknown): Promise<ActionResult<CredentialLookup>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = credentialInputSchema.parse(input)
    const data = await championshipRpc('undo_championship_check_in', { p_championship_id: parsed.championshipId, p_code: parsed.code })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível desfazer a entrada.')
  }
}

export async function listCredentialsAction(arenaId: string, input: unknown): Promise<ActionResult<CredentialList>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const parsed = credentialListQuerySchema.parse(input)
    const data = await championshipRpc('list_championship_credentials', { p_championship_id: parsed.championshipId, p_search: parsed.search })
    return { success: true, data }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar a lista de acesso.')
  }
}
