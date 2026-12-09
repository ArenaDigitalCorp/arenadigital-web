export const CHAMPIONSHIP_GENERIC_ERROR = 'Não foi possível concluir a operação. Tente novamente.'
export const CHAMPIONSHIP_ACCESS_ERROR = 'Seu perfil não tem acesso aos campeonatos desta arena.'
export const RELOADED_AFTER_CONFLICT_ERROR = 'Os dados mudaram em outra tela ou por outra pessoa. A tela foi atualizada; confira e tente de novo.'

const OWN_CODES = new Set(['42501', 'P0002', '22023', '23503', '23505', '23514', '23P01', '55000'])

const OWN_DETAILS = new Set([
  'age_restriction',
  'already_paid',
  'already_registered',
  'below_min_entries',
  'buyer_limit',
  'cancellation_closed',
  'category_archived',
  'category_composition_changed',
  'category_drawn',
  'category_sport_locked',
  'championship_archived',
  'championship_finished',
  'championship_has_registrations',
  'championship_has_ticket_orders',
  'championship_not_active',
  'championship_not_archivable',
  'championship_not_draft',
  'championship_not_finished',
  'championship_not_published',
  'circuit_archived',
  'circuit_category_composition',
  'circuit_category_has_registrations',
  'circuit_category_in_stage',
  'circuit_category_in_use',
  'circuit_category_required',
  'circuit_final_criterion_locked',
  'circuit_final_criterion_not_final',
  'circuit_final_exists',
  'circuit_final_locked',
  'circuit_final_no_ranking',
  'circuit_final_order',
  'circuit_final_published',
  'circuit_final_stages_open',
  'circuit_finished',
  'circuit_last_stage',
  'circuit_not_archivable',
  'circuit_not_draft',
  'circuit_not_finished',
  'circuit_not_published',
  'circuit_participation_above_table',
  'circuit_scoring_increasing',
  'circuit_scoring_locked',
  'circuit_sport_locked',
  'circuit_sport_mismatch',
  'circuit_stage_final_locked',
  'circuit_stage_format',
  'circuit_stage_locked',
  'circuit_stage_outside_season',
  'circuit_stages_open',
  'circuit_without_stages',
  'downstream_result_dependency',
  'draw_has_results',
  'draw_not_found',
  'entry_closed',
  'entry_limit',
  'final_not_eligible',
  'free_championship_ticketing',
  'holder_name_required',
  'invalid_buyer',
  'invalid_buyer_email',
  'invalid_circuit_category',
  'invalid_circuit_composition',
  'invalid_circuit_scoring',
  'invalid_credential',
  'invalid_draw',
  'invalid_fee_mode',
  'invalid_fee_value',
  'invalid_final_eligibility',
  'invalid_format_config',
  'invalid_operation',
  'invalid_page',
  'invalid_partners',
  'invalid_result',
  'invalid_score',
  'invalid_search',
  'invalid_seed',
  'invalid_status',
  'invalid_team_name',
  'invalid_ticket_category',
  'invalid_ticket_description',
  'invalid_ticket_items',
  'invalid_ticket_limit',
  'invalid_ticket_lot',
  'invalid_ticket_name',
  'invalid_ticket_price',
  'invalid_ticket_quantity',
  'invalid_ticket_rules',
  'invalid_ticket_sales',
  'invalid_ticket_types',
  'invalid_ticketing',
  'match_not_decided',
  'match_not_ready',
  'missing_categories',
  'missing_fee',
  'missing_location',
  'missing_start',
  'missing_tickets',
  'not_active',
  'not_enough_entries',
  'not_team',
  'operation_conflict',
  'operation_reused',
  'order_not_active',
  'order_not_pending',
  'paid_registration',
  'partner_unavailable',
  'pending_payments',
  'platform_blocked',
  'reason_required',
  'reason_too_long',
  'registration_cancelled',
  'registration_closed',
  'registration_not_confirmed',
  'registration_not_open',
  'schedule_closed',
  'schedule_court_invalid',
  'schedule_court_not_allowed',
  'schedule_court_without_time',
  'schedule_items_invalid',
  'schedule_match_decided',
  'schedule_match_duplicated',
  'schedule_match_invalid',
  'schedule_match_not_found',
  'schedule_match_without_opponent',
  'schedule_outside_period',
  'schedule_outside_window',
  'schedule_settings_invalid',
  'schedule_time_invalid',
  'seed_taken',
  'sold_out',
  'stale_revision',
  'ticket_not_on_sale',
  'ticket_orders_open',
  'ticket_quantity_below_sold',
  'ticket_sales_after_event',
  'ticket_type_has_sales',
  'ticketing_closed',
  'window_court_conflict',
  'window_court_not_found',
  'window_has_matches',
  'window_in_past',
  'window_incomplete',
  'window_invalid_range',
  'window_outside_period',
  'window_past',
  'window_released',
  'window_requires_arena',
  'window_too_long',
])

export interface RpcErrorLike {
  code?: string | null
  message?: string | null
  details?: string | null
  hint?: string | null
}

export type ChampionshipFailure = { success: false; error: string; code?: string; blockingMatchId?: string }

export function reloadedFailureMessage(failure: { error: string; code?: string }): string {
  return failure.code === 'stale' ? RELOADED_AFTER_CONFLICT_ERROR : failure.error
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export class ChampionshipActionError extends Error {
  readonly code: string | null
  readonly detail: string | null
  readonly hint: string | null

  constructor(message: string, code: string | null = null, detail: string | null = null, hint: string | null = null) {
    super(message)
    this.name = 'ChampionshipActionError'
    this.code = code
    this.detail = detail
    this.hint = hint
  }
}

export function championshipErrorMessage(error: RpcErrorLike | null | undefined): string {
  const code = error?.code ?? ''
  const message = error?.message?.trim() ?? ''
  const detail = error?.details?.trim() ?? ''
  if (code === '42501' && (!message || /^permission denied/i.test(message))) return CHAMPIONSHIP_ACCESS_ERROR
  if (!OWN_CODES.has(code) || !message) return CHAMPIONSHIP_GENERIC_ERROR
  if (detail && !OWN_DETAILS.has(detail)) return CHAMPIONSHIP_GENERIC_ERROR
  return message
}

export function toChampionshipActionError(error: RpcErrorLike): ChampionshipActionError {
  return new ChampionshipActionError(
    championshipErrorMessage(error),
    error.code ?? null,
    error.details?.trim() || null,
    error.hint?.trim() || null,
  )
}

function actionFailure(error: ChampionshipActionError): ChampionshipFailure {
  const failure: ChampionshipFailure = { success: false, error: error.message }
  if (error.detail === 'stale_revision') failure.code = 'stale'
  if (error.detail === 'circuit_category_in_use' || error.detail === 'circuit_category_has_registrations') failure.code = error.detail
  if (error.detail === 'downstream_result_dependency') {
    failure.code = error.detail
    if (error.hint && UUID_PATTERN.test(error.hint)) failure.blockingMatchId = error.hint
  }
  return failure
}

export function championshipFailure(error: unknown, fallback = CHAMPIONSHIP_GENERIC_ERROR): ChampionshipFailure {
  if (error instanceof ChampionshipActionError) return actionFailure(error)
  if (error instanceof Error && error.name === 'AuthorizationError') return { success: false, error: error.message }
  if (error instanceof Error && error.name === 'ZodError') {
    const issues = (error as Error & { issues?: { message?: string }[] }).issues
    return { success: false, error: issues?.[0]?.message ?? fallback }
  }
  return { success: false, error: fallback }
}
