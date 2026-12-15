import { z } from 'zod'
import { isValidPhone, normalizeEmail, normalizePhone } from '@/lib/brasil-document'
import { parseBrazilianDecimal, formatDecimalInput } from '@/lib/format'
import { isSecondChanceFormat, leagueLegs, MAX_RETURN_LEG_ENTRIES, MAX_ROUND_ROBIN_ENTRIES, MAX_SECOND_CHANCE_ENTRIES, MIN_SECOND_CHANCE_ENTRIES, scoringConfigFor, scoringPresetFrom, type LeagueLegs, type ScoringPreset } from './bracket/rules'
import { teamNameCharacterError, TEAM_SIZE_DEFAULT, TEAM_SIZE_MAX, TEAM_SIZE_MIN } from './composition'
import { instantToLocalDate, instantToLocalInput, localDayEnd, localDayStart, localInputIssue, localInputToInstant } from './datetime'
import type {
  Championship,
  ChampionshipCategory,
  ChampionshipFormat,
  Composition,
  Division,
  LocationKind,
  ParticipationMode,
} from './types'

export interface ChampionshipDraft {
  name: string
  description: string
  bannerUrl: string
  organizerDisplayName: string
  contactPhone: string
  contactEmail: string
  targetAudience: string
  ageRangeLabel: string
  startsAt: string
  endsAt: string
  locationKind: LocationKind
  locationDetails: string
  participationMode: ParticipationMode
  maxEntriesPerAthlete: string
  cancellationPolicy: string
  regulation: string
}

export interface CategoryDraft {
  sportId: string
  name: string
  division: Division
  levelId: string
  minAge: string
  maxAge: string
  composition: Composition
  teamSize: string
  capacity: string
  minEntries: string
  fee: string
  cashHoldHours: string
  payAtVenueEnabled: boolean
  registrationOpensOn: string
  registrationClosesOn: string
  savedRegistrationOpensAt: string | null
  savedRegistrationClosesAt: string | null
  format: ChampionshipFormat
  legs: LeagueLegs
  groupSize: string
  qualifiersPerGroup: string
  thirdPlace: boolean
  scoring: ScoringPreset
  gamesPerSet: string
  baseConfig: Record<string, unknown>
  position: string
  circuitCategoryId: string
}

const optionalText = (max: number, label: string) =>
  z.string().max(max, `${label} deve ter no máximo ${max} caracteres.`).nullable()

const optionalInteger = (min: number, max: number, label: string) =>
  z.number({ error: `${label} deve ser um número inteiro.` }).int(`${label} deve ser um número inteiro.`).min(min, `${label} deve estar entre ${min} e ${max}.`).max(max, `${label} deve estar entre ${min} e ${max}.`).nullable()

export const championshipPayloadSchema = z
  .object({
    name: z.string().min(1, 'Informe o nome do campeonato.').max(120, 'O nome deve ter no máximo 120 caracteres.'),
    description: optionalText(5000, 'A descrição'),
    banner_url: z.string().regex(/^https:\/\//, 'Imagem de capa inválida.').max(1000).nullable(),
    organizer_display_name: optionalText(120, 'O organizador'),
    contact_phone: z
      .string()
      .refine(isValidPhone, 'Informe um telefone de contato válido, com DDD ou código do país.')
      .transform(value => normalizePhone(value) ?? value)
      .nullable(),
    contact_email: z.string().transform(normalizeEmail).pipe(z.email('E-mail de contato inválido.').max(200)).nullable(),
    target_audience: optionalText(200, 'O público-alvo'),
    age_range_label: optionalText(60, 'A faixa etária'),
    starts_at: z.string().nullable(),
    ends_at: z.string().nullable(),
    location_kind: z.enum(['arena', 'other', 'to_confirm']),
    location_details: optionalText(500, 'O endereço'),
    participation_mode: z.enum(['free', 'paid']),
    max_entries_per_athlete: optionalInteger(1, 20, 'O limite de inscrições por atleta'),
    cancellation_policy: optionalText(5000, 'A política de cancelamento'),
    regulation: optionalText(50000, 'O regulamento'),
  })
  .strict()
  .refine(value => !value.starts_at || !value.ends_at || value.ends_at >= value.starts_at, {
    message: 'A data de término deve ser posterior ao início.',
  })

export type ChampionshipPayload = z.infer<typeof championshipPayloadSchema>

function validGamesPerSet(config: Record<string, unknown>): boolean {
  const games = config.games_per_set
  return games === undefined || (typeof games === 'number' && Number.isInteger(games) && games >= 1 && games <= 9)
}

function validGroupConfig(config: Record<string, unknown>): boolean {
  const size = config.group_size
  const qualifiers = config.qualifiers_per_group
  return (
    typeof size === 'number' &&
    Number.isInteger(size) &&
    size >= 3 &&
    size <= 16 &&
    typeof qualifiers === 'number' &&
    Number.isInteger(qualifiers) &&
    qualifiers >= 1 &&
    qualifiers < size
  )
}

export const categoryPayloadSchema = z
  .object({
    sport_id: z.guid('Escolha o esporte da categoria.'),
    name: z.string().min(1, 'Informe o nome da categoria.').max(80, 'O nome da categoria deve ter no máximo 80 caracteres.'),
    division: z.enum(['male', 'female', 'mixed', 'open']),
    level_id: z.guid().nullable(),
    min_age: optionalInteger(0, 120, 'A idade mínima'),
    max_age: optionalInteger(0, 120, 'A idade máxima'),
    composition: z.enum(['single', 'double', 'team']),
    team_size: optionalInteger(TEAM_SIZE_MIN, TEAM_SIZE_MAX, 'O número de atletas por equipe'),
    capacity: optionalInteger(2, 1024, 'O número de vagas'),
    min_entries: optionalInteger(2, 1024, 'O mínimo de inscrições'),
    fee: z.string().regex(/^\d{1,6}\.\d{2}$/, 'Valor de inscrição inválido.'),
    pay_at_venue_enabled: z.boolean(),
    cash_hold_hours: z.number({ error: 'Informe o prazo de pagamento em horas.' }).int('Informe o prazo de pagamento em horas.').min(1, 'O prazo de pagamento deve estar entre 1 e 720 horas.').max(720, 'O prazo de pagamento deve estar entre 1 e 720 horas.'),
    registration_opens_at: z.string().nullable(),
    registration_closes_at: z.string().nullable(),
    format: z.enum(['single_elimination', 'round_robin', 'groups_knockout', 'repechage', 'double_elimination']),
    format_config: z.record(z.string(), z.unknown()).refine(value => JSON.stringify(value).length <= 10000, 'Configuração do formato inválida.'),
    position: z.number({ error: 'Ordem inválida.' }).int('Ordem inválida.').min(0, 'Ordem inválida.').max(1000, 'Ordem inválida.'),
    circuit_category_id: z.guid('Escolha a categoria do circuito.').optional(),
  })
  .strict()
  .refine(value => value.composition !== 'team' || value.team_size !== null, {
    message: `Informe de ${TEAM_SIZE_MIN} a ${TEAM_SIZE_MAX} atletas por equipe.`,
  })
  .refine(value => value.composition === 'team' || value.team_size === null, {
    message: 'Atletas por equipe só valem para categorias de equipe.',
  })
  .refine(value => value.min_age === null || value.max_age === null || value.min_age <= value.max_age, {
    message: 'A idade mínima deve ser menor que a máxima.',
  })
  .refine(value => value.capacity === null || value.min_entries === null || value.min_entries <= value.capacity, {
    message: 'O mínimo de inscrições não pode passar do número de vagas.',
  })
  .refine(value => !isSecondChanceFormat(value.format)
    || (value.capacity !== null && value.capacity >= MIN_SECOND_CHANCE_ENTRIES && value.capacity <= MAX_SECOND_CHANCE_ENTRIES), {
    message: `Neste formato, informe de ${MIN_SECOND_CHANCE_ENTRIES} a ${MAX_SECOND_CHANCE_ENTRIES} vagas.`,
  })
  .refine(value => value.format !== 'round_robin' || leagueLegs(value.format_config) !== 2
    || (value.capacity !== null && value.capacity <= MAX_RETURN_LEG_ENTRIES), {
    message: `Com turno e returno, informe de 2 a ${MAX_RETURN_LEG_ENTRIES} vagas.`,
  })
  .refine(value => value.format !== 'round_robin' || leagueLegs(value.format_config) !== 1
    || (value.capacity !== null && value.capacity <= MAX_ROUND_ROBIN_ENTRIES), {
    message: `Com turno único, informe de 2 a ${MAX_ROUND_ROBIN_ENTRIES} vagas.`,
  })
  .refine(value => Number(value.fee) <= 100000, { message: 'Valor de inscrição inválido.' })
  .refine(value => validGamesPerSet(value.format_config), { message: 'Os games por set devem estar entre 1 e 9.' })
  .refine(value => value.format !== 'groups_knockout' || validGroupConfig(value.format_config), {
    message: 'Cada grupo precisa de 3 a 16 inscrições e de menos classificados que inscrições.',
  })
  .refine(
    value =>
      !value.registration_opens_at ||
      !value.registration_closes_at ||
      Date.parse(value.registration_closes_at) > Date.parse(value.registration_opens_at),
    { message: 'O encerramento das inscrições não pode ser antes da abertura.' },
  )

export type CategoryPayload = z.infer<typeof categoryPayloadSchema>

function text(value: string): string | null {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function contactPhone(value: string): string | null {
  const trimmed = text(value)
  return trimmed && (normalizePhone(trimmed) ?? trimmed)
}

function integer(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

export function emptyChampionshipDraft(arenaName = ''): ChampionshipDraft {
  return {
    name: '',
    description: '',
    bannerUrl: '',
    organizerDisplayName: arenaName,
    contactPhone: '',
    contactEmail: '',
    targetAudience: '',
    ageRangeLabel: '',
    startsAt: '',
    endsAt: '',
    locationKind: 'arena',
    locationDetails: '',
    participationMode: 'free',
    maxEntriesPerAthlete: '',
    cancellationPolicy: '',
    regulation: '',
  }
}

export function championshipDraftFrom(championship: Championship): ChampionshipDraft {
  return {
    name: championship.name,
    description: championship.description ?? '',
    bannerUrl: championship.banner_url ?? '',
    organizerDisplayName: championship.organizer_display_name ?? '',
    contactPhone: championship.contact_phone ?? '',
    contactEmail: championship.contact_email ?? '',
    targetAudience: championship.target_audience ?? '',
    ageRangeLabel: championship.age_range_label ?? '',
    startsAt: instantToLocalInput(championship.starts_at),
    endsAt: instantToLocalInput(championship.ends_at),
    locationKind: championship.location_kind,
    locationDetails: championship.location_details ?? '',
    participationMode: championship.participation_mode,
    maxEntriesPerAthlete: championship.max_entries_per_athlete?.toString() ?? '',
    cancellationPolicy: championship.cancellation_policy ?? '',
    regulation: championship.regulation ?? '',
  }
}

export function championshipPayload(draft: ChampionshipDraft): ChampionshipPayload {
  return {
    name: draft.name.trim(),
    description: text(draft.description),
    banner_url: text(draft.bannerUrl),
    organizer_display_name: text(draft.organizerDisplayName),
    contact_phone: contactPhone(draft.contactPhone),
    contact_email: text(normalizeEmail(draft.contactEmail)),
    target_audience: text(draft.targetAudience),
    age_range_label: text(draft.ageRangeLabel),
    starts_at: localInputToInstant(draft.startsAt),
    ends_at: localInputToInstant(draft.endsAt),
    location_kind: draft.locationKind,
    location_details: draft.locationKind === 'to_confirm' ? null : text(draft.locationDetails),
    participation_mode: draft.participationMode,
    max_entries_per_athlete: integer(draft.maxEntriesPerAthlete),
    cancellation_policy: text(draft.cancellationPolicy),
    regulation: text(draft.regulation),
  }
}

export function emptyCategoryDraft(participationMode: ParticipationMode, position = 0): CategoryDraft {
  return {
    sportId: '',
    name: '',
    division: 'open',
    levelId: '',
    minAge: '',
    maxAge: '',
    composition: 'double',
    teamSize: String(TEAM_SIZE_DEFAULT),
    capacity: '16',
    minEntries: '',
    fee: participationMode === 'paid' ? '' : '0,00',
    cashHoldHours: '24',
    payAtVenueEnabled: false,
    registrationOpensOn: '',
    registrationClosesOn: '',
    savedRegistrationOpensAt: null,
    savedRegistrationClosesAt: null,
    format: 'groups_knockout',
    legs: 1,
    groupSize: '4',
    qualifiersPerGroup: '2',
    thirdPlace: false,
    scoring: 'one_set',
    gamesPerSet: '6',
    baseConfig: {},
    position: String(position),
    circuitCategoryId: '',
  }
}

function configNumber(config: Record<string, unknown>, key: string, fallback: string): string {
  const value = config[key]
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : fallback
}

export function categoryDraftFrom(category: ChampionshipCategory): CategoryDraft {
  const config = category.format_config ?? {}
  return {
    sportId: category.sport_id,
    name: category.name,
    division: category.division ?? 'open',
    levelId: category.level_id ?? '',
    minAge: category.min_age?.toString() ?? '',
    maxAge: category.max_age?.toString() ?? '',
    composition: category.composition,
    teamSize: String(category.team_size ?? TEAM_SIZE_DEFAULT),
    capacity: category.capacity?.toString() ?? '',
    minEntries: category.min_entries?.toString() ?? '',
    fee: formatDecimalInput(Number(category.fee ?? 0)),
    cashHoldHours: String(category.cash_hold_hours ?? 24),
    payAtVenueEnabled: category.pay_at_venue_enabled ?? true,
    registrationOpensOn: instantToLocalDate(category.registration_opens_at),
    registrationClosesOn: instantToLocalDate(category.registration_closes_at),
    savedRegistrationOpensAt: category.registration_opens_at ?? null,
    savedRegistrationClosesAt: category.registration_closes_at ?? null,
    format: category.format,
    legs: leagueLegs(config),
    groupSize: configNumber(config, 'group_size', '4'),
    qualifiersPerGroup: configNumber(config, 'qualifiers_per_group', '2'),
    thirdPlace: config.third_place === true,
    scoring: scoringPresetFrom(config),
    gamesPerSet: configNumber(config, 'games_per_set', '6'),
    baseConfig: { ...config },
    position: String(category.position ?? 0),
    circuitCategoryId: category.circuit_category_id ?? '',
  }
}

function feeText(value: string): string {
  const parsed = parseBrazilianDecimal(value.trim() === '' ? '0' : value)
  if (parsed === null || parsed < 0) return 'invalid'
  return parsed.toFixed(2)
}

export function categoryFormatConfig(draft: CategoryDraft): Record<string, unknown> {
  const config: Record<string, unknown> = { ...draft.baseConfig, ...scoringConfigFor(draft.scoring), third_place: draft.thirdPlace }
  if (isSecondChanceFormat(draft.format)) delete config.third_place
  delete config.group_size
  delete config.qualifiers_per_group
  delete config.legs
  const games = integer(draft.gamesPerSet)
  if (games === null) delete config.games_per_set
  else config.games_per_set = games
  if (draft.format === 'groups_knockout') {
    config.group_size = integer(draft.groupSize)
    config.qualifiers_per_group = integer(draft.qualifiersPerGroup)
  }
  if (draft.format === 'round_robin') config.legs = draft.legs
  return config
}

function keepsSavedInstant(day: string, saved: string | null): saved is string {
  return Boolean(day && saved) && instantToLocalDate(saved) === day
}

function registrationInstant(day: string, saved: string | null, dayBound: (day: string) => string | null): string | null {
  return keepsSavedInstant(day, saved) ? saved : dayBound(day)
}

function keptClock(day: string, saved: string | null, dayBoundClock: string): string | null {
  if (!keepsSavedInstant(day, saved)) return null
  const clock = instantToLocalInput(saved).slice(11)
  return clock === dayBoundClock ? null : clock
}

export function keptRegistrationClocks(draft: Pick<CategoryDraft, 'registrationOpensOn' | 'registrationClosesOn' | 'savedRegistrationOpensAt' | 'savedRegistrationClosesAt'>): {
  opens: string | null
  closes: string | null
} {
  return {
    opens: keptClock(draft.registrationOpensOn, draft.savedRegistrationOpensAt, '00:00'),
    closes: keptClock(draft.registrationClosesOn, draft.savedRegistrationClosesAt, '23:59'),
  }
}

export function categoryPayload(draft: CategoryDraft): CategoryPayload {
  return {
    sport_id: draft.sportId,
    name: draft.name.trim(),
    division: draft.division,
    level_id: text(draft.levelId),
    min_age: integer(draft.minAge),
    max_age: integer(draft.maxAge),
    composition: draft.composition,
    team_size: draft.composition === 'team' ? integer(draft.teamSize) : null,
    capacity: integer(draft.capacity),
    min_entries: integer(draft.minEntries),
    fee: feeText(draft.fee),
    pay_at_venue_enabled: draft.payAtVenueEnabled,
    cash_hold_hours: integer(draft.cashHoldHours) ?? 24,
    registration_opens_at: registrationInstant(draft.registrationOpensOn, draft.savedRegistrationOpensAt, localDayStart),
    registration_closes_at: registrationInstant(draft.registrationClosesOn, draft.savedRegistrationClosesAt, localDayEnd),
    format: draft.format,
    format_config: categoryFormatConfig(draft),
    position: integer(draft.position) ?? 0,
    ...(draft.circuitCategoryId ? { circuit_category_id: draft.circuitCategoryId } : {}),
  }
}

export type Validation<T> = { ok: true; payload: T } | { ok: false; error: string }

function validate<T>(schema: z.ZodType<T>, value: unknown): Validation<T> {
  const result = schema.safeParse(value)
  if (result.success) return { ok: true, payload: result.data }
  return { ok: false, error: result.error.issues[0]?.message ?? 'Revise os dados informados.' }
}

export function validateChampionshipDraft(draft: ChampionshipDraft): Validation<ChampionshipPayload> {
  const dateIssue = localInputIssue(draft.startsAt, 'de início') ?? localInputIssue(draft.endsAt, 'de término')
  if (dateIssue) return { ok: false, error: dateIssue }
  return validate(championshipPayloadSchema, championshipPayload(draft))
}

function registrationDayIssue(day: string, dayBound: (day: string) => string | null, subject: string): string | null {
  return day && !dayBound(day) ? `Data ${subject} inválida.` : null
}

export function validateCategoryDraft(draft: CategoryDraft): Validation<CategoryPayload> {
  const dayIssue =
    registrationDayIssue(draft.registrationOpensOn, localDayStart, 'de abertura das inscrições') ??
    registrationDayIssue(draft.registrationClosesOn, localDayEnd, 'de encerramento das inscrições')
  if (dayIssue) return { ok: false, error: dayIssue }
  return validate(categoryPayloadSchema, categoryPayload(draft))
}

const teamNameText = z
  .string()
  .trim()
  .superRefine((value, context) => {
    const error = teamNameCharacterError(value)
    if (error) context.addIssue({ code: 'custom', message: error })
  })

export const entryInputSchema = z.object({
  categoryId: z.guid('Escolha a categoria.'),
  athleteIds: z
    .array(z.guid())
    .min(1, 'Escolha os atletas.')
    .max(TEAM_SIZE_MAX)
    .refine(ids => new Set(ids).size === ids.length, 'Cada atleta só pode aparecer uma vez na inscrição.'),
  teamName: teamNameText.nullable(),
  operationId: z.guid(),
  paymentMethodId: z.guid().nullable(),
})

export const renameTeamInputSchema = z.object({
  registrationId: z.guid(),
  expectedRevision: z.number().int().min(1),
  teamName: teamNameText.refine(value => value.length > 0, 'Dê um nome à equipe.'),
})

export const cancelRegistrationInputSchema = z.object({
  registrationId: z.guid(),
  reason: z.string().trim().min(1, 'Informe o motivo do cancelamento.').max(500, 'O motivo deve ter no máximo 500 caracteres.'),
  refund: z.boolean(),
})

export const cancelChampionshipInputSchema = z.object({
  championshipId: z.guid(),
  expectedRevision: z.number().int().min(1),
  reason: z.string().trim().min(1, 'Informe o motivo do cancelamento.').max(500, 'O motivo deve ter no máximo 500 caracteres.'),
  refundPaid: z.boolean(),
})

export const LIFECYCLE_ACTIONS = ['close_registrations', 'reopen_registrations', 'finish', 'reopen', 'revert', 'archive'] as const

export const lifecycleInputSchema = z.object({
  championshipId: z.guid(),
  expectedRevision: z.number().int().min(1),
  action: z.enum(LIFECYCLE_ACTIONS),
})

export const deleteDraftInputSchema = z.object({
  championshipId: z.guid(),
  expectedRevision: z.number().int().min(1),
})

export const duplicateInputSchema = z.object({ championshipId: z.guid() })

export const MAX_SEED = 8

export const registrationSeedInputSchema = z.object({
  registrationId: z.guid(),
  expectedRevision: z.number().int().min(1),
  seed: z.number().int().min(1).max(MAX_SEED).nullable(),
})

const reasonText = z.string().trim().max(500, 'O motivo deve ter no máximo 500 caracteres.')

export const drawInputSchema = z.object({
  categoryId: z.guid(),
  expectedRevision: z.number().int().min(1),
  operationId: z.guid(),
})

export const discardDrawInputSchema = drawInputSchema.extend({
  reason: reasonText.nullable(),
})

const setScoreSchema = z.tuple([z.number().int().min(0).max(99), z.number().int().min(0).max(99)])

export const matchResultInputSchema = z
  .object({
    categoryId: z.guid(),
    matchId: z.guid(),
    expectedRevision: z.number().int().min(1),
    operationId: z.guid(),
    outcome: z.enum(['played', 'walkover', 'double_walkover']),
    winner: z.enum(['a', 'b']).nullable(),
    sets: z.array(setScoreSchema).max(5),
    reason: reasonText.nullable(),
  })
  .refine(value => value.outcome !== 'played' || value.sets.length > 0, { message: 'Informe o placar dos sets.' })
  .refine(value => value.outcome !== 'walkover' || value.winner !== null, { message: 'Escolha quem venceu por W.O.' })

export const reopenResultInputSchema = z.object({
  categoryId: z.guid(),
  matchId: z.guid(),
  expectedRevision: z.number().int().min(1),
  operationId: z.guid(),
  reason: reasonText.min(1, 'Informe o motivo.'),
})

const scheduleMinutes = (min: number, max: number, label: string) =>
  z.number({ error: `${label} deve ser um número inteiro.` }).int(`${label} deve ser um número inteiro.`).min(min, `${label} deve ser entre ${min} e ${max} minutos.`).max(max, `${label} deve ser entre ${min} e ${max} minutos.`)

export const scheduleSettingsInputSchema = z.object({
  championshipId: z.guid(),
  expectedRevision: z.number().int().min(1),
  matchMinutes: scheduleMinutes(5, 600, 'A duração da partida'),
  intervalMinutes: scheduleMinutes(0, 240, 'O intervalo entre partidas'),
  toleranceMinutes: scheduleMinutes(0, 240, 'A tolerância de atraso'),
})

const localDateTime = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, `Informe ${label}.`)

export const courtWindowInputSchema = z.object({
  championshipId: z.guid(),
  courtId: z.guid('Escolha a quadra.'),
  startsAt: localDateTime('o início da janela'),
  endsAt: localDateTime('o fim da janela'),
})

export const releaseCourtWindowInputSchema = z.object({
  championshipId: z.guid(),
  windowId: z.guid(),
})

const scheduleInstant = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/, 'Horário inválido.')

export const scheduleMatchesInputSchema = z
  .object({
    championshipId: z.guid(),
    items: z
      .array(
        z.object({
          match_id: z.guid(),
          court_id: z.guid().nullable(),
          scheduled_at: scheduleInstant.nullable(),
        }),
      )
      .min(1, 'Nenhuma partida para agendar.')
      .max(500, 'Agende no máximo 500 partidas por vez.'),
  })
  .refine(value => new Set(value.items.map(item => item.match_id)).size === value.items.length, {
    message: 'A mesma partida apareceu mais de uma vez.',
  })
  .refine(value => value.items.every(item => item.court_id === null || item.scheduled_at !== null), {
    message: 'Defina o horário antes de escolher a quadra.',
  })
