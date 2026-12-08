import { z } from 'zod'
import { championshipPayloadSchema } from './payload'
import type {
  Circuit,
  CircuitCategory,
  CircuitComposition,
  CircuitScoring,
  CircuitStage,
  CircuitTiebreaker,
  FinalEligibilityKind,
} from './circuit-types'
import { finalEligibilityOf } from './final-eligibility'

export const CIRCUIT_TIEBREAKERS: CircuitTiebreaker[] = ['firsts', 'last_stage', 'stages_played']
export const CIRCUIT_LIFECYCLE_ACTIONS = ['publish', 'finish', 'reopen', 'archive'] as const
export type CircuitLifecycleAction = (typeof CIRCUIT_LIFECYCLE_ACTIONS)[number]

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const revision = z.number().int().min(1)

function validDay(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

const seasonDay = (message: string) => z.string().refine(validDay, message)

export const circuitPayloadSchema = z
  .object({
    name: z.string().trim().min(1, 'Informe o nome do circuito.').max(120, 'O nome deve ter no máximo 120 caracteres.'),
    description: z.string().max(5000, 'A descrição deve ter no máximo 5000 caracteres.').nullable(),
    sport_id: z.guid('Escolha a modalidade do circuito.'),
    season_starts_on: seasonDay('Informe o início da temporada.'),
    season_ends_on: seasonDay('Informe o fim da temporada.'),
  })
  .strict()
  .refine(value => value.season_ends_on >= value.season_starts_on, {
    message: 'O fim da temporada não pode ser antes do início.',
  })

export type CircuitPayload = z.infer<typeof circuitPayloadSchema>

export const circuitInputSchema = z
  .object({
    circuitId: z.guid().nullable(),
    expectedRevision: revision.nullable(),
    payload: circuitPayloadSchema,
  })
  .refine(value => (value.circuitId === null) === (value.expectedRevision === null), { message: 'Dados do circuito inválidos.' })

export const circuitRefSchema = z.object({ circuitId: z.guid() })

export const circuitCategoryPayloadSchema = z
  .object({
    name: z.string().trim().min(1, 'Informe o nome da categoria.').max(80, 'O nome da categoria deve ter no máximo 80 caracteres.'),
    composition: z.enum(['single', 'double'], { error: 'Escolha individual ou dupla.' }),
    position: z.number().int().min(0).max(1000),
  })
  .strict()

export type CircuitCategoryPayload = z.infer<typeof circuitCategoryPayloadSchema>

export const circuitCategoryInputSchema = z
  .object({
    circuitId: z.guid(),
    categoryId: z.guid().nullable(),
    expectedRevision: revision.nullable(),
    payload: circuitCategoryPayloadSchema,
  })
  .refine(value => (value.categoryId === null) === (value.expectedRevision === null), { message: 'Dados da categoria inválidos.' })

export const deleteCircuitCategoryInputSchema = z.object({
  circuitId: z.guid(),
  categoryId: z.guid(),
  expectedRevision: revision,
})

const points = z
  .number({ error: 'Os pontos precisam ser números inteiros.' })
  .int('Os pontos precisam ser números inteiros.')
  .min(0, 'Os pontos precisam ser inteiros de 0 a 100000.')
  .max(100000, 'Os pontos precisam ser inteiros de 0 a 100000.')

export const circuitScoringSchema = z
  .object({
    table: z.array(points).min(1, 'A tabela de pontos precisa ter de 1 a 64 colocações.').max(64, 'A tabela de pontos precisa ter de 1 a 64 colocações.'),
    participation: points,
    best_results: z.number().int().min(1, 'Resultados válidos precisa ser de 1 a 100.').max(100, 'Resultados válidos precisa ser de 1 a 100.').nullable(),
    tiebreakers: z.array(z.enum(CIRCUIT_TIEBREAKERS)),
  })
  .strict()
  .refine(value => value.table.every((item, index) => index === 0 || item <= value.table[index - 1]), {
    message: 'Uma colocação pior não pode valer mais pontos.',
  })
  .refine(value => value.participation <= value.table[value.table.length - 1], {
    message: 'A participação não pode valer mais que a última colocação da tabela.',
  })
  .refine(value => new Set(value.tiebreakers).size === value.tiebreakers.length, {
    message: 'Cada critério de desempate aparece uma vez só.',
  })

export const circuitScoringInputSchema = z.object({
  circuitId: z.guid(),
  expectedRevision: revision,
  scoring: circuitScoringSchema,
})

export const circuitLifecycleInputSchema = z.object({
  circuitId: z.guid(),
  expectedRevision: revision,
  action: z.enum(CIRCUIT_LIFECYCLE_ACTIONS),
})

export const weightPercent = z
  .number({ error: 'O peso precisa ser um número inteiro.' })
  .int('O peso precisa ser um número inteiro.')
  .min(1, 'O peso precisa estar entre 1 e 1000.')
  .max(1000, 'O peso precisa estar entre 1 e 1000.')

export const circuitStageWeightInputSchema = z.object({
  circuitId: z.guid(),
  championshipId: z.guid(),
  expectedRevision: revision,
  weightPercent,
})

export const FINAL_ELIGIBILITY_MAX: Record<FinalEligibilityKind, number> = { top_n: 1024, min_points: 100_000_000 }

const FINAL_ELIGIBILITY_RANGE_MESSAGE: Record<FinalEligibilityKind, string> = {
  top_n: 'O número de classificados deve estar entre 1 e 1024.',
  min_points: 'A pontuação mínima deve estar entre 1 e 100.000.000.',
}

const FINAL_ELIGIBILITY_MISSING_MESSAGE: Record<FinalEligibilityKind, string> = {
  top_n: 'Informe quantos atletas se classificam.',
  min_points: 'Informe a pontuação mínima.',
}

const FINAL_ELIGIBILITY_WHOLE_MESSAGE: Record<FinalEligibilityKind, string> = {
  top_n: 'O número de classificados precisa ser um número inteiro.',
  min_points: 'A pontuação mínima precisa ser um número inteiro.',
}

function finalEligibilityValue(kind: FinalEligibilityKind) {
  return z
    .number({ error: FINAL_ELIGIBILITY_WHOLE_MESSAGE[kind] })
    .int(FINAL_ELIGIBILITY_WHOLE_MESSAGE[kind])
    .min(1, FINAL_ELIGIBILITY_RANGE_MESSAGE[kind])
    .max(FINAL_ELIGIBILITY_MAX[kind], FINAL_ELIGIBILITY_RANGE_MESSAGE[kind])
}

export const finalEligibilitySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('top_n'), value: finalEligibilityValue('top_n') }).strict(),
  z.object({ kind: z.literal('min_points'), value: finalEligibilityValue('min_points') }).strict(),
])

export const circuitStageFinalSchema = z
  .object({
    isFinal: z.boolean(),
    eligibility: finalEligibilitySchema.nullable(),
  })
  .strict()
  .refine(value => value.isFinal || value.eligibility === null, {
    message: 'Só a grande final tem critério de classificação.',
  })

export type CircuitStageFinal = z.infer<typeof circuitStageFinalSchema>

export const NOT_FINAL: CircuitStageFinal = { isFinal: false, eligibility: null }

export interface CircuitStageFinalPayload {
  is_final: boolean
  final_eligibility: FinalEligibilityKind | null
  final_eligibility_value: number | null
}

export function circuitStageFinalPayload(final: CircuitStageFinal): CircuitStageFinalPayload {
  const eligibility = final.isFinal ? final.eligibility : null
  return {
    is_final: final.isFinal,
    final_eligibility: eligibility?.kind ?? null,
    final_eligibility_value: eligibility?.value ?? null,
  }
}

export const circuitStageFinalInputSchema = z.object({
  circuitId: z.guid(),
  championshipId: z.guid(),
  expectedRevision: revision,
  final: circuitStageFinalSchema,
})

export const createCircuitStageInputSchema = z.object({
  circuitId: z.guid(),
  weightPercent,
  final: circuitStageFinalSchema,
  payload: championshipPayloadSchema,
})

export function stageFinalFrom(stage: Pick<CircuitStage, 'is_final' | 'final_eligibility' | 'final_eligibility_value'>): CircuitStageFinal {
  return { isFinal: stage.is_final, eligibility: finalEligibilityOf(stage) }
}

export type FinalEligibilityChoice = 'free' | FinalEligibilityKind

export interface StageFinalDraft {
  isFinal: boolean
  choice: FinalEligibilityChoice
  value: string
}

export const EMPTY_STAGE_FINAL_DRAFT: StageFinalDraft = { isFinal: false, choice: 'free', value: '' }

export function stageFinalDraftFrom(final: CircuitStageFinal): StageFinalDraft {
  if (!final.isFinal) return EMPTY_STAGE_FINAL_DRAFT
  if (!final.eligibility) return { isFinal: true, choice: 'free', value: '' }
  return { isFinal: true, choice: final.eligibility.kind, value: String(final.eligibility.value) }
}

export function validateStageFinalDraft(draft: StageFinalDraft): Validation<CircuitStageFinal> {
  if (!draft.isFinal) return { ok: true, payload: NOT_FINAL }
  if (draft.choice === 'free') return { ok: true, payload: { isFinal: true, eligibility: null } }
  if (draft.value.trim() === '') return { ok: false, error: FINAL_ELIGIBILITY_MISSING_MESSAGE[draft.choice] }
  return validate(circuitStageFinalSchema, { isFinal: true, eligibility: { kind: draft.choice, value: integerNumber(draft.value) } })
}

export function sameStageFinal(left: CircuitStageFinal, right: CircuitStageFinal): boolean {
  return (
    left.isFinal === right.isFinal &&
    (left.eligibility?.kind ?? null) === (right.eligibility?.kind ?? null) &&
    (left.eligibility?.value ?? null) === (right.eligibility?.value ?? null)
  )
}

export interface CircuitDraft {
  name: string
  description: string
  sportId: string
  seasonStartsOn: string
  seasonEndsOn: string
}

export function emptyCircuitDraft(): CircuitDraft {
  return { name: '', description: '', sportId: '', seasonStartsOn: '', seasonEndsOn: '' }
}

export function circuitDraftFrom(circuit: Circuit): CircuitDraft {
  return {
    name: circuit.name,
    description: circuit.description ?? '',
    sportId: circuit.sport_id,
    seasonStartsOn: circuit.season_starts_on,
    seasonEndsOn: circuit.season_ends_on,
  }
}

export function circuitPayload(draft: CircuitDraft): CircuitPayload {
  const description = draft.description.trim()
  return {
    name: draft.name.trim(),
    description: description || null,
    sport_id: draft.sportId,
    season_starts_on: draft.seasonStartsOn,
    season_ends_on: draft.seasonEndsOn,
  }
}

type Validation<T> = { ok: true; payload: T } | { ok: false; error: string }

function validate<T>(schema: z.ZodType<T>, value: unknown): Validation<T> {
  const result = schema.safeParse(value)
  if (result.success) return { ok: true, payload: result.data }
  return { ok: false, error: result.error.issues[0]?.message ?? 'Revise os dados informados.' }
}

export function validateCircuitDraft(draft: CircuitDraft): Validation<CircuitPayload> {
  return validate(circuitPayloadSchema, circuitPayload(draft))
}

export interface CircuitCategoryRow {
  key: string
  id: string | null
  revision: number | null
  inUse: boolean
  name: string
  composition: CircuitComposition
  savedName: string
  savedComposition: CircuitComposition | null
}

export function circuitCategoryRowFrom(category: CircuitCategory): CircuitCategoryRow {
  return {
    key: category.id,
    id: category.id,
    revision: category.revision,
    inUse: category.in_use,
    name: category.name,
    composition: category.composition,
    savedName: category.name,
    savedComposition: category.composition,
  }
}

export function newCircuitCategoryRow(key: string): CircuitCategoryRow {
  return {
    key,
    id: null,
    revision: null,
    inUse: false,
    name: '',
    composition: 'double',
    savedName: '',
    savedComposition: null,
  }
}

export function circuitCategoryRowDirty(row: CircuitCategoryRow): boolean {
  return row.id === null || row.name.trim() !== row.savedName || row.composition !== row.savedComposition
}

export function validateCircuitCategoryRow(row: CircuitCategoryRow, position: number): Validation<CircuitCategoryPayload> {
  return validate(circuitCategoryPayloadSchema, { name: row.name.trim(), composition: row.composition, position })
}

export interface ScoringDraft {
  table: string[]
  participationEnabled: boolean
  participation: string
  bestResults: string
  tiebreakers: CircuitTiebreaker[]
}

export function scoringDraftFrom(scoring: CircuitScoring): ScoringDraft {
  return {
    table: scoring.table.map(String),
    participationEnabled: scoring.participation > 0,
    participation: String(scoring.participation),
    bestResults: scoring.best_results === null ? '' : String(scoring.best_results),
    tiebreakers: [...scoring.tiebreakers],
  }
}

function integerNumber(value: string): number {
  const trimmed = value.trim()
  return /^-?\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

function wholeNumber(value: string): number {
  const trimmed = value.trim()
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

export function scoringPayload(draft: ScoringDraft): CircuitScoring {
  return {
    table: draft.table.map(wholeNumber),
    participation: draft.participationEnabled ? wholeNumber(draft.participation) : 0,
    best_results: draft.bestResults === '' ? null : wholeNumber(draft.bestResults),
    tiebreakers: draft.tiebreakers,
  }
}

export function validateScoringDraft(draft: ScoringDraft): Validation<CircuitScoring> {
  return validate(circuitScoringSchema, scoringPayload(draft))
}

function adoptedCategory(row: CircuitCategoryRow, circuit: Circuit, knownIds: Set<string>): CircuitCategory | undefined {
  const fresh = circuit.categories.filter(category => !knownIds.has(category.id))
  return (
    fresh.find(category => category.name === row.name.trim() && category.composition === row.composition) ?? fresh[0]
  )
}

export function mergeCircuitCategoryRows(rows: CircuitCategoryRow[], circuit: Circuit, savedKey: string | null): CircuitCategoryRow[] {
  const knownIds = new Set(rows.flatMap(row => (row.id ? [row.id] : [])))
  const byId = new Map(circuit.categories.map(category => [category.id, category]))
  const merged: CircuitCategoryRow[] = []
  for (const row of rows) {
    if (row.key === savedKey) {
      const category = row.id ? byId.get(row.id) : adoptedCategory(row, circuit, knownIds)
      if (category) {
        knownIds.add(category.id)
        merged.push({ ...circuitCategoryRowFrom(category), key: row.key })
      }
      continue
    }
    const category = row.id ? byId.get(row.id) : undefined
    if (row.id && !category) {
      if (circuitCategoryRowDirty(row)) merged.push(row)
      continue
    }
    if (!category) {
      merged.push(row)
      continue
    }
    merged.push(circuitCategoryRowDirty(row) ? { ...row, inUse: category.in_use } : { ...circuitCategoryRowFrom(category), key: row.key })
  }
  const listed = new Set(merged.flatMap(row => (row.id ? [row.id] : [])))
  for (const category of circuit.categories) {
    if (!listed.has(category.id) && !knownIds.has(category.id)) merged.push(circuitCategoryRowFrom(category))
  }
  return merged
}

export type CircuitCategoryConflict = 'stale' | 'circuit_category_in_use'

export function circuitCategoryConflict(code: string | undefined): CircuitCategoryConflict | null {
  return code === 'stale' || code === 'circuit_category_in_use' ? code : null
}

export function settleCircuitCategoryConflict(
  rows: CircuitCategoryRow[],
  circuit: Circuit,
  key: string,
  conflict: CircuitCategoryConflict,
): CircuitCategoryRow[] {
  if (conflict === 'stale') return mergeCircuitCategoryRows(rows, circuit, key)
  const reverted = rows.map(row => (row.key === key && row.savedComposition ? { ...row, composition: row.savedComposition } : row))
  return mergeCircuitCategoryRows(reverted, circuit, null)
}

export function pendingCircuitCategoryRows(rows: CircuitCategoryRow[]): CircuitCategoryRow[] {
  return rows.filter(row => circuitCategoryRowDirty(row) && !(row.id === null && row.name.trim() === ''))
}
