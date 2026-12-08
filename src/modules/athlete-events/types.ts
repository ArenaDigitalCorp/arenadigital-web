import type { FinalEligibility } from '@/modules/championships/circuit-types'
import type {
  CategoryCompetition,
  CategoryRegistrationState,
  ChampionshipFormat,
  ChampionshipStatus,
  Composition,
  Division,
  DrawStatus,
  LocationKind,
  OnlineBillingType,
  ParticipationMode,
  PaymentStatus,
  PixPaymentStatus,
  PublicTicketType,
  RegistrationPixSummary,
  RegistrationSource,
  RegistrationStatus,
  TicketOrder,
} from '@/modules/championships/types'

export type AthleteActionResult<T> = { success: true; data: T } | { success: false; error: string; code?: string }

export interface PublicChampionshipListItem {
  id: string
  name: string
  status: ChampionshipStatus
  banner_url: string | null
  starts_at: string | null
  ends_at: string | null
  location_kind: LocationKind
  organizer_display_name: string | null
  participation_mode: ParticipationMode
  arena: { id: string; name: string; neighborhood: string | null; address: string | null; city: string | null; uf: string | null }
  sports: string[]
  min_fee: string | number | null
  min_paid_fee: string | number | null
  categories_count: number
  registration_state: CategoryRegistrationState
}

export interface PublicCategory {
  id: string
  name: string
  sport_id: string | null
  sport_name: string | null
  division: Division | null
  level_name: string | null
  min_age: number | null
  max_age: number | null
  composition: Composition
  team_size: number | null
  capacity: number | null
  occupied: number
  fee: string | number | null
  cash_hold_hours: number | null
  registration_opens_at: string | null
  registration_closes_at: string | null
  format: ChampionshipFormat
  legs?: number | null
  registration_state: CategoryRegistrationState
  draw_status: DrawStatus
  entries: { id: string; label: string }[]
}

export interface PublicChampionshipDetail {
  id: string
  name: string
  description: string | null
  status: ChampionshipStatus
  banner_url: string | null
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
  arena: {
    id: string
    name: string
    address: string | null
    number: string | null
    complement: string | null
    neighborhood: string | null
    zip_code: string | null
    phone: string | null
    banner_url: string | null
    city: string | null
    uf: string | null
  }
  categories: PublicCategory[]
  ticketing?: PublicTicketing
  final_eligibility?: FinalEligibility | null
}

export interface PublicTicketing {
  enabled: boolean
  tickets_for_registrants: boolean
  sales_open: boolean
  online_payment: boolean
  types: PublicTicketType[]
}

export interface RegistrantCredential {
  code: string
  qr: string
  checked_in_at: string | null
}

export interface MyRegistrationMember {
  athlete_id: string
  name: string
  photo_url: string | null
  position: number
}

export interface MyRegistration {
  id: string
  code: string
  source: RegistrationSource
  status: RegistrationStatus
  payment_status: PaymentStatus
  fee: string | number | null
  hold_expires_at: string | null
  created_at: string
  cancelled_at: string | null
  cancel_reason: string | null
  team_name: string | null
  registered_by_me: boolean
  can_cancel: boolean
  pix_available: boolean
  card_available?: boolean
  pix: RegistrationPixSummary | null
  credential?: RegistrantCredential | null
  category: {
    id: string
    name: string
    composition: Composition
    team_size: number | null
    division: Division | null
    sport_name: string | null
    registration_state: CategoryRegistrationState
  }
  championship: {
    id: string
    name: string
    status: ChampionshipStatus
    starts_at: string | null
    ends_at: string | null
    banner_url: string | null
    arena_id: string
    arena_name: string | null
  }
  members: MyRegistrationMember[]
}

export type RegistrationWriteResult = MyRegistration & { replayed?: boolean }

export interface RegistrationPixCharge {
  id: string
  billing_type?: OnlineBillingType
  status: PixPaymentStatus
  amount_cents: number
  expires_at?: string | null
  pix_expires_at: string | null
  paid_at: string | null
  pix_payload: string | null
  pix_qr_code_base64: string | null
  invoice_url?: string | null
}

export interface RegistrationPaymentView {
  registration: MyRegistration
  payment: RegistrationPixCharge | null
}

export interface BuyerTicketOrder extends TicketOrder {
  championship: {
    id: string
    code: string
    name: string
    status: ChampionshipStatus
    starts_at: string | null
    ends_at: string | null
    banner_url: string | null
    location_kind: LocationKind
    location_details: string | null
    arena_id: string
    arena_name: string | null
  }
  pix_available: boolean
  card_available: boolean
}

export type TicketPurchaseResult = BuyerTicketOrder & { replayed?: boolean }

export interface TicketOrderPaymentView {
  order: BuyerTicketOrder
  payment: RegistrationPixCharge | null
}

export interface ChampionshipPartner {
  athlete_id: string
  name: string
}

export interface PublicCompetitionEntry {
  id: string
  label: string
  seed: number | null
  members: { name: string; photo_url: string | null }[]
}

export type PublicCompetition = Omit<CategoryCompetition, 'entries' | 'events' | 'can_manage'> & {
  can_manage: false
  entries: PublicCompetitionEntry[]
  events: null
}

export type ChampionshipNotificationType =
  | 'championship_registration_confirmed'
  | 'championship_registration_refunded'
  | 'championship_draw_published'
  | 'championship_cancelled'
  | 'championship_registration_cancelled'
  | 'championship_ticket_order_paid'
  | 'championship_ticket_order_refunded'
  | 'championship_ticket_order_cancelled'

export interface ChampionshipNotification {
  id: string
  type: ChampionshipNotificationType
  title: string
  body: string | null
  championship_id: string | null
  registration_id: string | null
  category_id: string | null
  order_id?: string | null
  read_at: string | null
  created_at: string
}

export interface ChampionshipNotificationList {
  unread: number
  items: ChampionshipNotification[]
}

export interface CurrentAthlete {
  athleteId: string
  name: string
  email: string
}
