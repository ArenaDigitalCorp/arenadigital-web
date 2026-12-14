export interface AthleteRpcError {
  code?: string | null
  message?: string | null
  details?: string | null
}

export type AthleteOperation = 'read' | 'list' | 'profile' | 'partner' | 'register' | 'invite' | 'guest' | 'cancel' | 'payment' | 'pay' | 'notices' | 'buy' | 'tickets' | 'order'

export const BACKOFFICE_ACCOUNT_MESSAGE =
  'Este e-mail pertence a uma conta de gestão de arena. Entre pelo painel da arena ou cadastre outro e-mail como atleta.'

export const ATHLETE_SESSION_REQUIRED_MESSAGE = 'Entre com sua conta de atleta para continuar.'

export const PARTNER_NOT_FOUND = 'partner_not_found'

export const SIGN_IN_NOTICE_MESSAGE = {
  link: 'O link expirou ou já foi usado. Se você acabou de confirmar seu e-mail, entre com sua senha.',
  gestor: BACKOFFICE_ACCOUNT_MESSAGE,
  perfil: 'Não foi possível preparar seu perfil de atleta. Tente entrar novamente.',
} as const

const DETAIL_MESSAGE: Record<string, string> = {
  age_restriction: 'Um dos atletas está fora da faixa etária da categoria.',
  already_in_registration: 'Você já faz parte desta inscrição.',
  already_registered: 'Um dos atletas já está inscrito nesta categoria.',
  cancellation_closed: 'O cancelamento online não está mais disponível. Fale com a arena.',
  entry_limit: 'Um dos atletas atingiu o limite de inscrições deste campeonato.',
  invalid_partners: 'Informe o parceiro da inscrição corretamente.',
  invalid_team_name: 'Informe um nome de equipe válido.',
  invite_not_found: 'Convite não encontrado.',
  invite_unavailable: 'Esta inscrição não está mais ativa.',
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

const ENTRY_DETAILS = new Set([
  'final_not_eligible',
  'guest_email_required',
  'invalid_guest_email',
  'invalid_guest_name',
  'invalid_partners',
  'invalid_team_name',
  'partner_unavailable',
  'self_partner',
])

const ENTRY_OPERATIONS = new Set<AthleteOperation>(['partner', 'register', 'invite'])

const GUEST_EDIT_DETAILS = new Set([
  'final_not_eligible',
  'guest_email_required',
  'guest_locked',
  'invalid_guest_email',
  'invalid_guest_name',
  'invalid_partners',
  'self_partner',
])

const GUEST_EDIT_MESSAGE: Record<string, string> = {
  age_restriction: 'A pessoa deste e-mail está fora da faixa etária da categoria.',
  already_registered: 'Este e-mail já está em outra inscrição desta categoria.',
  entry_limit: 'A pessoa deste e-mail atingiu o limite de inscrições deste campeonato.',
  guest_not_found: 'Convidado não encontrado nesta inscrição. Recarregue a página.',
  partner_unavailable: 'Não foi possível incluir a pessoa deste e-mail nesta inscrição.',
  registration_inactive: 'Esta inscrição não está mais ativa.',
  registration_not_found: 'Inscrição não encontrada.',
}

const BUYER_DETAILS = new Set([
  'buyer_limit',
  'championship_not_published',
  'holder_name_required',
  'invalid_buyer',
  'invalid_buyer_email',
  'invalid_ticket_items',
  'operation_conflict',
  'platform_blocked',
  'sold_out',
  'ticket_not_on_sale',
  'ticketing_closed',
])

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
  invite: {
    '42501': ATHLETE_SESSION_REQUIRED_MESSAGE,
    P0002: 'Convite não encontrado.',
  },
  guest: {
    '42501': ATHLETE_SESSION_REQUIRED_MESSAGE,
    P0002: 'Inscrição não encontrada.',
    '22023': 'Confira o nome e o e-mail do convidado.',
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
  buy: {
    '42501': ATHLETE_SESSION_REQUIRED_MESSAGE,
    P0002: 'Ingresso não encontrado. Recarregue a página.',
    '22023': 'Não foi possível validar a compra. Recarregue a página e tente novamente.',
  },
  tickets: { '42501': ATHLETE_SESSION_REQUIRED_MESSAGE },
  order: {
    '42501': ATHLETE_SESSION_REQUIRED_MESSAGE,
    P0002: 'Pedido não encontrado.',
  },
}

const FALLBACK_MESSAGE: Record<AthleteOperation, string> = {
  read: 'Não foi possível carregar os campeonatos. Tente novamente.',
  list: 'Não foi possível carregar suas inscrições. Tente novamente.',
  profile: 'Não foi possível preparar seu perfil de atleta. Tente entrar novamente.',
  partner: 'Não foi possível buscar o parceiro. Tente novamente.',
  register: 'Não foi possível concluir a inscrição. Tente novamente.',
  invite: 'Não foi possível abrir o convite. Tente novamente.',
  guest: 'Não foi possível corrigir o convidado. Tente novamente.',
  cancel: 'Não foi possível cancelar a inscrição. Tente novamente.',
  payment: 'Não foi possível carregar o pagamento da inscrição. Tente novamente.',
  pay: 'Não foi possível gerar a cobrança agora. Tente novamente em instantes.',
  notices: 'Não foi possível carregar seus avisos. Tente novamente.',
  buy: 'Não foi possível concluir a compra. Tente novamente.',
  tickets: 'Não foi possível carregar seus ingressos. Tente novamente.',
  order: 'Não foi possível carregar o pagamento do pedido. Tente novamente.',
}

const PAYMENT_CODE_MESSAGE: Record<string, string> = {
  athlete_required: ATHLETE_SESSION_REQUIRED_MESSAGE,
  registration_not_found: 'Inscrição não encontrada.',
  already_paid: 'Esta inscrição já está paga.',
  hold_expired: 'O prazo de pagamento desta inscrição terminou e a vaga foi liberada.',
  registration_not_payable: 'Esta inscrição não aguarda pagamento.',
  registration_closed: 'As inscrições desta categoria estão fechadas.',
  amount_changed: 'O valor da inscrição mudou. Recarregue a página.',
  arena_payment_account_changed: 'A conta de recebimento da arena mudou. Recarregue a página e tente de novo.',
  pix_unavailable: 'O pagamento online não está disponível para esta inscrição. Pague na arena.',
  card_unavailable: 'O pagamento com cartão não está disponível para esta inscrição. Pague com Pix ou na arena.',
  invalid_payment_method: 'Escolha Pix ou cartão para pagar.',
  arena_payment_account_not_ready: 'A arena ainda não está pronta para receber pagamentos online. Pague na arena.',
  athlete_email_required: 'Seu cadastro precisa ter um e-mail válido para pagar online.',
  athlete_document_required: 'Seu cadastro precisa ter um CPF válido para pagar online. Fale com a arena para atualizar.',
  invalid_payment_request: 'Não foi possível preparar a cobrança desta inscrição. Recarregue a página.',
  billing_customer_pending: 'Estamos preparando seu cadastro de cobrança. Tente de novo em instantes.',
  billing_customer_retryable: 'Estamos preparando seu cadastro de cobrança. Tente de novo em instantes.',
  pix_reconciliation_pending: 'O pagamento está sendo conferido. Aguarde alguns instantes.',
  payment_method_mismatch: 'Já existe uma cobrança em andamento com outra forma de pagamento. Recarregue a página.',
  payment_method_switch_pending: 'A cobrança anterior ainda está sendo criada. Tente trocar a forma de pagamento em instantes.',
  payment_method_switch_failed: 'Não foi possível cancelar a cobrança anterior agora. Tente de novo em instantes.',
  payment_method_switch_blocked: 'A cobrança anterior já está em processamento e não pode ser trocada. Aguarde a confirmação.',
  card_invoice_missing: 'Não foi possível abrir o pagamento com cartão agora. Tente de novo em instantes.',
  platform_wallet_missing: 'Pagamento online indisponível no momento. Pague na arena.',
  commission_checkout_blocked: 'Não foi possível gerar a cobrança desta inscrição. Pague na arena.',
  invalid_fixed_commission: 'Não foi possível gerar a cobrança desta inscrição. Pague na arena.',
}

const ORDER_PAYMENT_CODE_MESSAGE: Record<string, string> = {
  order_not_found: 'Pedido não encontrado.',
  already_paid: 'Este pedido já está pago.',
  hold_expired: 'O prazo de pagamento deste pedido terminou e os ingressos foram liberados.',
  order_not_payable: 'Este pedido não aguarda pagamento.',
  ticketing_closed: 'A venda de ingressos deste campeonato está fechada.',
  amount_changed: 'O valor do pedido mudou. Recarregue a página.',
  pix_unavailable: 'O pagamento online não está disponível para este pedido.',
  card_unavailable: 'O pagamento com cartão não está disponível para este pedido. Pague com Pix.',
  arena_payment_account_not_ready: 'A arena ainda não está pronta para receber pagamentos online.',
  invalid_payment_request: 'Não foi possível preparar o pagamento deste pedido. Recarregue a página.',
  platform_wallet_missing: 'Pagamento online indisponível no momento. Tente mais tarde.',
  commission_checkout_blocked: 'Não foi possível gerar a cobrança deste pedido.',
  invalid_fixed_commission: 'Não foi possível gerar a cobrança deste pedido.',
}

const PAYMENT_RETRY_CODES = new Set(['billing_customer_pending', 'billing_customer_retryable', 'pix_reconciliation_pending', 'payment_method_switch_pending'])

export function paymentErrorMessage(code: string | null | undefined): string {
  return (code && Object.hasOwn(PAYMENT_CODE_MESSAGE, code) ? PAYMENT_CODE_MESSAGE[code] : undefined) ?? FALLBACK_MESSAGE.pay
}

export function orderPaymentErrorMessage(code: string | null | undefined): string {
  if (code && Object.hasOwn(ORDER_PAYMENT_CODE_MESSAGE, code)) return ORDER_PAYMENT_CODE_MESSAGE[code]
  return paymentErrorMessage(code)
}

export function isPaymentRetryCode(code: string | null | undefined): boolean {
  return Boolean(code && PAYMENT_RETRY_CODES.has(code))
}

export function athleteEventsErrorMessage(operation: AthleteOperation, error: AthleteRpcError | null | undefined): string {
  const detail = error?.details?.trim()
  const message = error?.message?.trim()
  if (operation === 'buy' && detail && message && BUYER_DETAILS.has(detail)) return message
  if (operation === 'guest' && detail) {
    if (message && GUEST_EDIT_DETAILS.has(detail)) return message
    if (Object.hasOwn(GUEST_EDIT_MESSAGE, detail)) return GUEST_EDIT_MESSAGE[detail]
  }
  if (ENTRY_OPERATIONS.has(operation) && detail && message && ENTRY_DETAILS.has(detail)) return message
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
  readonly detail: string | null

  constructor(operation: AthleteOperation, error: AthleteRpcError | null | undefined) {
    super(athleteEventsErrorMessage(operation, error))
    this.name = 'AthleteEventsError'
    this.code = error?.code ?? null
    this.detail = error?.details?.trim() || null
  }
}
