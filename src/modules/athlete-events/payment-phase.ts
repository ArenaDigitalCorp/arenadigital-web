import type { OnlineBillingType, TicketOrderStatus } from '@/modules/championships/types'
import type { MyRegistration, RegistrationPaymentView, RegistrationPixCharge, TicketOrderPaymentView } from './types'

export type PaymentMethod = 'pix' | 'card'

export type PaymentPhase = 'confirmed' | 'cancelled' | 'expired' | 'unavailable' | 'qr' | 'invoice' | 'retry' | 'generating' | 'choose'

export type PayableStatus = 'pending_payment' | 'confirmed' | 'cancelled' | 'expired'

export interface PaymentSubject {
  status: PayableStatus
  pix_available: boolean
  card_available?: boolean
  hold_expires_at: string | null
}

export interface ChargeView {
  subject: PaymentSubject
  payment: RegistrationPixCharge | null
}

export const OPEN_CHARGE_PHASES: ReadonlySet<PaymentPhase> = new Set(['qr', 'invoice', 'generating'])

export const POLLING_PHASES: ReadonlySet<PaymentPhase> = new Set(['qr', 'invoice', 'retry', 'generating'])

export const PAYMENT_METHODS: readonly PaymentMethod[] = ['pix', 'card']

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === 'string' && (PAYMENT_METHODS as readonly string[]).includes(value)
}

export function timeMs(value: string | null | undefined) {
  return value ? new Date(value).getTime() : Number.NaN
}

export function billingTypeOf(charge: { billing_type?: OnlineBillingType } | null | undefined): OnlineBillingType {
  return charge?.billing_type === 'CREDIT_CARD' ? 'CREDIT_CARD' : 'PIX'
}

export function methodOfCharge(charge: { billing_type?: OnlineBillingType } | null | undefined): PaymentMethod {
  return billingTypeOf(charge) === 'CREDIT_CARD' ? 'card' : 'pix'
}

export function chargeExpiresAt(charge: Pick<RegistrationPixCharge, 'expires_at' | 'pix_expires_at'>): string | null {
  return charge.expires_at ?? charge.pix_expires_at
}

export function availableMethods(registration: Pick<MyRegistration, 'pix_available' | 'card_available'>): PaymentMethod[] {
  return PAYMENT_METHODS.filter(method => (method === 'pix' ? registration.pix_available : registration.card_available === true))
}

export function onlinePaymentAvailable(registration: Pick<MyRegistration, 'pix_available' | 'card_available'>): boolean {
  return availableMethods(registration).length > 0
}

export function safeInvoiceUrl(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

export const LOCKED_METHOD_PHASES: ReadonlySet<PaymentPhase> = new Set(['retry', 'generating'])

const ORDER_PAYABLE_STATUS: Record<TicketOrderStatus, PayableStatus> = {
  pending_payment: 'pending_payment',
  paid: 'confirmed',
  cancelled: 'cancelled',
  expired: 'expired',
}

export function registrationChargeView(view: RegistrationPaymentView): ChargeView {
  const { registration, payment } = view
  const status: PayableStatus =
    registration.status === 'confirmed' || registration.status === 'cancelled' || registration.status === 'pending_payment' ? registration.status : 'expired'
  return {
    subject: { status, pix_available: registration.pix_available, card_available: registration.card_available, hold_expires_at: registration.hold_expires_at },
    payment,
  }
}

export function ticketOrderChargeView(view: TicketOrderPaymentView): ChargeView {
  const { order, payment } = view
  return {
    subject: { status: ORDER_PAYABLE_STATUS[order.status] ?? 'expired', pix_available: order.pix_available, card_available: order.card_available, hold_expires_at: order.hold_expires_at },
    payment,
  }
}

export function defaultChargeMethod(view: ChargeView, phase: PaymentPhase): PaymentMethod {
  const { subject, payment } = view
  if (payment && (OPEN_CHARGE_PHASES.has(phase) || LOCKED_METHOD_PHASES.has(phase))) return methodOfCharge(payment)
  const available = availableMethods(subject)
  if (payment && available.includes(methodOfCharge(payment))) return methodOfCharge(payment)
  return available[0] ?? 'pix'
}

export function chargePhaseOf(view: ChargeView, now: number): PaymentPhase {
  const { subject, payment } = view
  if (subject.status === 'confirmed') return 'confirmed'
  if (subject.status === 'cancelled') return 'cancelled'
  if (subject.status !== 'pending_payment') return 'expired'
  const chargeOpen = payment !== null && timeMs(chargeExpiresAt(payment)) > now
  if (chargeOpen && payment.status === 'pending') {
    if (billingTypeOf(payment) === 'PIX' && payment.pix_payload) return 'qr'
    if (billingTypeOf(payment) === 'CREDIT_CARD' && safeInvoiceUrl(payment.invoice_url)) return 'invoice'
  }
  if (chargeOpen && payment.status === 'retryable') return 'retry'
  if (chargeOpen && (payment.status === 'creating' || payment.status === 'pending')) return 'generating'
  return onlinePaymentAvailable(subject) ? 'choose' : 'unavailable'
}

export function defaultPaymentMethod(view: RegistrationPaymentView, phase: PaymentPhase): PaymentMethod {
  return defaultChargeMethod(registrationChargeView(view), phase)
}

export function paymentPhaseOf(view: RegistrationPaymentView, now: number): PaymentPhase {
  return chargePhaseOf(registrationChargeView(view), now)
}

export function ticketOrderPhaseOf(view: TicketOrderPaymentView, now: number): PaymentPhase {
  return chargePhaseOf(ticketOrderChargeView(view), now)
}

export function paysAtVenue(subject: { pay_at_venue?: boolean }): boolean {
  return subject.pay_at_venue !== false
}

export function paymentOptionsLabel(registration: Pick<MyRegistration, 'pix_available' | 'card_available' | 'pay_at_venue'>): string {
  const methods = availableMethods(registration)
  const venue = paysAtVenue(registration)
  if (methods.length === 2) return venue ? 'com Pix, cartão ou na arena' : 'com Pix ou cartão'
  if (methods[0] === 'pix') return venue ? 'com Pix ou na arena' : 'com Pix'
  if (methods[0] === 'card') return venue ? 'com cartão ou na arena' : 'com cartão'
  return 'na arena'
}

export function holdDurationLabel(category: { hold_minutes?: number | null; cash_hold_hours: number | null }): string | null {
  const minutes = category.hold_minutes ?? (category.cash_hold_hours ? category.cash_hold_hours * 60 : null)
  if (!minutes) return null
  return minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`
}
