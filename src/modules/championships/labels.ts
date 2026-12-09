import type {
  CategoryRegistrationState,
  ChampionshipFormat,
  ChampionshipStatus,
  Composition,
  Division,
  LocationKind,
  OnlineBillingType,
  ParticipationMode,
  PaymentDisplayStatus,
  PaymentStatus,
  PixPaymentStatus,
  RefundReason,
  RefundState,
  RegistrationStatus,
  TicketRefundReason,
} from './types'

export const STATUS_LABEL: Record<ChampionshipStatus, string> = {
  draft: 'Rascunho',
  published: 'Publicado',
  in_progress: 'Em andamento',
  finished: 'Concluído',
  cancelled: 'Cancelado',
}

export const STATUS_TONE: Record<ChampionshipStatus, string> = {
  draft: 'bg-slate-100 text-slate-600',
  published: 'bg-sky-50 text-sky-700',
  in_progress: 'bg-amber-50 text-amber-700',
  finished: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-red-50 text-red-600',
}

export type ChampionshipSituation = ChampionshipStatus | 'open' | 'closed' | 'sold_out' | 'archived'

export const SITUATION_LABEL: Record<ChampionshipSituation, string> = {
  ...STATUS_LABEL,
  open: 'Inscrições abertas',
  closed: 'Inscrições encerradas',
  sold_out: 'Esgotado',
  archived: 'Arquivado',
}

export const SITUATION_TONE: Record<ChampionshipSituation, string> = {
  ...STATUS_TONE,
  open: 'bg-teal-50 text-teal-700',
  closed: 'bg-amber-50 text-amber-700',
  sold_out: 'bg-orange-50 text-orange-700',
  archived: 'bg-slate-200/70 text-slate-500',
}

export function championshipSituation(
  championship: {
    status: ChampionshipStatus
    starts_at: string | null
    registration_state?: CategoryRegistrationState | null
    archived_at?: string | null
  },
  now = Date.now(),
): ChampionshipSituation {
  if (championship.archived_at) return 'archived'
  if (championship.status !== 'published') return championship.status
  if (championship.starts_at && new Date(championship.starts_at).getTime() <= now) return 'in_progress'
  if (championship.registration_state === 'open') return 'open'
  if (championship.registration_state === 'sold_out') return 'sold_out'
  if (championship.registration_state === 'closed') return 'closed'
  return 'published'
}

export const LOCATION_LABEL: Record<LocationKind, string> = {
  arena: 'Na própria arena',
  other: 'Outro endereço',
  to_confirm: 'Local a confirmar',
}

export const PARTICIPATION_LABEL: Record<ParticipationMode, string> = {
  free: 'Inscrição gratuita',
  paid: 'Inscrição paga',
}

export type ParticipationChoice = ParticipationMode | 'paid_and_tickets'

export const PARTICIPATION_CHOICE_LABEL: Record<ParticipationChoice, string> = {
  ...PARTICIPATION_LABEL,
  paid_and_tickets: 'Inscrição e bilheteria',
}

export function participationChoiceOf(mode: ParticipationMode, ticketingEnabled: boolean): ParticipationChoice {
  return ticketingEnabled ? 'paid_and_tickets' : mode
}

export const DIVISION_LABEL: Record<Division, string> = {
  open: 'Livre',
  male: 'Masculino',
  female: 'Feminino',
  mixed: 'Misto',
}

export const COMPOSITION_LABEL: Record<Composition, string> = {
  single: 'Individual',
  double: 'Dupla',
  team: 'Equipe',
}

export const FORMAT_LABEL: Record<ChampionshipFormat, string> = {
  groups_knockout: 'Fase de grupos + mata-mata',
  single_elimination: 'Mata-mata',
  round_robin: 'Todos contra todos',
  repechage: 'Mata-mata com repescagem',
  double_elimination: 'Dupla eliminação',
}

export const RETURN_LEG_FORMAT_LABEL = 'Pontos corridos (turno e returno)'

export function formatLabel(format: ChampionshipFormat, legs?: number | null): string {
  return format === 'round_robin' && legs === 2 ? RETURN_LEG_FORMAT_LABEL : FORMAT_LABEL[format]
}

export const REGISTRATION_STATE_LABEL: Record<CategoryRegistrationState, string> = {
  open: 'Inscrições abertas',
  soon: 'Em breve',
  closed: 'Inscrições encerradas',
  sold_out: 'Esgotada',
  archived: 'Arquivada',
}

export const REGISTRATION_STATE_TONE: Record<CategoryRegistrationState, string> = {
  open: 'bg-teal-50 text-teal-700',
  soon: 'bg-amber-50 text-amber-700',
  closed: 'bg-slate-100 text-slate-600',
  sold_out: 'bg-red-50 text-red-600',
  archived: 'bg-slate-100 text-slate-500',
}

export const REGISTRATION_STATUS_LABEL: Record<RegistrationStatus, string> = {
  pending_payment: 'Pendente',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  expired: 'Prazo vencido',
}

export const REGISTRATION_STATUS_TONE: Record<RegistrationStatus, string> = {
  pending_payment: 'bg-amber-50 text-amber-700',
  confirmed: 'bg-teal-50 text-teal-700',
  cancelled: 'bg-red-50 text-red-600',
  expired: 'bg-slate-100 text-slate-500',
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  not_required: 'Gratuita',
  pending: 'Aguardando pagamento',
  paid: 'Pago',
  refund_pending: 'Reembolso em andamento',
  refunded: 'Reembolsado',
}

export const PAYMENT_STATUS_TONE: Record<PaymentStatus, string> = {
  not_required: 'bg-slate-100 text-slate-500',
  pending: 'bg-amber-50 text-amber-700',
  paid: 'bg-emerald-50 text-emerald-700',
  refund_pending: 'bg-amber-50 text-amber-700',
  refunded: 'bg-slate-200/70 text-slate-600',
}

export const PAYMENT_DISPLAY_LABEL: Record<PaymentDisplayStatus, string> = { ...PAYMENT_STATUS_LABEL, unpaid: 'Não pago' }

export const PAYMENT_DISPLAY_TONE: Record<PaymentDisplayStatus, string> = { ...PAYMENT_STATUS_TONE, unpaid: 'bg-slate-100 text-slate-500' }

export const PIX_STATUS_LABEL: Record<PixPaymentStatus, string> = {
  creating: 'Gerando Pix',
  retryable: 'Gerando Pix',
  pending: 'Pix aguardando pagamento',
  paid: 'Pago via Pix',
  failed: 'Pix não concluído',
  expired: 'Pix expirado',
  refund_pending: 'Estorno Pix em andamento',
  refunded: 'Pix estornado',
}

export const CARD_STATUS_LABEL: Record<PixPaymentStatus, string> = {
  creating: 'Gerando cobrança no cartão',
  retryable: 'Gerando cobrança no cartão',
  pending: 'Cartão aguardando pagamento',
  paid: 'Pago no cartão',
  failed: 'Cartão não concluído',
  expired: 'Cobrança no cartão expirada',
  refund_pending: 'Estorno no cartão em andamento',
  refunded: 'Cartão estornado',
}

export function onlinePaymentStatusLabel(payment: { status: PixPaymentStatus; billing_type?: OnlineBillingType }): string {
  return (payment.billing_type === 'CREDIT_CARD' ? CARD_STATUS_LABEL : PIX_STATUS_LABEL)[payment.status]
}

export const ONLINE_PAYMENT_STATUS_TONE: Record<PixPaymentStatus, string> = {
  creating: 'bg-sky-50 text-sky-700',
  retryable: 'bg-sky-50 text-sky-700',
  pending: 'bg-sky-50 text-sky-700',
  paid: 'bg-teal-50 text-teal-700',
  failed: 'bg-slate-100 text-slate-500',
  expired: 'bg-slate-100 text-slate-500',
  refund_pending: 'bg-amber-50 text-amber-700',
  refunded: 'bg-slate-100 text-slate-500',
}

export const REFUND_STATE_LABEL: Record<RefundState, string> = {
  requested: 'Na fila',
  claimed: 'Processando',
  retryable: 'Falhou, nova tentativa',
  external_unknown: 'Conferir no Asaas',
  completed: 'Concluído',
}

export const REFUND_REASON_LABEL: Record<RefundReason, string> = {
  arena_cancelled_registration: 'Inscrição cancelada pela arena',
  championship_cancelled: 'Campeonato cancelado',
  registration_cancelled: 'Pago depois do cancelamento',
  duplicate_paid_registration: 'Pagamento em duplicidade',
  late_payment_closed: 'Pago depois do fim das inscrições',
  late_payment_capacity_conflict: 'Pago depois do prazo, sem vaga',
  late_payment_member_conflict: 'Pago depois do prazo, atleta já inscrito ou categoria alterada',
}

export const TICKET_REFUND_REASON_LABEL: Record<TicketRefundReason, string> = {
  arena_cancelled_order: 'Pedido cancelado pela arena',
  championship_cancelled: 'Campeonato cancelado',
  order_cancelled: 'Pago depois do cancelamento',
  duplicate_paid_order: 'Pagamento em duplicidade',
  late_payment_closed: 'Pago depois do fim das vendas',
  late_payment_capacity_conflict: 'Pago depois do prazo, ingressos esgotados',
  late_payment_buyer_limit: 'Pago depois do prazo, limite por comprador atingido',
}

export function occupancyLabel(occupied: number, capacity: number | null): string {
  return capacity === null ? `${occupied} inscrições` : `${occupied}/${capacity} vagas`
}
