import type { ChampionshipRegistration } from './types'

export function isPaidByPix(registration: Pick<ChampionshipRegistration, 'payment_status' | 'pix'>): boolean {
  return registration.payment_status === 'paid' && registration.pix?.status === 'paid' && !registration.pix.refund_state
}

export function refundableAmount(registration: Pick<ChampionshipRegistration, 'payment_status' | 'pix' | 'fee'>): number {
  return isPaidByPix(registration) && registration.pix ? registration.pix.amount_cents / 100 : Number(registration.fee)
}
