import 'server-only'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { toChampionshipActionError, type RpcErrorLike } from './errors'
import type { DrawPayload } from './bracket/generate'
import type { CategoryPayload, ChampionshipPayload } from './payload'
import type { CircuitCategoryPayload, CircuitPayload, CircuitStageFinalPayload } from './circuit-payload'
import type { Circuit, CircuitListItem, CircuitRanking, CircuitScoring } from './circuit-types'
import type {
  CategoryCompetition,
  Championship,
  ChampionshipListItem,
  ChampionshipRegistration,
  ChampionshipSchedule,
  CompetitionWriteResult,
  DeletedChampionship,
  MatchOutcome,
  MatchSlot,
  ArenaTicketOrder,
  CredentialList,
  CredentialLookup,
  PendingRefund,
  PendingTicketRefund,
  ScheduleItem,
  TicketingPayload,
  TicketOrdersPage,
  TicketSaleItem,
} from './types'

type RegistrationResult = ChampionshipRegistration & { replayed?: boolean }
type TicketOrderResult = ArenaTicketOrder & { replayed?: boolean }
type CredentialArgs = { p_championship_id: string; p_code: string }
export type MatchResultPayload = {
  outcome: MatchOutcome
  winner: MatchSlot | null
  sets: [number, number][]
  reason: string | null
}

type RpcDefinitions = {
  list_arena_championships: [{ p_arena_id: string }, ChampionshipListItem[]]
  get_arena_championship: [{ p_championship_id: string }, Championship]
  save_championship: [
    { p_arena_id: string; p_championship_id: string | null; p_expected_revision: number | null; p_payload: ChampionshipPayload },
    Championship,
  ]
  save_championship_category: [
    { p_championship_id: string; p_category_id: string | null; p_expected_revision: number | null; p_payload: CategoryPayload },
    Championship,
  ]
  archive_championship_category: [{ p_category_id: string; p_expected_revision: number }, Championship]
  publish_championship: [{ p_championship_id: string; p_expected_revision: number }, Championship]
  cancel_championship: [
    { p_championship_id: string; p_expected_revision: number; p_reason: string; p_refund_paid: boolean },
    Championship,
  ]
  set_championship_registrations_closed: [{ p_championship_id: string; p_expected_revision: number; p_closed: boolean }, Championship]
  finish_championship: [{ p_championship_id: string; p_expected_revision: number }, Championship]
  reopen_championship: [{ p_championship_id: string; p_expected_revision: number }, Championship]
  revert_championship_to_draft: [{ p_championship_id: string; p_expected_revision: number }, Championship]
  archive_championship: [{ p_championship_id: string; p_expected_revision: number }, Championship]
  delete_championship_draft: [{ p_championship_id: string; p_expected_revision: number }, DeletedChampionship]
  duplicate_championship: [{ p_championship_id: string }, Championship]
  backoffice_register_championship_entry: [
    { p_category_id: string; p_athlete_ids: string[]; p_operation_id: string; p_payment_method_id: string | null; p_team_name: string | null },
    RegistrationResult,
  ]
  rename_championship_team: [{ p_registration_id: string; p_expected_revision: number; p_team_name: string }, Championship]
  confirm_championship_registration_cash: [{ p_registration_id: string; p_payment_method_id: string }, RegistrationResult]
  cancel_championship_registration: [{ p_registration_id: string; p_reason: string; p_refund: boolean }, RegistrationResult]
  set_championship_registration_seed: [
    { p_registration_id: string; p_expected_revision: number; p_seed: number | null },
    Championship,
  ]
  get_championship_category_competition: [{ p_category_id: string }, CategoryCompetition]
  persist_championship_category_draw: [
    { p_category_id: string; p_expected_revision: number; p_draw: DrawPayload; p_operation_id: string },
    CompetitionWriteResult,
  ]
  discard_championship_category_draw: [
    { p_category_id: string; p_expected_revision: number; p_reason: string | null; p_operation_id: string },
    CompetitionWriteResult,
  ]
  record_championship_match_result: [
    { p_match_id: string; p_expected_revision: number; p_result: MatchResultPayload; p_operation_id: string },
    CompetitionWriteResult,
  ]
  list_championship_pending_refunds: [{ p_championship_id: string }, PendingRefund[]]
  reopen_championship_match_result: [
    { p_match_id: string; p_expected_revision: number; p_reason: string; p_operation_id: string },
    CompetitionWriteResult,
  ]
  get_championship_schedule: [{ p_championship_id: string }, ChampionshipSchedule]
  save_championship_schedule_settings: [
    {
      p_championship_id: string
      p_expected_revision: number
      p_match_minutes: number
      p_interval_minutes: number
      p_tolerance_minutes: number
    },
    ChampionshipSchedule,
  ]
  reserve_championship_court_window: [
    { p_championship_id: string; p_court_id: string; p_starts_at: string; p_ends_at: string },
    ChampionshipSchedule,
  ]
  release_championship_court_window: [{ p_window_id: string }, ChampionshipSchedule]
  schedule_championship_matches: [{ p_championship_id: string; p_items: ScheduleItem[] }, ChampionshipSchedule]
  save_championship_ticketing: [
    { p_championship_id: string; p_expected_revision: number; p_payload: TicketingPayload },
    Championship,
  ]
  list_championship_ticket_orders: [
    { p_championship_id: string; p_search: string | null; p_status: string | null; p_limit: number; p_offset: number },
    TicketOrdersPage,
  ]
  sell_championship_tickets_at_counter: [
    {
      p_championship_id: string
      p_items: TicketSaleItem[]
      p_buyer_name: string
      p_buyer_email: string | null
      p_payment_method_id: string | null
      p_operation_id: string
    },
    TicketOrderResult,
  ]
  confirm_championship_ticket_order_cash: [{ p_order_id: string; p_payment_method_id: string }, TicketOrderResult]
  cancel_championship_ticket_order: [{ p_order_id: string; p_reason: string }, ArenaTicketOrder]
  list_championship_ticket_order_pending_refunds: [{ p_championship_id: string }, PendingTicketRefund[]]
  validate_championship_credential: [CredentialArgs, CredentialLookup]
  check_in_championship_credential: [CredentialArgs, CredentialLookup]
  undo_championship_check_in: [CredentialArgs, CredentialLookup]
  list_championship_credentials: [{ p_championship_id: string; p_search: string | null }, CredentialList]
  list_arena_championship_circuits: [{ p_arena_id: string }, CircuitListItem[]]
  get_arena_championship_circuit: [{ p_circuit_id: string }, Circuit]
  save_championship_circuit: [
    { p_arena_id: string; p_circuit_id: string | null; p_expected_revision: number | null; p_payload: CircuitPayload },
    Circuit,
  ]
  save_championship_circuit_category: [
    { p_circuit_id: string; p_category_id: string | null; p_expected_revision: number | null; p_payload: CircuitCategoryPayload },
    Circuit,
  ]
  delete_championship_circuit_category: [{ p_category_id: string; p_expected_revision: number }, Circuit]
  save_championship_circuit_scoring: [{ p_circuit_id: string; p_expected_revision: number; p_scoring: CircuitScoring }, Circuit]
  create_championship_circuit_stage: [
    { p_circuit_id: string; p_payload: ChampionshipPayload & CircuitStageFinalPayload & { weight_percent: number; categories: [] } },
    Championship,
  ]
  save_championship_circuit_stage: [
    { p_championship_id: string; p_expected_revision: number; p_payload: { weight_percent: number } | CircuitStageFinalPayload },
    Circuit,
  ]
  publish_championship_circuit: [{ p_circuit_id: string; p_expected_revision: number }, Circuit]
  finish_championship_circuit: [{ p_circuit_id: string; p_expected_revision: number }, Circuit]
  reopen_championship_circuit: [{ p_circuit_id: string; p_expected_revision: number }, Circuit]
  archive_championship_circuit: [{ p_circuit_id: string; p_expected_revision: number }, Circuit]
  get_championship_circuit_ranking: [{ p_circuit_id: string }, CircuitRanking]
}

export type ChampionshipRpcName = keyof RpcDefinitions

export async function championshipRpc<Name extends ChampionshipRpcName>(
  name: Name,
  args: RpcDefinitions[Name][0],
): Promise<RpcDefinitions[Name][1]> {
  const session = await createSupabaseServerClient()
  const { data, error } = await (session as unknown as {
    rpc(name: Name, args: RpcDefinitions[Name][0]): Promise<{ data: RpcDefinitions[Name][1] | null; error: RpcErrorLike | null }>
  }).rpc(name, args)
  if (error) throw toChampionshipActionError(error)
  if (data === null) throw toChampionshipActionError({ code: 'P0002', message: 'Campeonato não encontrado.' })
  return data
}
