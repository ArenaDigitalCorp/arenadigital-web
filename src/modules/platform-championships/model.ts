import { z } from "zod"

export const PLATFORM_CHAMPIONSHIPS_PAGE_SIZE = 25

export const platformStatusSchema = z.enum(["draft", "published", "in_progress", "finished", "cancelled"])

export const platformFiltersSchema = z.object({
  search: z.string().trim().max(120).optional(),
  arenaId: z.string().uuid().optional(),
  status: platformStatusSchema.optional(),
  onlyBlocked: z.boolean(),
  page: z.number().int().min(1).max(10000),
})

export const platformBlockSchema = z.discriminatedUnion("action", [
  z.object({
    championshipId: z.string().uuid(),
    action: z.literal("block"),
    reason: z.string().trim().min(5).max(500),
  }),
  z.object({
    championshipId: z.string().uuid(),
    action: z.literal("unblock"),
  }),
])

export const platformNoteSchema = z.object({
  championshipId: z.string().uuid(),
  body: z.string().trim().min(3).max(1000),
})

export const ticketFeeModeSchema = z.enum(["percent", "fixed"])

export const TICKET_FEE_MAX = { percent: 100, fixed: 1000 } as const

export const ticketFeeInputSchema = z
  .object({ feeMode: ticketFeeModeSchema, feeValue: z.number().finite().min(0) })
  .refine((fee) => fee.feeValue <= TICKET_FEE_MAX[fee.feeMode] && Math.abs(Math.round(fee.feeValue * 100) - fee.feeValue * 100) < 1e-6)

export const platformTicketFeeSchema = z.object({
  fee_mode: ticketFeeModeSchema,
  fee_value: z.coerce.number(),
  updated_at: z.string().nullable().optional(),
  updated_by_name: z.string().nullable().optional(),
})

const listItemSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  arena_id: z.string(),
  arena_name: z.string(),
  status: platformStatusSchema,
  sports: z.array(z.string()),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable(),
  published_at: z.string().nullable(),
  registration_opens_at: z.string().nullable(),
  registration_closes_at: z.string().nullable(),
  registration_open: z.boolean(),
  registrations: z.number(),
  capacity: z.number().nullable(),
  ticketing_enabled: z.boolean().default(false),
  tickets_sold: z.number().default(0),
  tickets_available: z.number().nullable().optional(),
  blocked_at: z.string().nullable(),
  blocked_reason: z.string().nullable(),
})

export const platformListSchema = z.object({
  items: z.array(listItemSchema),
  total: z.number(),
  summary: z.object({
    total: z.number(),
    published: z.number(),
    registration_open: z.number(),
    blocked: z.number(),
    arenas: z.number(),
    tickets_sold: z.number().default(0),
    platform_fee_retained: z.coerce.number().default(0),
    ticket_revenue: z.coerce.number().optional(),
    ticket_fee: platformTicketFeeSchema.pick({ fee_mode: true, fee_value: true }).nullable().optional(),
  }),
  arenas: z.array(z.object({ id: z.string(), name: z.string() })),
})

const noteSchema = z.object({
  id: z.string(),
  kind: z.string(),
  body: z.string(),
  created_at: z.string(),
  author_name: z.string().nullable(),
})

const blockStateSchema = z.object({
  blocked_at: z.string(),
  reason: z.string().nullable(),
  blocked_by_name: z.string().nullable(),
})

export const platformDetailSchema = z.object({
  championship: z.object({
    id: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    status: platformStatusSchema,
    revision: z.number(),
    banner_url: z.string().nullable(),
    organizer_display_name: z.string().nullable(),
    contact_phone: z.string().nullable(),
    contact_email: z.string().nullable(),
    starts_at: z.string().nullable(),
    ends_at: z.string().nullable(),
    location_kind: z.string().nullable(),
    location_details: z.string().nullable(),
    participation_mode: z.string().nullable(),
    published_at: z.string().nullable(),
    cancelled_at: z.string().nullable(),
    cancel_reason: z.string().nullable(),
    created_at: z.string(),
    updated_at: z.string(),
    created_by_name: z.string().nullable(),
    registration_opens_at: z.string().nullable(),
    registration_closes_at: z.string().nullable(),
  }),
  arena: z.object({ id: z.string(), name: z.string() }),
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      sport_name: z.string().nullable(),
      composition: z.string(),
      team_size: z.number().nullable().default(null),
      division: z.string(),
      capacity: z.number().nullable(),
      occupied: z.number(),
      fee: z.coerce.number(),
      state: z.string(),
    }),
  ),
  kpis: z.object({
    registrations_active: z.number(),
    registrations_cancelled: z.number(),
    collected_amount: z.coerce.number(),
    ticketing_enabled: z.boolean().default(false),
    tickets_sold: z.number().default(0),
    tickets_reserved: z.number().default(0),
    orders_paid: z.number().default(0),
    ticket_revenue: z.coerce.number().default(0),
    platform_fee_retained: z.coerce.number().default(0),
    checked_in: z.number().default(0),
    buyers: z.number().optional(),
    tickets_available: z.number().nullable().optional(),
    tickets_cancelled: z.number().optional(),
  }),
  block: blockStateSchema.nullable(),
  notes: z.array(noteSchema),
})

export type PlatformStatus = z.infer<typeof platformStatusSchema>
export type PlatformFilters = z.input<typeof platformFiltersSchema>
export type PlatformChampionshipList = z.infer<typeof platformListSchema>
export type PlatformChampionshipDetail = z.infer<typeof platformDetailSchema>
export type PlatformBlockState = z.infer<typeof blockStateSchema>
export type PlatformNote = z.infer<typeof noteSchema>
export type PlatformActionResult = { ok: boolean; message: string }
export type TicketFeeMode = z.infer<typeof ticketFeeModeSchema>
export type PlatformTicketFee = z.infer<typeof platformTicketFeeSchema>
export type PlatformTicketFeeResult = PlatformActionResult & { fee?: PlatformTicketFee }

const feeInputFormatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, useGrouping: false })

export function feeInputText(value: number) {
  return feeInputFormatter.format(value)
}

export function parseFeeInput(text: string): number | null {
  const normalized = text.trim().replace(",", ".")
  if (!/^\d{1,4}(?:\.\d{1,2})?$/.test(normalized)) return null
  return Number(normalized)
}

export function feeInputIssue(mode: TicketFeeMode, value: number | null): string | null {
  if (value === null || value > TICKET_FEE_MAX[mode]) {
    return mode === "percent" ? "Informe um percentual entre 0 e 100." : "Informe um valor entre R$ 0,00 e R$ 1.000,00."
  }
  return null
}

export const NOTE_KIND_LABEL: Record<string, string> = {
  block: "Bloqueio",
  unblock: "Desbloqueio",
  note: "Ocorrência",
}

const ERROR_BY_DETAIL: Record<string, string> = {
  already_blocked: "A publicação já estava bloqueada. Atualize a página para ver a situação atual.",
  not_blocked: "O bloqueio já tinha sido removido. Atualize a página para ver a situação atual.",
  invalid_reason: "Informe o motivo do bloqueio com 5 a 500 caracteres.",
  invalid_note: "A ocorrência deve ter de 3 a 1000 caracteres.",
  invalid_fee_mode: "Escolha entre percentual e valor fixo.",
  invalid_fee_value: "Informe uma taxa entre 0% e 100% ou um valor fixo de até R$ 1.000,00 por ingresso.",
}

export function platformErrorMessage(error: { code?: string | null; details?: string | null }) {
  const detail = error.details?.trim() ?? ""
  if (ERROR_BY_DETAIL[detail]) return ERROR_BY_DETAIL[detail]
  if (error.code === "P0002") return "Campeonato não encontrado. Ele pode ter sido removido pela arena."
  if (error.code === "42501") return "Seu perfil não tem acesso administrativo à plataforma."
  return "Não foi possível concluir a operação. Tente novamente."
}

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
})

export function formatPlatformDateTime(value: string | null | undefined) {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : dateTime.format(date)
}
