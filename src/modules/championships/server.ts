import 'server-only'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { toChampionshipActionError, type RpcErrorLike } from './errors'
import type { DrawPayload } from './bracket/generate'
import type { CategoryPayload, ChampionshipPayload } from './payload'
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
  PendingRefund,
  ScheduleItem,
} from './types'

type RegistrationResult = ChampionshipRegistration & { replayed?: boolean }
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
    { p_category_id: string; p_athlete_ids: string[]; p_operation_id: string; p_payment_method_id: string | null },
    RegistrationResult,
  ]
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
