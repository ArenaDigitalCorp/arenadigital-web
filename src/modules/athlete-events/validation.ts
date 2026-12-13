import { isValidCpf, onlyDigits } from '@/lib/brasil-document'
import { isStrongPassword, STRONG_PASSWORD_HELP } from '@/lib/password-policy'

export interface AthleteSignUpInput {
  firstName: string
  lastName: string
  cpf: string
  email: string
  password: string
  acceptedTerms: boolean
  next: string | null
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NAME_MAX = 80

export function normalizeSignUpEmail(value: string) {
  return value.trim().toLowerCase()
}

export function validateAthleteSignUp(input: AthleteSignUpInput): string | null {
  const firstName = input.firstName.trim()
  const lastName = input.lastName.trim()
  const email = normalizeSignUpEmail(input.email)
  if (!firstName || firstName.length > NAME_MAX) return 'Informe seu nome.'
  if (!lastName || lastName.length > NAME_MAX) return 'Informe seu sobrenome.'
  if (!isValidCpf(onlyDigits(input.cpf))) return 'Informe um CPF válido.'
  if (!EMAIL_PATTERN.test(email) || email.length > 254) return 'Informe um e-mail válido.'
  if (!isStrongPassword(input.password)) return STRONG_PASSWORD_HELP
  if (!input.acceptedTerms) return 'Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.'
  return null
}

const GUEST_NAME_MAX = 80

export function normalizeGuestName(value: string) {
  return value.trim().replace(/\s+/g, ' ')
}

export function validateGuestName(value: string): string | null {
  const name = normalizeGuestName(value)
  if (name.length < 2) return 'Informe o nome do convidado.'
  if (name.length > GUEST_NAME_MAX) return `O nome do convidado deve ter até ${GUEST_NAME_MAX} caracteres.`
  return null
}

export function validatePartnerEmail(value: string): string | null {
  const email = normalizeSignUpEmail(value)
  return EMAIL_PATTERN.test(email) && email.length <= 254 ? null : 'Informe um e-mail válido.'
}

export function validateNewPassword(password: string, confirmation: string): string | null {
  if (!isStrongPassword(password)) return STRONG_PASSWORD_HELP
  if (password !== confirmation) return 'As senhas não conferem.'
  return null
}
