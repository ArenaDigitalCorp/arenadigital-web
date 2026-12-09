const SALDO_QUITADO = 0.01
const MEIO_CENTAVO = 0.005

const round2 = (valor: number) => Math.round((valor + Number.EPSILON) * 100) / 100

export function mesJaPago(restanteMensalidade: number): boolean {
  return restanteMensalidade <= SALDO_QUITADO
}

export function podeRegistrarPagamento(c: {
  rateio: boolean
  mensalidadeStatus: string
  cobrancaQuitada: boolean
}): boolean {
  if (c.mensalidadeStatus === 'cancelado') return false
  return c.rateio || !c.cobrancaQuitada
}

export function creditoQueDaParaAplicar(c: {
  temCadastro: boolean
  saldo: number
  restanteMensalidade: number
}): number {
  if (!c.temCadastro || mesJaPago(c.restanteMensalidade)) return 0
  return Math.max(0, Math.min(c.saldo, c.restanteMensalidade))
}

export function lancarExcedenteComoCredito(c: {
  excedente: number
  restanteMensalidade: number
  marcado: boolean
}): boolean {
  if (c.excedente <= MEIO_CENTAVO) return false
  return mesJaPago(c.restanteMensalidade) || c.marcado
}

export function recebidoDoParticipante(valorPago: number, creditoGerado: number): number {
  return round2(valorPago + creditoGerado)
}

export function quemRecebeOCredito(
  cobranca: { atleta_id: string | null; nome: string },
  responsavelNome: string | undefined
): string {
  if (cobranca.atleta_id) return cobranca.nome
  return responsavelNome ?? 'o responsável pela reserva'
}

export function somarCreditoGerado(
  lancamentos: { cobranca_id: string | null; valor: number | string }[]
): Map<string, number> {
  const porCobranca = new Map<string, number>()
  for (const l of lancamentos) {
    const valor = Number(l.valor)
    if (!l.cobranca_id || !(valor > 0)) continue
    porCobranca.set(l.cobranca_id, round2((porCobranca.get(l.cobranca_id) ?? 0) + valor))
  }
  return porCobranca
}
