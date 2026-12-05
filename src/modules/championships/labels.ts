import type {
  CategoryRegistrationState,
  ChampionshipFormat,
  ChampionshipStatus,
  Composition,
  Division,
  LocationKind,
  ParticipationMode,
  PaymentStatus,
  PixPaymentStatus,
  RefundReason,
  RefundState,
  RegistrationStatus,
} from './types'

export const STATUS_LABEL: Record<ChampionshipStatus, string> = {
  draft: 'Rascunho',
  published: 'Publicado',
  in_progress: 'Em andamento',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
}

export const STATUS_TONE: Record<ChampionshipStatus, string> = {
  draft: 'bg-slate-100 text-slate-600',
  published: 'bg-teal-50 text-teal-700',
  in_progress: 'bg-sky-50 text-sky-700',
  finished: 'bg-arena-navy-800/5 text-arena-navy-800',
  cancelled: 'bg-red-50 text-red-600',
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

export const DIVISION_LABEL: Record<Division, string> = {
  open: 'Livre',
  male: 'Masculino',
  female: 'Feminino',
  mixed: 'Misto',
}

export const COMPOSITION_LABEL: Record<Composition, string> = {
  single: 'Individual',
  double: 'Dupla',
}

export const FORMAT_LABEL: Record<ChampionshipFormat, string> = {
  groups_knockout: 'Fase de grupos + mata-mata',
  single_elimination: 'Mata-mata',
  round_robin: 'Pontos corridos',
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
  pending_payment: 'Aguardando pagamento',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  expired: 'Prazo vencido',
}

export const REGISTRATION_STATUS_TONE: Record<RegistrationStatus, string> = {
  pending_payment: 'bg-amber-50 text-amber-700',
  confirmed: 'bg-teal-50 text-teal-700',
  cancelled: 'bg-slate-100 text-slate-500',
  expired: 'bg-red-50 text-red-600',
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  not_required: 'Gratuita',
  pending: 'Pendente',
  paid: 'Pago',
  refund_pending: 'Estorno em andamento',
  refunded: 'Estornado',
}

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

export const PIX_STATUS_TONE: Record<PixPaymentStatus, string> = {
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
  late_payment_member_conflict: 'Pago depois do prazo, atleta já inscrito em outra dupla',
}

export function occupancyLabel(occupied: number, capacity: number | null): string {
  return capacity === null ? `${occupied} inscrições` : `${occupied}/${capacity} vagas`
}
