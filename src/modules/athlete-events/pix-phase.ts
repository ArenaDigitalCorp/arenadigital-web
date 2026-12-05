import type { RegistrationPaymentView } from './types'

export type PixPhase = 'confirmed' | 'cancelled' | 'expired' | 'unavailable' | 'qr' | 'retry' | 'generating' | 'choose'

export const OPEN_CHARGE_PHASES: ReadonlySet<PixPhase> = new Set(['qr', 'generating'])

export const POLLING_PHASES: ReadonlySet<PixPhase> = new Set(['qr', 'retry', 'generating'])

export function timeMs(value: string | null | undefined) {
  return value ? new Date(value).getTime() : Number.NaN
}

export function pixPhaseOf(view: RegistrationPaymentView, now: number): PixPhase {
  const { registration, payment } = view
  if (registration.status === 'confirmed') return 'confirmed'
  if (registration.status === 'cancelled') return 'cancelled'
  if (registration.status !== 'pending_payment') return 'expired'
  const chargeOpen = payment !== null && timeMs(payment.pix_expires_at) > now
  if (chargeOpen && payment.status === 'pending' && payment.pix_payload) return 'qr'
  if (chargeOpen && payment.status === 'retryable') return 'retry'
  if (chargeOpen && (payment.status === 'creating' || payment.status === 'pending')) return 'generating'
  return registration.pix_available ? 'choose' : 'unavailable'
}
