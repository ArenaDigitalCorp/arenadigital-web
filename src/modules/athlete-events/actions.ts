'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { findAthleteByCpf, findUserByCpf, findUserByEmail } from '@/lib/account-identity'
import { normalizeCpf } from '@/lib/brasil-document'
import { observeServerAction } from '@/lib/observability/server'
import { championshipsAvailable } from '@/lib/championships-availability'
import { ARENA_TERMS_VERSION } from '@/modules/terms/arena-terms'
import { ChampionshipPixError, invokeChampionshipPix, type ChampionshipPixRequest } from '@/modules/championships/pix-edge'
import { ticketPurchaseInputSchema } from '@/modules/championships/ticketing-payload'
import { teamNameCharacterError, TEAM_SIZE_MAX } from '@/modules/championships/composition'
import { ATHLETE_SESSION_REQUIRED_MESSAGE, AthleteEventsError, orderPaymentErrorMessage, PARTNER_NOT_FOUND, paymentErrorMessage } from './errors'
import { EVENTS_MY_REGISTRATIONS, authCallbackPath, championshipPath, isUuid, paymentPath, postAuthPath, ticketOrderPaymentPath } from './paths'
import { isPaymentMethod, type PaymentMethod } from './payment-phase'
import {
  acceptGuestInvite,
  cancelMyRegistration,
  claimGuestEntries,
  ensureAthleteProfile,
  findChampionshipPartner,
  getMyRegistrationPayment,
  getMyTicketOrderPayment,
  markMyNotificationsRead,
  purchaseChampionshipTickets,
  registerChampionshipEntry,
  updateMyGuest,
} from './server'
import type {
  AthleteActionResult,
  ChampionshipPartner,
  EntryPartner,
  GuestUpdateResult,
  MyRegistration,
  RegistrationPaymentView,
  RegistrationWriteResult,
  TicketOrderPaymentView,
  TicketPurchaseResult,
} from './types'
import {
  normalizeGuestName,
  normalizeSignUpEmail,
  validateAthleteSignUp,
  validateGuestName,
  validatePartnerEmail,
  type AthleteSignUpInput,
} from './validation'

type Observer = Awaited<ReturnType<typeof observeServerAction>>
type SignUpOutcome = { status: 'signed_in' | 'confirm_email'; next: string }

const ACCOUNT_EXISTS_MESSAGE = 'Não foi possível criar esta conta. Se você já possui cadastro, entre ou recupere sua senha.'
const CPF_IN_USE_MESSAGE = 'Este CPF já está vinculado a outro e-mail. Use o e-mail cadastrado ou recupere o acesso.'
const SIGN_UP_FAILED_MESSAGE = 'Não foi possível criar sua conta agora. Tente novamente em instantes.'
const INVALID_REQUEST_MESSAGE = 'Não foi possível validar a solicitação. Recarregue a página e tente novamente.'
const GUEST_EMAIL_MISSING = 'Informe o e-mail do convidado.'
const CHAMPIONSHIPS_UNAVAILABLE_MESSAGE = 'Campeonatos estará disponível em breve.'

function championshipsUnavailable<T>(): AthleteActionResult<T> {
  return { success: false, error: CHAMPIONSHIPS_UNAVAILABLE_MESSAGE }
}

function finish<T>(observer: Observer, result: AthleteActionResult<T>): AthleteActionResult<T> {
  observer.complete(result.success ? 'completed' : 'rejected')
  return result
}

function fail<T>(
  observer: Observer,
  operation: string,
  error: unknown,
  fallback: string,
  edgeMessage: (code: string | null | undefined) => string = paymentErrorMessage,
): AthleteActionResult<T> {
  if (error instanceof AthleteEventsError) {
    return finish<T>(observer, { success: false, error: error.message, ...(error.code ? { code: error.code } : {}) })
  }
  if (error instanceof ChampionshipPixError) {
    if ((error.status ?? 500) >= 500 && error.status !== 503) observer.log('error', `athlete_events.${operation}.edge_failed`, { code: error.code, status: error.status })
    return finish<T>(observer, { success: false, error: edgeMessage(error.code), ...(error.code ? { code: error.code } : {}) })
  }
  observer.log('error', `athlete_events.${operation}.failed`, { error })
  observer.complete('failed')
  return { success: false, error: fallback }
}

async function emailRedirectTo(next: string) {
  const requestOrigin = (await headers()).get('origin')
  const candidate = requestOrigin || process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL
  if (!candidate) return undefined
  try {
    const origin = new URL(candidate)
    const isLocal = ['localhost', '127.0.0.1'].includes(origin.hostname)
    if (origin.protocol !== 'https:' && !(isLocal && origin.protocol === 'http:')) return undefined
    return new URL(authCallbackPath(next), origin.origin).toString()
  } catch {
    return undefined
  }
}

export async function signUpAthleteAction(input: AthleteSignUpInput): Promise<AthleteActionResult<SignUpOutcome>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'sign_up' })
  try {
    const validationError = validateAthleteSignUp(input)
    if (validationError) return finish(observer, { success: false, error: validationError })

    const email = normalizeSignUpEmail(input.email)
    const cpf = normalizeCpf(input.cpf)
    const firstName = input.firstName.trim()
    const lastName = input.lastName.trim()
    const next = postAuthPath(input.next)
    const admin = getSupabaseAdmin()

    const [userByEmail, userByCpf, athleteByCpf] = await Promise.all([
      findUserByEmail(admin, email),
      findUserByCpf(admin, cpf),
      findAthleteByCpf(admin, cpf),
    ])
    if (userByEmail?.auth_user_id) return finish(observer, { success: false, error: ACCOUNT_EXISTS_MESSAGE })
    const ownerId = userByEmail?.id ?? null
    if ((userByCpf && userByCpf.id !== ownerId) || (athleteByCpf && athleteByCpf.id_users !== ownerId)) {
      return finish(observer, { success: false, error: CPF_IN_USE_MESSAGE })
    }

    const supabase = await createSupabaseServerClient()
    const redirectTo = await emailRedirectTo(next)
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
        data: {
          firstName,
          lastName,
          fullName: `${firstName} ${lastName}`,
          name: `${firstName} ${lastName}`,
          cpf,
          role: 'atleta',
          origem_cadastro: 'web',
        },
      },
    })
    if (error) {
      observer.log('warn', 'athlete_events.sign_up.provider_rejected', { status: error.status ?? null })
      return finish(observer, { success: false, error: SIGN_UP_FAILED_MESSAGE })
    }
    if (!data.user || (data.user.identities?.length ?? 0) === 0) {
      return finish(observer, { success: false, error: ACCOUNT_EXISTS_MESSAGE })
    }

    const { error: termsError } = await admin.auth.admin.updateUserById(data.user.id, {
      app_metadata: {
        ...(data.user.app_metadata ?? {}),
        athlete_terms: { version: ARENA_TERMS_VERSION, accepted_at: new Date().toISOString(), source: 'eventos_web' },
      },
    })
    if (termsError) {
      if (data.session) await supabase.auth.signOut()
      await admin.auth.admin.deleteUser(data.user.id).catch(() => null)
      observer.log('error', 'athlete_events.sign_up.terms_failed')
      return finish(observer, { success: false, error: SIGN_UP_FAILED_MESSAGE })
    }

    if (!data.session) return finish(observer, { success: true, data: { status: 'confirm_email', next } })

    const profile = await ensureAthleteProfile(supabase)
    if (!profile.success) {
      await supabase.auth.signOut()
      return finish(observer, { success: false, error: profile.error.message })
    }
    await claimGuestEntries(supabase)
    return finish(observer, { success: true, data: { status: 'signed_in', next } })
  } catch (error) {
    return fail(observer, 'sign_up', error, SIGN_UP_FAILED_MESSAGE)
  }
}

export async function activateAthleteProfileAction(): Promise<AthleteActionResult<{ athleteId: string }>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'activate_profile' })
  try {
    const supabase = await createSupabaseServerClient()
    const { data } = await supabase.auth.getUser()
    if (!data.user) return finish(observer, { success: false, error: ATHLETE_SESSION_REQUIRED_MESSAGE, code: '42501' })
    const profile = await ensureAthleteProfile(supabase)
    if (!profile.success) {
      return finish(observer, { success: false, error: profile.error.message, ...(profile.code ? { code: profile.code } : {}) })
    }
    await claimGuestEntries(supabase)
    return finish(observer, { success: true, data: { athleteId: profile.athleteId } })
  } catch (error) {
    return fail(observer, 'activate_profile', error, 'Não foi possível preparar seu perfil de atleta. Tente entrar novamente.')
  }
}

export async function findPartnerAction(categoryId: string, email: string): Promise<AthleteActionResult<ChampionshipPartner>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'find_partner' })
  try {
    if (!isUuid(categoryId)) return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    const emailError = validatePartnerEmail(email)
    if (emailError) return finish(observer, { success: false, error: emailError })
    const partner = await findChampionshipPartner(categoryId, normalizeSignUpEmail(email))
    return finish(observer, { success: true, data: { athlete_id: partner.athlete_id, name: partner.name } })
  } catch (error) {
    if (error instanceof AthleteEventsError && error.detail === PARTNER_NOT_FOUND) {
      return finish(observer, { success: false, error: error.message, code: PARTNER_NOT_FOUND })
    }
    return fail(observer, 'find_partner', error, 'Não foi possível buscar o parceiro. Tente novamente.')
  }
}

export async function registerEntryAction(input: {
  championshipId: string
  categoryId: string
  partners: unknown
  teamName: string | null
  operationId: string
}): Promise<AthleteActionResult<RegistrationWriteResult>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'register_entry' })
  try {
    if (!isUuid(input.championshipId) || !isUuid(input.categoryId) || !isUuid(input.operationId)) {
      return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    }
    const partners = entryPartners(input.partners)
    if (typeof partners === 'string') return finish(observer, { success: false, error: partners })
    const teamName = typeof input.teamName === 'string' ? input.teamName.trim() || null : null
    const teamNameError = teamName === null ? null : teamNameCharacterError(teamName)
    if (teamNameError) return finish(observer, { success: false, error: teamNameError })
    const registration = await registerChampionshipEntry(input.categoryId, partners, input.operationId, teamName)
    revalidatePath(championshipPath(input.championshipId))
    revalidatePath(EVENTS_MY_REGISTRATIONS)
    return finish(observer, { success: true, data: registration })
  } catch (error) {
    return fail(observer, 'register_entry', error, 'Não foi possível concluir a inscrição. Tente novamente.')
  }
}

function entryPartner(value: unknown): EntryPartner | string {
  if (!value || typeof value !== 'object') return INVALID_REQUEST_MESSAGE
  const candidate = value as Record<string, unknown>
  if ('athlete_id' in candidate) return isUuid(candidate.athlete_id) ? { athlete_id: candidate.athlete_id } : INVALID_REQUEST_MESSAGE
  if (typeof candidate.name !== 'string') return INVALID_REQUEST_MESSAGE
  const nameError = validateGuestName(candidate.name)
  if (nameError) return nameError
  if (candidate.email !== null && candidate.email !== undefined && typeof candidate.email !== 'string') return INVALID_REQUEST_MESSAGE
  if (typeof candidate.email !== 'string' || !candidate.email.trim()) return GUEST_EMAIL_MISSING
  const email = normalizeSignUpEmail(candidate.email)
  const emailError = validatePartnerEmail(email)
  if (emailError) return emailError
  return { name: normalizeGuestName(candidate.name), email }
}

function entryPartners(value: unknown): EntryPartner[] | string {
  if (!Array.isArray(value) || value.length >= TEAM_SIZE_MAX) return INVALID_REQUEST_MESSAGE
  const partners: EntryPartner[] = []
  for (const item of value) {
    const partner = entryPartner(item)
    if (typeof partner === 'string') return partner
    partners.push(partner)
  }
  const athleteIds = partners.flatMap(partner => ('athlete_id' in partner ? [partner.athlete_id] : []))
  const guestEmails = partners.flatMap(partner => ('email' in partner && partner.email ? [partner.email] : []))
  if (new Set(athleteIds).size !== athleteIds.length) return INVALID_REQUEST_MESSAGE
  if (new Set(guestEmails).size !== guestEmails.length) return 'Cada integrante precisa de um e-mail diferente.'
  return partners
}

export async function acceptGuestInviteAction(token: string): Promise<AthleteActionResult<MyRegistration>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'accept_guest_invite' })
  try {
    if (!isUuid(token)) return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    const registration = await acceptGuestInvite(token)
    revalidatePath(championshipPath(registration.championship.id))
    revalidatePath(EVENTS_MY_REGISTRATIONS)
    return finish(observer, { success: true, data: registration })
  } catch (error) {
    return fail(observer, 'accept_guest_invite', error, 'Não foi possível entrar na vaga. Tente novamente.')
  }
}

export async function updateGuestAction(input: {
  registrationId: string
  position: number
  name: string
  email: string
}): Promise<AthleteActionResult<GuestUpdateResult>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'update_guest' })
  try {
    if (!isUuid(input.registrationId) || !Number.isInteger(input.position) || input.position < 2 || input.position > TEAM_SIZE_MAX) {
      return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    }
    if (typeof input.name !== 'string' || (input.email != null && typeof input.email !== 'string')) {
      return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    }
    const nameError = validateGuestName(input.name)
    if (nameError) return finish(observer, { success: false, error: nameError })
    if (!input.email?.trim()) return finish(observer, { success: false, error: GUEST_EMAIL_MISSING })
    const email = normalizeSignUpEmail(input.email)
    const emailError = validatePartnerEmail(email)
    if (emailError) return finish(observer, { success: false, error: emailError })
    const result = await updateMyGuest(input.registrationId, input.position, normalizeGuestName(input.name), email)
    revalidatePath(championshipPath(result.registration.championship.id))
    revalidatePath(EVENTS_MY_REGISTRATIONS)
    return finish(observer, { success: true, data: result })
  } catch (error) {
    return fail(observer, 'update_guest', error, 'Não foi possível corrigir o convidado. Tente novamente.')
  }
}

export async function cancelRegistrationAction(registrationId: string, reason: string | null): Promise<AthleteActionResult<MyRegistration>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'cancel_registration' })
  try {
    if (!isUuid(registrationId)) return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    const trimmed = reason?.trim() ?? ''
    if (trimmed.length > 500) return finish(observer, { success: false, error: 'O motivo deve ter até 500 caracteres.' })
    const registration = await cancelMyRegistration(registrationId, trimmed || null)
    revalidatePath(championshipPath(registration.championship.id))
    revalidatePath(EVENTS_MY_REGISTRATIONS)
    return finish(observer, { success: true, data: registration })
  } catch (error) {
    return fail(observer, 'cancel_registration', error, 'Não foi possível cancelar a inscrição. Tente novamente.')
  }
}

export async function readRegistrationPaymentAction(registrationId: string): Promise<AthleteActionResult<RegistrationPaymentView>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'read_registration_payment' })
  try {
    if (!isUuid(registrationId)) return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    const view = await getMyRegistrationPayment(registrationId)
    if (!view) return finish(observer, { success: false, error: 'Inscrição não encontrada.', code: 'P0002' })
    return finish(observer, { success: true, data: view })
  } catch (error) {
    return fail(observer, 'read_registration_payment', error, 'Não foi possível carregar o pagamento da inscrição. Tente novamente.')
  }
}

export async function markNotificationsReadAction(notificationIds: string[] | null): Promise<AthleteActionResult<{ marked: number }>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'mark_notifications_read' })
  try {
    if (notificationIds !== null && (notificationIds.length === 0 || notificationIds.length > 50 || !notificationIds.every(isUuid))) {
      return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    }
    const marked = await markMyNotificationsRead(notificationIds)
    revalidatePath(EVENTS_MY_REGISTRATIONS)
    return finish(observer, { success: true, data: { marked } })
  } catch (error) {
    return fail(observer, 'mark_notifications_read', error, 'Não foi possível marcar os avisos como lidos. Tente novamente.')
  }
}

type PaymentRequest = { action: 'create'; method: unknown } | { action: 'status' }

function edgeRequest(registrationId: string, request: PaymentRequest): ChampionshipPixRequest {
  if (request.action === 'status') return { action: 'status', registrationId }
  return request.method === 'card' ? { action: 'create', registrationId, method: 'card' } : { action: 'create', registrationId }
}

async function runPaymentAction(
  operation: 'create_registration_payment' | 'refresh_registration_payment',
  registrationId: string,
  request: PaymentRequest,
): Promise<AthleteActionResult<RegistrationPaymentView>> {
  const observer = await observeServerAction({ component: 'athlete_events', operation })
  try {
    if (!isUuid(registrationId)) return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    if (request.action === 'create' && !isPaymentMethod(request.method)) return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    const result = await invokeChampionshipPix<{ registration: RegistrationPaymentView['registration']; payment: RegistrationPaymentView['payment'] }>(
      edgeRequest(registrationId, request),
    )
    if (result.registration.status !== 'pending_payment') {
      revalidatePath(EVENTS_MY_REGISTRATIONS)
      revalidatePath(championshipPath(result.registration.championship.id))
      revalidatePath(paymentPath(registrationId))
    }
    return finish(observer, { success: true, data: { registration: result.registration, payment: result.payment } })
  } catch (error) {
    return fail(observer, operation, error, paymentErrorMessage(null))
  }
}

export async function createRegistrationPaymentAction(registrationId: string, method: PaymentMethod): Promise<AthleteActionResult<RegistrationPaymentView>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  return runPaymentAction('create_registration_payment', registrationId, { action: 'create', method })
}

export async function refreshRegistrationPaymentAction(registrationId: string): Promise<AthleteActionResult<RegistrationPaymentView>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  return runPaymentAction('refresh_registration_payment', registrationId, { action: 'status' })
}

const REQUEST_FIELDS = new Set(['championshipId', 'operationId'])

function purchaseIssueMessage(issues: { message: string; path: PropertyKey[] }[]): string {
  const [issue] = issues
  if (!issue || REQUEST_FIELDS.has(String(issue.path[0]))) return INVALID_REQUEST_MESSAGE
  return issue.message
}

export async function purchaseTicketsAction(input: unknown): Promise<AthleteActionResult<TicketPurchaseResult>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'purchase_tickets' })
  try {
    const parsed = ticketPurchaseInputSchema.safeParse(input)
    if (!parsed.success) return finish(observer, { success: false, error: purchaseIssueMessage(parsed.error.issues) })
    const order = await purchaseChampionshipTickets(parsed.data)
    revalidatePath(championshipPath(parsed.data.championshipId))
    revalidatePath(EVENTS_MY_REGISTRATIONS)
    return finish(observer, { success: true, data: order })
  } catch (error) {
    return fail(observer, 'purchase_tickets', error, 'Não foi possível concluir a compra. Tente novamente.')
  }
}

export async function readTicketOrderPaymentAction(orderId: string): Promise<AthleteActionResult<TicketOrderPaymentView>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  const observer = await observeServerAction({ component: 'athlete_events', operation: 'read_ticket_order_payment' })
  try {
    if (!isUuid(orderId)) return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    const view = await getMyTicketOrderPayment(orderId)
    if (!view) return finish(observer, { success: false, error: 'Pedido não encontrado.', code: 'P0002' })
    return finish(observer, { success: true, data: view })
  } catch (error) {
    return fail(observer, 'read_ticket_order_payment', error, 'Não foi possível carregar o pagamento do pedido. Tente novamente.')
  }
}

function orderEdgeRequest(orderId: string, request: PaymentRequest): ChampionshipPixRequest {
  if (request.action === 'status') return { action: 'order-status', orderId }
  return { action: 'create-order', orderId, method: request.method === 'card' ? 'card' : 'pix' }
}

async function runOrderPaymentAction(
  operation: 'create_ticket_order_payment' | 'refresh_ticket_order_payment',
  orderId: string,
  request: PaymentRequest,
): Promise<AthleteActionResult<TicketOrderPaymentView>> {
  const observer = await observeServerAction({ component: 'athlete_events', operation })
  try {
    if (!isUuid(orderId)) return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    if (request.action === 'create' && !isPaymentMethod(request.method)) return finish(observer, { success: false, error: INVALID_REQUEST_MESSAGE })
    const result = await invokeChampionshipPix<TicketOrderPaymentView>(orderEdgeRequest(orderId, request))
    if (result.order.status !== 'pending_payment') {
      revalidatePath(EVENTS_MY_REGISTRATIONS)
      revalidatePath(championshipPath(result.order.championship.id))
      revalidatePath(ticketOrderPaymentPath(orderId))
    }
    return finish(observer, { success: true, data: { order: result.order, payment: result.payment } })
  } catch (error) {
    return fail(observer, operation, error, orderPaymentErrorMessage(null), orderPaymentErrorMessage)
  }
}

export async function createTicketOrderPaymentAction(orderId: string, method: PaymentMethod): Promise<AthleteActionResult<TicketOrderPaymentView>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  return runOrderPaymentAction('create_ticket_order_payment', orderId, { action: 'create', method })
}

export async function refreshTicketOrderPaymentAction(orderId: string): Promise<AthleteActionResult<TicketOrderPaymentView>> {
  if (!championshipsAvailable()) return championshipsUnavailable()
  return runOrderPaymentAction('refresh_ticket_order_payment', orderId, { action: 'status' })
}
