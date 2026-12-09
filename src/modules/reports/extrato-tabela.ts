export interface TabelaDePreco {
  id: string
  courtId: string
  tipo: string
  isDefault: boolean
}

export interface PlanoComTabela {
  courtId: string | null
  priceTableId: string | null
}

export type PapelDaTabela = 'mensalista' | 'professor' | 'padrao'

const PAPEIS: readonly string[] = ['mensalista', 'professor', 'padrao']

export function papelDoPlano(
  plano: PlanoComTabela,
  tabelas: ReadonlyMap<string, TabelaDePreco>
): PapelDaTabela | null {
  if (!plano.priceTableId) return 'mensalista'
  const snapshot = tabelas.get(plano.priceTableId)
  if (!snapshot || snapshot.courtId !== plano.courtId) return null
  return PAPEIS.includes(snapshot.tipo) ? (snapshot.tipo as PapelDaTabela) : null
}

export function tabelasDaSessao(input: {
  plano: PlanoComTabela
  bookingCourtId: string
  bookingPriceTableId: string | null
  tabelas: ReadonlyMap<string, TabelaDePreco>
}): string[] {
  const { plano, bookingCourtId, bookingPriceTableId, tabelas } = input
  const doEspaco = [...tabelas.values()].filter((t) => t.courtId === bookingCourtId)
  const papel = papelDoPlano(plano, tabelas)
  const direta = (plano.courtId === bookingCourtId ? plano.priceTableId : null) ?? bookingPriceTableId
  const escolhida = direta ?? (papel ? doEspaco.find((t) => t.tipo === papel)?.id ?? null : null)

  if (papel === 'professor') return escolhida ? [escolhida] : []
  if (!escolhida && !papel) return []

  const padrao = doEspaco.find((t) => t.isDefault)?.id ?? null
  return [...new Set([escolhida, padrao].filter((id): id is string => Boolean(id)))]
}

export function tabelasDaReservaAvulsa(
  bookingCourtId: string,
  tabelas: ReadonlyMap<string, TabelaDePreco>
): string[] {
  const padrao = [...tabelas.values()].find((t) => t.courtId === bookingCourtId && t.isDefault)
  return padrao ? [padrao.id] : []
}

export interface SessaoDaMensalidade {
  horas: number
  cancelada: boolean
  comCredito: boolean
  valorPelaTabela: number | null
  parteDaMensalidade: number | null
}

interface SessaoComValor {
  horas: number
  cancelada: boolean
  comCredito: boolean
  valor: number | null
}

export interface ConciliacaoDaMensalidade {
  mensalidade: number
  uso: number
  horasUso: number
  diferenca: number
  horasCanceladas: number
  horasCanceladasSemCredito: number
  horasCanceladasComCredito: number
  horasSemPreco: number
  totalPelaTabela: number | null
  explicacao: string | null
  ajusteSugerido: number | null
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function formatarHoras(horas: number): string {
  return `${round2(horas).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h`
}

function canceladas(horas: number): string {
  return `${formatarHoras(horas)} ${round2(horas) <= 1 ? 'cancelada' : 'canceladas'}`
}

function explicarCanceladas(horasSemCredito: number, horasComCredito: number): string {
  const partes: string[] = []
  if (horasSemCredito > 0) partes.push(`${canceladas(horasSemCredito)} sem crédito`)
  if (horasComCredito > 0) partes.push(`${canceladas(horasComCredito)} com crédito lançado`)
  return partes.join(' e ')
}

const somaValor = (lista: SessaoComValor[]) => round2(lista.reduce((total, s) => total + (s.valor ?? 0), 0))
const somaHoras = (lista: SessaoComValor[]) => round2(lista.reduce((total, s) => total + s.horas, 0))
const todasComValor = (lista: SessaoComValor[]) => lista.every((s) => s.valor != null)

export const PROFESSOR_FORA_DA_TABELA = 'mensalidade diferente da tabela de professor'
export const PROFESSOR_SEM_PRECO = 'sem preço na tabela de professor do espaço'
export const MENSALIDADE_FORA_DO_USO = 'ajuste da mensalidade em relação ao uso'

function comValor(
  sessoes: SessaoDaMensalidade[],
  origem: 'valorPelaTabela' | 'parteDaMensalidade'
): SessaoComValor[] {
  return sessoes.map((s) => ({ horas: s.horas, cancelada: s.cancelada, comCredito: s.comCredito, valor: s[origem] }))
}

function separar(sessoes: SessaoComValor[]) {
  return {
    ativas: sessoes.filter((s) => !s.cancelada),
    semCredito: sessoes.filter((s) => s.cancelada && !s.comCredito),
    creditadas: sessoes.filter((s) => s.cancelada && s.comCredito),
  }
}

function canceladasQueSomam(canceladas: SessaoComValor[], valor: number): SessaoComValor[] | null {
  const meta = Math.round(valor * 100)
  if (meta < 0) return null
  const caminho = new Map<number, { anterior: number; indice: number } | null>([[0, null]])
  canceladas.forEach((s, indice) => {
    const centavos = Math.round((s.valor ?? 0) * 100)
    for (const soma of [...caminho.keys()]) {
      const nova = soma + centavos
      if (nova <= meta && !caminho.has(nova)) caminho.set(nova, { anterior: soma, indice })
    }
  })
  if (!caminho.has(meta)) return null
  const escolhidas: SessaoComValor[] = []
  for (let passo = caminho.get(meta); passo; passo = caminho.get(passo.anterior)) {
    escolhidas.push(canceladas[passo.indice])
  }
  return escolhidas
}

export function mensalidadeSegueATabela(
  mensalidade: number,
  sessoes: SessaoDaMensalidade[],
  ajustadaNoMes = false
): boolean {
  const pelaTabela = comValor(sessoes, 'valorPelaTabela')
  if (pelaTabela.length === 0 || !todasComValor(pelaTabela)) return false
  if (Math.abs(somaValor(pelaTabela) - round2(mensalidade)) < 0.01) return true
  if (!ajustadaNoMes) return false
  const { ativas, semCredito, creditadas } = separar(pelaTabela)
  const alemDasCobradas = round2(mensalidade - somaValor([...ativas, ...creditadas]))
  return canceladasQueSomam(semCredito, alemDasCobradas) != null
}

function conciliarPelaTabela(
  mensalidade: number,
  sessoes: SessaoComValor[],
  professor: boolean
): ConciliacaoDaMensalidade {
  const { ativas, semCredito, creditadas } = separar(sessoes)
  const uso = somaValor(ativas)
  const cobradas = [...ativas, ...creditadas]
  const totalPelaTabela = todasComValor(cobradas) ? round2(uso + somaValor(creditadas)) : null
  const base = {
    mensalidade: round2(mensalidade),
    uso,
    horasUso: somaHoras(ativas),
    horasCanceladas: round2(somaHoras(semCredito) + somaHoras(creditadas)),
    horasCanceladasSemCredito: somaHoras(semCredito),
    horasCanceladasComCredito: somaHoras(creditadas),
    horasSemPreco: somaHoras(cobradas.filter((s) => s.valor == null)),
    totalPelaTabela,
  }
  const diferenca = round2(mensalidade - (totalPelaTabela ?? uso))

  if (Math.abs(diferenca) < 0.01) {
    return { ...base, diferenca: 0, explicacao: null, ajusteSugerido: null }
  }

  return {
    ...base,
    diferenca,
    explicacao:
      totalPelaTabela == null
        ? PROFESSOR_SEM_PRECO
        : professor
          ? explicarDiferencaDoProfessor(semCredito, diferenca, base.horasCanceladasSemCredito)
          : explicarDiferencaDoMensalista(semCredito, diferenca),
    ajusteSugerido: totalPelaTabela,
  }
}

function explicarDiferencaDoProfessor(semCredito: SessaoComValor[], diferenca: number, horas: number): string {
  const explicada =
    semCredito.length > 0 && todasComValor(semCredito) && Math.abs(somaValor(semCredito) - diferenca) < 0.01
  return explicada ? explicarCanceladas(horas, 0) : PROFESSOR_FORA_DA_TABELA
}

function explicarDiferencaDoMensalista(semCredito: SessaoComValor[], diferenca: number): string {
  const canceladas = canceladasQueSomam(semCredito, diferenca)
  return canceladas && canceladas.length > 0
    ? explicarCanceladas(somaHoras(canceladas), 0)
    : MENSALIDADE_FORA_DO_USO
}

export function conciliarMensalidade(
  mensalidade: number,
  sessoes: SessaoDaMensalidade[],
  regra: { professor?: boolean; ajustadaNoMes?: boolean } = {}
): ConciliacaoDaMensalidade {
  const professor = Boolean(regra.professor)
  if (professor || mensalidadeSegueATabela(mensalidade, sessoes, regra.ajustadaNoMes)) {
    return conciliarPelaTabela(mensalidade, comValor(sessoes, 'valorPelaTabela'), professor)
  }
  return conciliarPelaParte(mensalidade, comValor(sessoes, 'parteDaMensalidade'))
}

function conciliarPelaParte(mensalidade: number, sessoes: SessaoComValor[]): ConciliacaoDaMensalidade {
  const { ativas, semCredito, creditadas } = separar(sessoes)
  const uso = somaValor(ativas)
  const base = {
    mensalidade: round2(mensalidade),
    uso,
    horasUso: somaHoras(ativas),
    horasCanceladas: round2(somaHoras(semCredito) + somaHoras(creditadas)),
    horasCanceladasSemCredito: somaHoras(semCredito),
    horasCanceladasComCredito: somaHoras(creditadas),
    horasSemPreco: 0,
    totalPelaTabela: null,
  }
  const diferenca = round2(mensalidade - uso)

  if (Math.abs(diferenca) < 0.01) {
    return { ...base, diferenca: 0, explicacao: null, ajusteSugerido: null }
  }

  const todasCanceladas = [...semCredito, ...creditadas]
  const explicadaPelasCanceladas =
    todasCanceladas.length > 0 &&
    todasComValor(todasCanceladas) &&
    Math.abs(somaValor(todasCanceladas) - diferenca) < 0.01

  return {
    ...base,
    diferenca,
    explicacao: explicadaPelasCanceladas
      ? explicarCanceladas(base.horasCanceladasSemCredito, base.horasCanceladasComCredito)
      : MENSALIDADE_FORA_DO_USO,
    ajusteSugerido: explicadaPelasCanceladas ? round2(mensalidade - somaValor(semCredito)) : null,
  }
}

export interface ResumoDoMes {
  valor: number
  status: 'Pago' | 'Pendente' | 'Cancelado'
  pagoEm: string | null
  devido: number
  pago: number
  emAberto: number
}

export function totalDoExtratoPelaTabela(c: {
  rateio: boolean
  mensalidadeEmAberto: boolean
  totalPelaTabela: number | null
}): number | null {
  return !c.rateio && c.mensalidadeEmAberto ? c.totalPelaTabela : null
}

export function resumoPeloTotalDaTabela<R extends ResumoDoMes>(resumo: R, totalPelaTabela: number | null): R {
  if (totalPelaTabela == null) return resumo
  const devido = round2(totalPelaTabela)
  const restante = Math.max(0, round2(devido - resumo.pago))
  if (devido <= 0.01 && resumo.pago <= 0.01) {
    return { ...resumo, valor: devido, status: 'Cancelado', pagoEm: null, devido, emAberto: 0 }
  }
  const quitado = restante <= 0.01 && resumo.pago > 0
  return {
    ...resumo,
    valor: quitado ? resumo.pago : restante,
    status: quitado ? 'Pago' : 'Pendente',
    pagoEm: quitado ? resumo.pagoEm : null,
    devido,
    emAberto: quitado ? 0 : restante,
  }
}

export interface AbatimentoDoCredito {
  saldo: number
  abatido: number
  aPagar: number
  restante: number
  pagoAlemDoTotal: number
}

export function abaterCreditoNoExtrato(
  saldo: number | null | undefined,
  totais: { devido: number; pago: number } | null
): AbatimentoDoCredito | null {
  if (saldo == null) return null
  const liquido = totais ? round2(totais.devido - totais.pago) : 0
  const emAberto = Math.max(liquido, 0)
  const pagoAlemDoTotal = Math.max(-liquido, 0)
  const disponivel = Math.max(round2(saldo), 0)
  const abatido = round2(Math.min(disponivel, emAberto))
  return {
    saldo: round2(saldo),
    abatido,
    aPagar: round2(emAberto - abatido),
    restante: round2(disponivel - abatido + pagoAlemDoTotal),
    pagoAlemDoTotal,
  }
}

export function podeAjustarMensalidadePelaTabela(c: {
  professor: boolean
  cobradaPelaTabela: boolean
  rateio: boolean
  planoAtivo: boolean
  mensalidadeStatus: string
  pago: number
  mensalidade: number
  ajusteSugerido: number | null
}): boolean {
  return (
    (c.professor || c.cobradaPelaTabela) &&
    !c.rateio &&
    c.planoAtivo &&
    c.mensalidadeStatus === 'Pendente' &&
    c.pago < 0.01 &&
    c.ajusteSugerido != null &&
    Math.abs(c.mensalidade - c.ajusteSugerido) >= 0.01
  )
}

export function ehSessaoDePlanoCancelado(input: {
  ehMensal: boolean
  cancelada: boolean
  statusDoPlano: string | null | undefined
}): boolean {
  return input.ehMensal && input.cancelada && input.statusDoPlano === 'cancelado'
}

export function reservasDoRateioDaMensalidade<T extends { status: string | null }>(reservas: T[]): T[] {
  const ativas = reservas.filter((r) => r.status !== 'cancelled')
  return ativas.length > 0 ? ativas : reservas
}

export function valorDaLinhaDoExtrato(input: {
  cobradaPelaTabela: boolean
  cancelada: boolean
  canceladaComCredito: boolean
  parte: number | null
}): { valorReserva: number | null; pelaTabela: boolean } {
  if (input.cobradaPelaTabela) {
    return { valorReserva: null, pelaTabela: !input.cancelada || input.canceladaComCredito }
  }
  return { valorReserva: input.cancelada ? null : input.parte, pelaTabela: false }
}
