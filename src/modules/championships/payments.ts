import type { ChampionshipRegistration } from './types'

export function isPaidOnline(registration: Pick<ChampionshipRegistration, 'payment_status' | 'pix'>): boolean {
  return registration.payment_status === 'paid' && registration.pix?.status === 'paid' && !registration.pix.refund_state
}

export function onlineRefundChannel(registration: Pick<ChampionshipRegistration, 'pix'>): string {
  return registration.pix?.billing_type === 'CREDIT_CARD' ? 'no cartão' : 'pelo Pix'
}

export function refundableAmount(registration: Pick<ChampionshipRegistration, 'payment_status' | 'pix' | 'fee'>): number {
  return isPaidOnline(registration) && registration.pix ? registration.pix.amount_cents / 100 : Number(registration.fee)
}
