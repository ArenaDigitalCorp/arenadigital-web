import 'server-only'
import { cache } from 'react'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { AthleteEventsError, isNotFound, type AthleteOperation, type AthleteRpcError } from './errors'
import type {
  ChampionshipGuestInvite,
  ChampionshipNotificationList,
  ChampionshipPartner,
  CurrentAthlete,
  EntryPartner,
  GuestUpdateResult,
  MyRegistration,
  PublicArenaPage,
  PublicChampionshipDetail,
  PublicChampionshipListItem,
  PublicCircuit,
  PublicCompetition,
  BuyerTicketOrder,
  RegistrationPaymentView,
  RegistrationWriteResult,
  TicketOrderPaymentView,
  TicketPurchaseResult,
} from './types'
import type { TicketSaleItem } from '@/modules/championships/types'

type RpcDefinitions = {
  list_public_championships: [
    { p_sport_id: string | null; p_only_open: boolean; p_limit: number; p_offset: number },
    PublicChampionshipListItem[],
  ]
  get_public_championship: [{ p_championship_id: string }, PublicChampionshipDetail]
  get_public_arena_championships: [{ p_slug: string; p_limit: number; p_offset: number }, PublicArenaPage]
  get_public_championship_competition: [{ p_category_id: string }, PublicCompetition]
  get_public_championship_circuit: [{ p_circuit_id: string }, PublicCircuit]
  current_auth_athlete_id: [Record<string, never>, string | null]
  ensure_my_athlete_profile: [Record<string, never>, string]
  list_my_championship_registrations: [Record<string, never>, MyRegistration[]]
  find_championship_partner: [{ p_category_id: string; p_email: string }, ChampionshipPartner]
  register_championship_web_entry_with_guests: [
    { p_category_id: string; p_partners: EntryPartner[]; p_operation_id: string; p_team_name: string | null },
    RegistrationWriteResult,
  ]
  claim_my_championship_guest_entries: [Record<string, never>, { linked: string[] }]
  get_championship_guest_invite: [{ p_token: string }, ChampionshipGuestInvite]
  accept_championship_guest_invite: [{ p_token: string }, MyRegistration]
  update_my_championship_guest: [
    { p_registration_id: string; p_position: number; p_name: string; p_email: string | null },
    GuestUpdateResult,
  ]
  list_my_championship_notifications: [{ p_limit: number }, ChampionshipNotificationList]
  mark_my_championship_notifications_read: [{ p_notification_ids: string[] | null }, number]
  cancel_my_championship_registration: [{ p_registration_id: string; p_reason: string | null }, MyRegistration]
  get_my_championship_registration_payment: [{ p_registration_id: string }, RegistrationPaymentView]
  purchase_championship_tickets: [
    {
      p_championship_id: string
      p_items: TicketSaleItem[]
      p_buyer_name: string
      p_buyer_email: string
      p_operation_id: string
    },
    TicketPurchaseResult,
  ]
  list_my_championship_tickets: [Record<string, never>, BuyerTicketOrder[]]
  get_my_championship_ticket_order_payment: [{ p_order_id: string }, TicketOrderPaymentView]
}

type RpcName = keyof RpcDefinitions
type SessionClient = Awaited<ReturnType<typeof createSupabaseServerClient>>
type RpcResponse<Name extends RpcName> = { data: RpcDefinitions[Name][1] | null; error: AthleteRpcError | null }

export async function callAthleteRpc<Name extends RpcName>(
  session: SessionClient,
  name: Name,
  args: RpcDefinitions[Name][0],
): Promise<RpcResponse<Name>> {
  return (session as unknown as { rpc(name: Name, args: RpcDefinitions[Name][0]): Promise<RpcResponse<Name>> }).rpc(name, args)
}

async function athleteRpc<Name extends RpcName>(
  operation: AthleteOperation,
  name: Name,
  args: RpcDefinitions[Name][0],
): Promise<RpcDefinitions[Name][1]> {
  const session = await createSupabaseServerClient()
  const { data, error } = await callAthleteRpc(session, name, args)
  if (error) throw new AthleteEventsError(operation, error)
  if (data === null) throw new AthleteEventsError(operation, { code: 'P0002' })
  return data
}

async function readOrNull<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load()
  } catch (error) {
    if (error instanceof AthleteEventsError && isNotFound({ code: error.code })) return null
    throw error
  }
}

export function listPublicChampionships(filters: { sportId?: string | null; onlyOpen?: boolean; limit?: number; offset?: number } = {}) {
  return athleteRpc('read', 'list_public_championships', {
    p_sport_id: filters.sportId ?? null,
    p_only_open: filters.onlyOpen ?? false,
    p_limit: filters.limit ?? 50,
    p_offset: filters.offset ?? 0,
  })
}

export function getPublicChampionship(championshipId: string) {
  return readOrNull(() => athleteRpc('read', 'get_public_championship', { p_championship_id: championshipId }))
}

export function getPublicArenaChampionships(slug: string, page: { limit?: number; offset?: number } = {}) {
  return readOrNull(() =>
    athleteRpc('read', 'get_public_arena_championships', { p_slug: slug, p_limit: page.limit ?? 50, p_offset: page.offset ?? 0 }),
  )
}

export function getPublicCircuit(circuitId: string) {
  return readOrNull(() => athleteRpc('read', 'get_public_championship_circuit', { p_circuit_id: circuitId }))
}

export function getPublicCompetition(categoryId: string) {
  return readOrNull(() => athleteRpc('read', 'get_public_championship_competition', { p_category_id: categoryId }))
}

function metadataText(metadata: Record<string, unknown> | undefined, key: string): string {
  const value = metadata?.[key]
  return typeof value === 'string' ? value.trim() : ''
}

function accountName(metadata: Record<string, unknown> | undefined): string {
  for (const key of ['fullName', 'full_name', 'name']) {
    const value = metadataText(metadata, key)
    if (value) return value
  }
  return [metadataText(metadata, 'firstName'), metadataText(metadata, 'lastName')].filter(Boolean).join(' ')
}

export const getAuthState = cache(async (): Promise<{ signedIn: boolean; athlete: CurrentAthlete | null }> => {
  const session = await createSupabaseServerClient()
  const { data: auth } = await session.auth.getUser()
  if (!auth.user) return { signedIn: false, athlete: null }
  const { data, error } = await callAthleteRpc(session, 'current_auth_athlete_id', {})
  if (error || !data) return { signedIn: true, athlete: null }
  return {
    signedIn: true,
    athlete: {
      athleteId: data,
      name: accountName(auth.user.user_metadata),
      email: auth.user.email ?? '',
    },
  }
})

export async function getCurrentAthlete(): Promise<CurrentAthlete | null> {
  return (await getAuthState()).athlete
}

export function listMyRegistrations() {
  return athleteRpc('list', 'list_my_championship_registrations', {})
}

export function getMyRegistrationPayment(registrationId: string) {
  return readOrNull(() => athleteRpc('payment', 'get_my_championship_registration_payment', { p_registration_id: registrationId }))
}

export function purchaseChampionshipTickets(input: {
  championshipId: string
  items: TicketSaleItem[]
  buyerName: string
  buyerEmail: string
  operationId: string
}) {
  return athleteRpc('buy', 'purchase_championship_tickets', {
    p_championship_id: input.championshipId,
    p_items: input.items,
    p_buyer_name: input.buyerName,
    p_buyer_email: input.buyerEmail,
    p_operation_id: input.operationId,
  })
}

export function listMyTicketOrders() {
  return athleteRpc('tickets', 'list_my_championship_tickets', {})
}

export function getMyTicketOrderPayment(orderId: string) {
  return readOrNull(() => athleteRpc('order', 'get_my_championship_ticket_order_payment', { p_order_id: orderId }))
}

export function findChampionshipPartner(categoryId: string, email: string) {
  return athleteRpc('partner', 'find_championship_partner', { p_category_id: categoryId, p_email: email })
}

export function registerChampionshipEntry(categoryId: string, partners: EntryPartner[], operationId: string, teamName: string | null) {
  return athleteRpc('register', 'register_championship_web_entry_with_guests', {
    p_category_id: categoryId,
    p_partners: partners,
    p_operation_id: operationId,
    p_team_name: teamName,
  })
}

export function getGuestInvite(token: string) {
  return readOrNull(() => athleteRpc('invite', 'get_championship_guest_invite', { p_token: token }))
}

export function acceptGuestInvite(token: string) {
  return athleteRpc('invite', 'accept_championship_guest_invite', { p_token: token })
}

export function updateMyGuest(registrationId: string, position: number, name: string, email: string | null) {
  return athleteRpc('guest', 'update_my_championship_guest', {
    p_registration_id: registrationId,
    p_position: position,
    p_name: name,
    p_email: email,
  })
}

export async function claimGuestEntries(session: SessionClient): Promise<number> {
  try {
    const { data, error } = await callAthleteRpc(session, 'claim_my_championship_guest_entries', {})
    return error || !Array.isArray(data?.linked) ? 0 : data.linked.length
  } catch {
    return 0
  }
}

export function listMyNotifications(limit = 20) {
  return athleteRpc('notices', 'list_my_championship_notifications', { p_limit: limit })
}

export function markMyNotificationsRead(notificationIds: string[] | null) {
  return athleteRpc('notices', 'mark_my_championship_notifications_read', { p_notification_ids: notificationIds })
}

export function cancelMyRegistration(registrationId: string, reason: string | null) {
  return athleteRpc('cancel', 'cancel_my_championship_registration', { p_registration_id: registrationId, p_reason: reason })
}

export async function ensureAthleteProfile(session: SessionClient): Promise<{ success: true; athleteId: string } | { success: false; code: string | null; error: AthleteEventsError }> {
  const { data, error } = await callAthleteRpc(session, 'ensure_my_athlete_profile', {})
  if (error || !data) {
    const failure = new AthleteEventsError('profile', error ?? { code: 'P0002' })
    return { success: false, code: failure.code, error: failure }
  }
  return { success: true, athleteId: data }
}
