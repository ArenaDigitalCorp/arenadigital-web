import type { FormatRules } from './bracket/rules'
import type { ChampionshipCircuitBadge, ChampionshipCircuitLink } from './circuit-types'

export type ChampionshipStatus = 'draft' | 'published' | 'in_progress' | 'finished' | 'cancelled'
export type LocationKind = 'arena' | 'other' | 'to_confirm'
export type ParticipationMode = 'free' | 'paid'
export type Division = 'male' | 'female' | 'mixed' | 'open'
export type Composition = 'single' | 'double' | 'team'
export type ChampionshipFormat = 'single_elimination' | 'round_robin' | 'groups_knockout' | 'repechage' | 'double_elimination'
export type CategoryRegistrationState = 'open' | 'soon' | 'closed' | 'sold_out' | 'archived'
export type RegistrationStatus = 'pending_payment' | 'confirmed' | 'cancelled' | 'expired'
export type PaymentStatus = 'not_required' | 'pending' | 'paid' | 'refund_pending' | 'refunded'
export type PaymentDisplayStatus = PaymentStatus | 'unpaid'
export type OnlineBillingType = 'PIX' | 'CREDIT_CARD'
export type PixPaymentStatus = 'creating' | 'retryable' | 'pending' | 'paid' | 'failed' | 'expired' | 'refund_pending' | 'refunded'
export type RefundState = 'requested' | 'claimed' | 'retryable' | 'external_unknown' | 'completed'
export type RefundReason =
  | 'arena_cancelled_registration'
  | 'championship_cancelled'
  | 'registration_cancelled'
  | 'duplicate_paid_registration'
  | 'late_payment_closed'
  | 'late_payment_capacity_conflict'
  | 'late_payment_member_conflict'

export type TicketRefundReason =
  | 'arena_cancelled_order'
  | 'championship_cancelled'
  | 'order_cancelled'
  | 'duplicate_paid_order'
  | 'late_payment_closed'
  | 'late_payment_capacity_conflict'
  | 'late_payment_buyer_limit'

export interface RegistrationPixSummary {
  payment_id: string
  billing_type?: OnlineBillingType
  status: PixPaymentStatus
  amount_cents: number
  pix_expires_at: string | null
  paid_at: string | null
  refund_state: RefundState | null
  refund_reason: RefundReason | null
  refund_completed_at: string | null
  reconciliation_required?: boolean
  last_error_code?: string | null
  attempts?: number
}

export interface PendingRefund {
  payment_id: string
  registration_id: string
  amount_cents: number
  reason: RefundReason
  state: Exclude<RefundState, 'completed'>
  attempt_count: number
  requested_at: string
  last_error_code: string | null
}

export interface ProcessRefundsResult {
  processed: number
  refunded: number
  pending: number
  manualReviewRequired: number
  failed: number
}

export type RegistrationSource = 'app' | 'backoffice' | 'web'

export type TicketFeeMode = 'percent' | 'fixed'
export type TicketTypeState = 'inactive' | 'sold_out' | 'closed' | 'soon' | 'on_sale'
export type TicketOrderStatus = 'pending_payment' | 'paid' | 'cancelled' | 'expired'
export type TicketOrderSource = 'online' | 'counter'

export interface TicketFee {
  fee_mode: TicketFeeMode
  fee_value: number
}

export interface PublicTicketType {
  id: string
  name: string
  category_label: string | null
  lot_label: string | null
  description: string | null
  usage_rules: string | null
  price: number
  fee: number
  per_buyer_limit: number
  sales_starts_on: string
  sales_ends_on: string
  requires_holder_name: boolean
  active: boolean
  position: number
  available: number
  state: TicketTypeState
}

export interface TicketType extends PublicTicketType {
  quantity: number
  paid: number
  reserved: number
  has_sales: boolean
  checked_in: number
  created_at: string
  updated_at: string
}

export interface TicketKpis {
  tickets_sold: number
  tickets_reserved: number
  orders_paid: number
  orders_pending: number
  ticket_revenue: number
  platform_fee_retained: number
  checked_in: number
  buyers?: number
  tickets_cancelled?: number
  buyer_paid_total?: number
  pending_arena_amount?: number
  type_revenue?: Record<string, number>
}

export interface ChampionshipTicketing {
  enabled: boolean
  tickets_for_registrants: boolean
  online_payment: boolean
  fee: TicketFee
  types: TicketType[]
  summary: TicketKpis
}

export interface TicketOrderTicket {
  id: string
  code: string
  qr: string
  position: number
  ticket_type_id: string
  type_name: string
  category_label: string | null
  lot_label: string | null
  holder_name: string | null
  unit_price: number
  unit_fee: number
  checked_in_at: string | null
}

export interface TicketOrderPayment {
  payment_id: string
  billing_type?: OnlineBillingType
  status: PixPaymentStatus
  amount_cents: number
  fee_cents?: number
  pix_expires_at: string | null
  paid_at: string | null
  refund_state: RefundState | null
  refund_reason: TicketRefundReason | null
  refund_completed_at: string | null
  reconciliation_required?: boolean
  last_error_code?: string | null
  attempts?: number
}

export interface TicketOrder {
  id: string
  code: string
  source: TicketOrderSource
  status: TicketOrderStatus
  payment_status: PaymentStatus
  buyer_name: string
  buyer_email: string | null
  subtotal: number
  fee_total: number
  total: number
  hold_expires_at: string | null
  paid_at: string | null
  cancelled_at: string | null
  cancel_reason: string | null
  created_at: string
  revision: number
  tickets: TicketOrderTicket[]
  payment: TicketOrderPayment | null
}

export interface ArenaTicketOrder extends TicketOrder {
  buyer_athlete_id: string | null
  fee_mode: TicketFeeMode | 'none'
  fee_value: number
  created_by_name: string | null
  cancelled_by_name: string | null
  has_cash_entry: boolean
}

export interface TicketOrdersPage {
  items: ArenaTicketOrder[]
  total: number
  counts: Record<'all' | TicketOrderStatus, number>
}

export interface PendingTicketRefund {
  payment_id: string
  order_id: string
  order_code: string
  amount_cents: number
  reason: TicketRefundReason
  state: Exclude<RefundState, 'completed'>
  attempt_count: number
  requested_at: string
  last_error_code: string | null
}

export type CredentialKind = 'ticket' | 'registrant'
export type CredentialOutcome = 'released' | 'already_used' | 'payment_pending' | 'registration_pending' | 'cancelled' | 'other_event' | 'not_found'
export type CredentialState = 'valid' | 'payment_pending' | 'registration_pending' | 'cancelled'

export interface CredentialLookup {
  outcome: CredentialOutcome
  credential_code: string | null
  kind: CredentialKind | null
  ticket_id: string | null
  registration_id: string | null
  name: string | null
  label: string | null
  category_label: string | null
  reference: string | null
  buyer_name: string | null
  checked_in_at: string | null
  checked_in_by_name: string | null
  checked_in: boolean
}

export interface CredentialListItem {
  credential_code: string
  qr: string
  kind: CredentialKind
  name: string
  label: string
  category_label: string | null
  reference: string
  buyer_name: string | null
  state: CredentialState
  checked_in_at: string | null
  checked_in_by_name: string | null
}

export interface CredentialList {
  entry_open: boolean
  tickets_for_registrants: boolean
  championship_code: string
  summary: { valid: number; checked_in: number; payment_pending: number; tickets: number; registrants: number }
  total: number
  items: CredentialListItem[]
}

export interface PlatformTicketFee extends TicketFee {
  updated_at: string | null
  updated_by_name: string | null
}

export interface TicketTypePayload {
  id: string | null
  name: string
  category_label: string | null
  lot_label: string | null
  description: string | null
  usage_rules: string | null
  price: number
  quantity: number
  per_buyer_limit: number
  sales_starts_on: string
  sales_ends_on: string
  requires_holder_name: boolean
  active: boolean
}

export interface TicketingPayload {
  enabled: boolean
  for_registrants: boolean
  types: TicketTypePayload[]
}

export interface TicketSaleItem {
  ticket_type_id: string
  quantity: number
  holder_names?: string[]
}

export interface ChampionshipListItem {
  id: string
  code: string
  name: string
  status: ChampionshipStatus
  banner_url: string | null
  blocked_at: string | null
  blocked_reason: string | null
  archived_at: string | null
  registrations_closed_at: string | null
  starts_at: string | null
  ends_at: string | null
  location_kind: LocationKind
  participation_mode: ParticipationMode
  published_at: string | null
  revision: number
  created_at: string
  updated_at: string
  registration_opens_at: string | null
  registration_closes_at: string | null
  registration_state: CategoryRegistrationState
  sports: string[]
  categories_count: number
  capacity: number | null
  occupied: number
  confirmed: number
  pending: number
  cancelled: number
  registrations_total: number
  pending_matches: number
  collected_amount: number
  ticketing_enabled?: boolean
  tickets_sold?: number
  circuit_stage?: ChampionshipCircuitBadge | null
}

export interface ChampionshipCategory {
  id: string
  championship_id: string
  arena_id: string
  sport_id: string
  sport_name: string | null
  name: string
  division: Division | null
  level_id: string | null
  level_name: string | null
  min_age: number | null
  max_age: number | null
  composition: Composition
  team_size: number | null
  capacity: number | null
  min_entries: number | null
  fee: number
  cash_hold_hours: number
  pay_at_venue_enabled?: boolean | null
  registration_opens_at: string | null
  registration_closes_at: string | null
  format: ChampionshipFormat
  format_config: Record<string, unknown>
  position: number
  draw_status: string
  archived_at: string | null
  revision: number
  occupied: number
  confirmed: number
  pending: number
  registration_state: CategoryRegistrationState
  matches_total: number
  matches_completed: number
  matches_scheduled: number
  champion: CompetitionEntryRef | null
  circuit_category_id?: string | null
}

export interface RegistrationMember {
  athlete_id: string
  name: string
  photo_url: string | null
  position: number
  phone?: string | null
  email?: string | null
}

export interface RegistrationGuest {
  name: string
  position: number
  email?: string | null
}

export interface ChampionshipRegistration {
  id: string
  code: string
  category_id: string
  championship_id: string
  status: RegistrationStatus
  payment_status: PaymentStatus
  fee: number
  hold_expires_at: string | null
  source: RegistrationSource
  seed: number | null
  created_at: string
  confirmed_at: string | null
  paid_at: string | null
  cancelled_at: string | null
  cancel_reason: string | null
  revision: number
  label: string
  team_name: string | null
  transaction_id: string | null
  pix: RegistrationPixSummary | null
  members: RegistrationMember[]
  guests?: RegistrationGuest[]
}

export interface Championship {
  id: string
  arena_id: string
  code: string
  name: string
  description: string | null
  banner_url: string | null
  blocked_at: string | null
  blocked_reason: string | null
  organizer_display_name: string | null
  contact_phone: string | null
  contact_email: string | null
  target_audience: string | null
  age_range_label: string | null
  starts_at: string | null
  ends_at: string | null
  location_kind: LocationKind
  location_details: string | null
  participation_mode: ParticipationMode
  max_entries_per_athlete: number | null
  cancellation_policy: string | null
  regulation: string | null
  status: ChampionshipStatus
  published_at: string | null
  cancelled_at: string | null
  cancel_reason: string | null
  finished_at: string | null
  archived_at: string | null
  registrations_closed_at: string | null
  revision: number
  created_at: string
  updated_at: string
  collected_amount: number
  pending_matches: number
  ticketing_enabled?: boolean
  tickets_for_registrants?: boolean
  ticketing?: ChampionshipTicketing
  circuit_stage?: ChampionshipCircuitLink | null
  categories: ChampionshipCategory[]
  registrations: ChampionshipRegistration[]
}

export interface DeletedChampionship {
  id: string
  code: string
  name: string
  deleted: true
}

export interface SportOption {
  id: string
  name: string
  levels: { id: string; name: string }[]
}

export interface PaymentMethodOption {
  id: string
  name: string
}

export interface AthleteOption {
  id: string
  name: string
  phone: string | null
}

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code?: string; blockingMatchId?: string }

export type DrawStatus = 'pending' | 'drawn' | 'completed'
export type MatchStatus = 'waiting' | 'ready' | 'completed' | 'walkover' | 'bye'
export type MatchOutcome = 'played' | 'walkover' | 'double_walkover'
export type MatchSlot = 'a' | 'b'

export interface CompetitionEntryRef {
  id: string
  label: string
}

export interface CompetitionEntry extends CompetitionEntryRef {
  seed: number | null
  members: { athlete_id: string; name: string; photo_url: string | null }[]
}

export interface CompetitionStanding {
  rank: number
  entry: CompetitionEntryRef
  played: number
  wins: number
  losses: number
  points: number
  sets_won: number
  sets_lost: number
  games_won: number
  games_lost: number
}

export interface CompetitionGroup {
  id: string
  name: string
  position: number
  complete: boolean
  standings: CompetitionStanding[]
}

export interface CompetitionMatchScore {
  sets: [number, number][]
  sets_a: number
  sets_b: number
  games_a: number
  games_b: number
}

export interface CompetitionSource {
  group_id: string
  group_name: string
  rank: number
}

export interface CompetitionPointer {
  match_id: string
  slot: MatchSlot
}

export type MatchBracket = 'main' | 'lower' | 'final'

export interface CompetitionMatch {
  id: string
  number: number
  stage: 'group' | 'knockout'
  bracket?: MatchBracket | null
  group_id: string | null
  round: number
  position: number
  status: MatchStatus
  outcome: MatchOutcome | null
  winner_slot: MatchSlot | null
  score: CompetitionMatchScore | null
  decided_at: string | null
  revision: number
  entry_a: CompetitionEntryRef | null
  entry_b: CompetitionEntryRef | null
  source_a: CompetitionSource | null
  source_b: CompetitionSource | null
  next_winner: CompetitionPointer | null
  next_loser: CompetitionPointer | null
  court_id?: string | null
  court_name?: string | null
  scheduled_at?: string | null
}

export interface CompetitionEvent {
  id: string
  action: 'draw_persisted' | 'draw_discarded' | 'result_recorded' | 'result_reopened'
  match_id: string | null
  reason: string | null
  actor_user_id: string | null
  actor_name: string | null
  created_at: string
}

export interface CategoryCompetition {
  category: {
    id: string
    name: string
    format: ChampionshipFormat
    composition: Composition
    team_size?: number | null
    division: Division | null
    sport_name: string | null
    draw_status: DrawStatus
    revision: number
    rules: FormatRules | null
  }
  championship: {
    id: string
    name: string
    status: ChampionshipStatus
    arena_id: string
    arena_name: string | null
    starts_at: string | null
  }
  can_manage: boolean
  entries: CompetitionEntry[]
  groups: CompetitionGroup[]
  matches: CompetitionMatch[]
  podium: { place: number; entry: CompetitionEntryRef }[] | null
  events: CompetitionEvent[] | null
}

export type CompetitionWriteResult = CategoryCompetition & { replayed?: boolean; match_id?: string }

export type ActionFailure = Extract<ActionResult<unknown>, { success: false }>

export interface ScheduleCourt {
  id: string
  name: string
  active: boolean
}

export interface ScheduleWindow {
  id: string
  booking_id: string
  court_id: string
  starts_at: string
  ends_at: string
  booking_status: string
  active: boolean
  created_at: string
}

export interface ScheduleMatch {
  id: string
  category_id: string
  category_name: string
  number: number
  stage: 'group' | 'knockout'
  bracket?: MatchBracket | null
  round: number
  position: number
  group_name: string | null
  status: MatchStatus
  third_place: boolean
  entry_a: CompetitionEntryRef | null
  entry_b: CompetitionEntryRef | null
  athlete_ids: string[]
  court_id: string | null
  scheduled_at: string | null
}

export interface HiddenKnockoutMatch {
  category_id: string
  stage: 'knockout'
  bracket?: MatchBracket | null
  round: number
}

export interface ChampionshipSchedule {
  championship: {
    id: string
    arena_id: string
    name: string
    status: ChampionshipStatus
    revision: number
    starts_at: string | null
    ends_at: string | null
    location_kind: LocationKind
    match_minutes: number
    interval_minutes: number
    tolerance_minutes: number
  }
  courts: ScheduleCourt[]
  windows: ScheduleWindow[]
  matches: ScheduleMatch[]
  hidden_knockout_matches?: HiddenKnockoutMatch[]
}

export interface ScheduleItem {
  match_id: string
  court_id: string | null
  scheduled_at: string | null
}

