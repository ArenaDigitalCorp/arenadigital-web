import { COMPOSITION_LABEL } from './labels'
import type { Composition } from './types'

export const TEAM_SIZE_MIN = 3
export const TEAM_SIZE_MAX = 12
export const TEAM_SIZE_DEFAULT = 4
export const TEAM_NAME_MAX = 60

const CONTROL_CHARACTER = /[\u0001-\u001f\u007f-\u009f]/
export const TEAM_NAME_INVISIBLE_CHARACTER = /[\u00AD\u034F\u115F\u1160\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0]/
export const TEAM_NAME_INVISIBLE_MESSAGE = 'O nome da equipe tem caracteres invisíveis ou emoji composto. Use letras, números e emojis simples.'

export interface CompositionShape {
  composition: Composition
  team_size?: number | null
}

export function entrySize(category: CompositionShape): number {
  if (category.composition === 'team') return category.team_size ?? 0
  return category.composition === 'double' ? 2 : 1
}

export function compositionLabel(category: CompositionShape): string {
  if (category.composition === 'team' && category.team_size) return `Equipe de ${category.team_size}`
  return COMPOSITION_LABEL[category.composition]
}

export function teamNameCharacterError(name: string): string | null {
  if ([...name].length > TEAM_NAME_MAX) return `O nome da equipe deve ter até ${TEAM_NAME_MAX} caracteres.`
  if (CONTROL_CHARACTER.test(name)) return 'O nome da equipe tem caracteres inválidos.'
  if (TEAM_NAME_INVISIBLE_CHARACTER.test(name)) return TEAM_NAME_INVISIBLE_MESSAGE
  return null
}

export function teamNameError(value: string): string | null {
  const name = value.trim()
  if (!name) return 'Dê um nome à equipe.'
  return teamNameCharacterError(name)
}

export function normalizedEmail(value: string): string {
  return value.trim().toLowerCase()
}

export function repeatedEmail(emails: string[]): boolean {
  const filled = emails.map(normalizedEmail).filter(Boolean)
  return new Set(filled).size !== filled.length
}
