import { PARTNER_NOT_FOUND } from './errors'
import type { AthleteActionResult, ChampionshipPartner } from './types'
import { normalizeGuestName, validateGuestName } from './validation'

export type AccountPartner = { kind: 'account'; athlete_id: string; name: string; email: string }
export type GuestPartner = { kind: 'guest'; name: string; email: string }
export type SlotPartner = AccountPartner | GuestPartner

export const NO_ACCOUNT_FOR_EMAIL = 'Não há conta de atleta com este e-mail.'

export function partnerFromLookup(
  result: AthleteActionResult<ChampionshipPartner>,
  name: string,
  email: string,
): SlotPartner | string {
  if (result.success) return { kind: 'account', athlete_id: result.data.athlete_id, name: result.data.name, email }
  if (result.code !== PARTNER_NOT_FOUND) return result.error
  const nameError = validateGuestName(name)
  return nameError ? `${NO_ACCOUNT_FOR_EMAIL} ${nameError}` : { kind: 'guest', name: normalizeGuestName(name), email }
}
