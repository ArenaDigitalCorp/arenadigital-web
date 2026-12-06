import type { OnlineBillingType } from '@/modules/championships/types'
import type { MyRegistration, RegistrationPaymentView, RegistrationPixCharge } from './types'

export type PaymentMethod = 'pix' | 'card'

export type PaymentPhase = 'confirmed' | 'cancelled' | 'expired' | 'unavailable' | 'qr' | 'invoice' | 'retry' | 'generating' | 'choose'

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

export function defaultPaymentMethod(view: RegistrationPaymentView, phase: PaymentPhase): PaymentMethod {
  const { registration, payment } = view
  if (payment && (OPEN_CHARGE_PHASES.has(phase) || LOCKED_METHOD_PHASES.has(phase))) return methodOfCharge(payment)
  const available = availableMethods(registration)
  if (payment && available.includes(methodOfCharge(payment))) return methodOfCharge(payment)
  return available[0] ?? 'pix'
}

export function paymentPhaseOf(view: RegistrationPaymentView, now: number): PaymentPhase {
  const { registration, payment } = view
  if (registration.status === 'confirmed') return 'confirmed'
  if (registration.status === 'cancelled') return 'cancelled'
  if (registration.status !== 'pending_payment') return 'expired'
  const chargeOpen = payment !== null && timeMs(chargeExpiresAt(payment)) > now
  if (chargeOpen && payment.status === 'pending') {
    if (billingTypeOf(payment) === 'PIX' && payment.pix_payload) return 'qr'
    if (billingTypeOf(payment) === 'CREDIT_CARD' && safeInvoiceUrl(payment.invoice_url)) return 'invoice'
  }
  if (chargeOpen && payment.status === 'retryable') return 'retry'
  if (chargeOpen && (payment.status === 'creating' || payment.status === 'pending')) return 'generating'
  return onlinePaymentAvailable(registration) ? 'choose' : 'unavailable'
}

export function paymentOptionsLabel(registration: Pick<MyRegistration, 'pix_available' | 'card_available'>): string {
  const methods = availableMethods(registration)
  if (methods.length === 2) return 'com Pix, cartão ou na arena'
  if (methods[0] === 'pix') return 'com Pix ou na arena'
  if (methods[0] === 'card') return 'com cartão ou na arena'
  return 'na arena'
}
