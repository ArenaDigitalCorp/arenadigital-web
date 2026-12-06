export interface AthleteRpcError {
  code?: string | null
  message?: string | null
  details?: string | null
}

export type AthleteOperation = 'read' | 'list' | 'profile' | 'partner' | 'register' | 'cancel' | 'payment' | 'pay' | 'notices'

export const BACKOFFICE_ACCOUNT_MESSAGE =
  'Este e-mail pertence a uma conta de gestão de arena. Entre pelo painel da arena ou cadastre outro e-mail como atleta.'

export const ATHLETE_SESSION_REQUIRED_MESSAGE = 'Entre com sua conta de atleta para continuar.'

export const SIGN_IN_NOTICE_MESSAGE = {
  link: 'O link expirou ou já foi usado. Se você acabou de confirmar seu e-mail, entre com sua senha.',
  gestor: BACKOFFICE_ACCOUNT_MESSAGE,
  perfil: 'Não foi possível preparar seu perfil de atleta. Tente entrar novamente.',
} as const

const DETAIL_MESSAGE: Record<string, string> = {
  age_restriction: 'Um dos atletas está fora da faixa etária da categoria.',
  already_registered: 'Um dos atletas já está inscrito nesta categoria.',
  cancellation_closed: 'O cancelamento online não está mais disponível. Fale com a arena.',
  entry_limit: 'Um dos atletas atingiu o limite de inscrições deste campeonato.',
  invalid_partners: 'Informe o parceiro da inscrição corretamente.',
  not_active: 'Esta inscrição não está ativa.',
  operation_reused: 'Esta tentativa já foi usada. Recarregue a página e tente novamente.',
  paid_registration: 'Inscrição paga: solicite o cancelamento à arena.',
  partner_unavailable: 'Não foi possível concluir a inscrição com este parceiro.',
  registration_closed: 'As inscrições desta categoria estão fechadas.',
  registration_not_open: 'As inscrições desta categoria ainda não abriram.',
  self_partner: 'Informe o e-mail do seu parceiro, não o seu.',
  sold_out: 'As vagas desta categoria se esgotaram.',
  stale_revision: 'A categoria mudou. Recarregue a página e tente novamente.',
}

const CODE_MESSAGE: Record<AthleteOperation, Partial<Record<string, string>>> = {
  read: { P0002: 'Campeonato não encontrado.' },
  list: { '42501': ATHLETE_SESSION_REQUIRED_MESSAGE },
  profile: {
    '42501': BACKOFFICE_ACCOUNT_MESSAGE,
    P0002: 'Não foi possível preparar seu perfil de atleta. Tente entrar novamente.',
  },
  partner: {
    '42501': ATHLETE_SESSION_REQUIRED_MESSAGE,
    P0002: 'Não encontramos um atleta cadastrado com este e-mail.',
    '22023': 'Informe um e-mail válido.',
  },
  register: {
    '42501': ATHLETE_SESSION_REQUIRED_MESSAGE,
    P0002: 'Categoria não encontrada.',
    '22023': 'Não foi possível validar a inscrição. Recarregue a página e tente novamente.',
  },
  cancel: {
    '42501': ATHLETE_SESSION_REQUIRED_MESSAGE,
    P0002: 'Inscrição não encontrada.',
    '22023': 'O motivo deve ter até 500 caracteres.',
  },
  payment: {
    '42501': ATHLETE_SESSION_REQUIRED_MESSAGE,
    P0002: 'Inscrição não encontrada.',
  },
  pay: {
    '42501': ATHLETE_SESSION_REQUIRED_MESSAGE,
    P0002: 'Inscrição não encontrada.',
  },
  notices: { '42501': ATHLETE_SESSION_REQUIRED_MESSAGE },
}

const FALLBACK_MESSAGE: Record<AthleteOperation, string> = {
  read: 'Não foi possível carregar os campeonatos. Tente novamente.',
  list: 'Não foi possível carregar suas inscrições. Tente novamente.',
  profile: 'Não foi possível preparar seu perfil de atleta. Tente entrar novamente.',
  partner: 'Não foi possível buscar o parceiro. Tente novamente.',
  register: 'Não foi possível concluir a inscrição. Tente novamente.',
  cancel: 'Não foi possível cancelar a inscrição. Tente novamente.',
  payment: 'Não foi possível carregar o pagamento da inscrição. Tente novamente.',
  pay: 'Não foi possível gerar o Pix agora. Tente novamente em instantes.',
  notices: 'Não foi possível carregar seus avisos. Tente novamente.',
}

const PIX_CODE_MESSAGE: Record<string, string> = {
  athlete_required: ATHLETE_SESSION_REQUIRED_MESSAGE,
  registration_not_found: 'Inscrição não encontrada.',
  already_paid: 'Esta inscrição já está paga.',
  hold_expired: 'O prazo de pagamento desta inscrição terminou e a vaga foi liberada.',
  registration_not_payable: 'Esta inscrição não aguarda pagamento.',
  registration_closed: 'As inscrições desta categoria estão fechadas.',
  amount_changed: 'O valor da inscrição mudou. Recarregue a página.',
  arena_payment_account_changed: 'A conta de recebimento da arena mudou. Recarregue a página e tente de novo.',
  pix_unavailable: 'O pagamento por Pix não está disponível para esta inscrição. Pague na arena.',
  arena_payment_account_not_ready: 'A arena ainda não está pronta para receber Pix. Pague na arena.',
  athlete_email_required: 'Seu cadastro precisa ter um e-mail válido para pagar com Pix.',
  athlete_document_required: 'Seu cadastro precisa ter um CPF válido para pagar com Pix. Fale com a arena para atualizar.',
  invalid_payment_request: 'Não foi possível preparar o Pix desta inscrição. Recarregue a página.',
  billing_customer_pending: 'Estamos preparando seu cadastro de cobrança. Tente de novo em instantes.',
  billing_customer_retryable: 'Estamos preparando seu cadastro de cobrança. Tente de novo em instantes.',
  pix_reconciliation_pending: 'O Pix está sendo conferido. Aguarde alguns instantes.',
  platform_wallet_missing: 'Pagamento por Pix indisponível no momento. Pague na arena.',
  commission_checkout_blocked: 'Não foi possível gerar o Pix desta inscrição. Pague na arena.',
  invalid_fixed_commission: 'Não foi possível gerar o Pix desta inscrição. Pague na arena.',
}

const PIX_RETRY_CODES = new Set(['billing_customer_pending', 'billing_customer_retryable', 'pix_reconciliation_pending'])

export function pixErrorMessage(code: string | null | undefined): string {
  return (code && Object.hasOwn(PIX_CODE_MESSAGE, code) ? PIX_CODE_MESSAGE[code] : undefined) ?? FALLBACK_MESSAGE.pay
}

export function isPixRetryCode(code: string | null | undefined): boolean {
  return Boolean(code && PIX_RETRY_CODES.has(code))
}

export function athleteEventsErrorMessage(operation: AthleteOperation, error: AthleteRpcError | null | undefined): string {
  const detail = error?.details?.trim()
  if (detail && Object.hasOwn(DETAIL_MESSAGE, detail)) return DETAIL_MESSAGE[detail]
  const code = error?.code?.trim()
  const messages = CODE_MESSAGE[operation]
  return (code && Object.hasOwn(messages, code) ? messages[code] : undefined) ?? FALLBACK_MESSAGE[operation]
}

export function isNotFound(error: AthleteRpcError | null | undefined) {
  return error?.code === 'P0002'
}

export class AthleteEventsError extends Error {
  readonly code: string | null

  constructor(operation: AthleteOperation, error: AthleteRpcError | null | undefined) {
    super(athleteEventsErrorMessage(operation, error))
    this.name = 'AthleteEventsError'
    this.code = error?.code ?? null
  }
}
