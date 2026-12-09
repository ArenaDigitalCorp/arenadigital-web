import assert from 'node:assert/strict'
import test from 'node:test'

import {
  PROFESSOR_FORA_DA_TABELA,
  PROFESSOR_SEM_PRECO,
  abaterCreditoNoExtrato,
  conciliarMensalidade,
  ehSessaoDePlanoCancelado,
  papelDoPlano,
  podeAjustarMensalidadePelaTabela,
  reservasDoRateioDaMensalidade,
  resumoPeloTotalDaTabela,
  totalDoExtratoPelaTabela,
  tabelasDaReservaAvulsa,
  tabelasDaSessao,
  valorDaLinhaDoExtrato,
} from '../src/modules/reports/extrato-tabela.ts'
import { matchPriceDay, priceAtInstant } from '../src/modules/courts/lib/court-price-resolver.ts'
import { buildExtratoResumoLinhas } from '../src/modules/reports/payment-status-pdf-data.ts'
import { ratearMensalidadeNasReservas } from '../src/modules/reports/mensalidade-rows.ts'

const tabelas = new Map(
  [
    { id: 'prof-q1', courtId: 'q1', tipo: 'professor', isDefault: false },
    { id: 'mens-q1', courtId: 'q1', tipo: 'mensalista', isDefault: false },
    { id: 'pad-q1', courtId: 'q1', tipo: 'padrao', isDefault: true },
    { id: 'prof-q2', courtId: 'q2', tipo: 'professor', isDefault: false },
    { id: 'mens-q2', courtId: 'q2', tipo: 'mensalista', isDefault: false },
    { id: 'pad-q2', courtId: 'q2', tipo: 'padrao', isDefault: true },
    { id: 'promo-q2', courtId: 'q2', tipo: 'promo', isDefault: false },
    { id: 'pad-q3', courtId: 'q3', tipo: 'padrao', isDefault: true },
  ].map((t) => [t.id, t])
)

const planoProfessorQ2 = { courtId: 'q2', priceTableId: 'prof-q2' }

test('professor com tabela da quadra 2 jogando na quadra 1 usa a tabela professor da quadra 1', () => {
  assert.deepEqual(
    tabelasDaSessao({ plano: planoProfessorQ2, bookingCourtId: 'q1', bookingPriceTableId: null, tabelas }),
    ['prof-q1']
  )
})

test('professor na própria quadra usa a tabela do plano, sem cair na padrão', () => {
  assert.deepEqual(
    tabelasDaSessao({ plano: planoProfessorQ2, bookingCourtId: 'q2', bookingPriceTableId: null, tabelas }),
    ['prof-q2']
  )
})

test('professor em espaço sem tabela professor fica sem preço em vez de usar mensalista ou padrão', () => {
  assert.deepEqual(
    tabelasDaSessao({ plano: planoProfessorQ2, bookingCourtId: 'q3', bookingPriceTableId: null, tabelas }),
    []
  )
})

test('tabela gravada na reserva vale quando o plano é de outra quadra', () => {
  assert.deepEqual(
    tabelasDaSessao({ plano: planoProfessorQ2, bookingCourtId: 'q1', bookingPriceTableId: 'prof-q1', tabelas }),
    ['prof-q1']
  )
})

test('mensalista sem tabela no plano usa a mensalista do espaço e a padrão como rede', () => {
  assert.deepEqual(
    tabelasDaSessao({
      plano: { courtId: 'q1', priceTableId: null },
      bookingCourtId: 'q1',
      bookingPriceTableId: null,
      tabelas,
    }),
    ['mens-q1', 'pad-q1']
  )
})

test('tabela personalizada só vale na própria quadra', () => {
  const plano = { courtId: 'q2', priceTableId: 'promo-q2' }
  assert.deepEqual(tabelasDaSessao({ plano, bookingCourtId: 'q2', bookingPriceTableId: null, tabelas }), [
    'promo-q2',
    'pad-q2',
  ])
  assert.deepEqual(tabelasDaSessao({ plano, bookingCourtId: 'q1', bookingPriceTableId: null, tabelas }), [])
})

test('papel do plano vem do tipo da tabela gravada nele', () => {
  assert.equal(papelDoPlano(planoProfessorQ2, tabelas), 'professor')
  assert.equal(papelDoPlano({ courtId: 'q1', priceTableId: null }, tabelas), 'mensalista')
  assert.equal(papelDoPlano({ courtId: 'q1', priceTableId: 'prof-q2' }, tabelas), null)
  assert.equal(papelDoPlano({ courtId: 'q2', priceTableId: 'promo-q2' }, tabelas), null)
})

test('reserva avulsa usa a tabela padrão do espaço', () => {
  assert.deepEqual(tabelasDaReservaAvulsa('q1', tabelas), ['pad-q1'])
  assert.deepEqual(tabelasDaReservaAvulsa('sem-tabela', tabelas), [])
})

test('a hora do professor sai da tabela professor do espaço da reserva, não da mensalista', () => {
  const inicio = new Date(2026, 10, 4, 9)
  const fim = new Date(2026, 10, 4, 10)
  const noite = new Date(2026, 10, 4, 18)
  const dia = (precoManha, precoNoite) => [
    {
      diaSemana: inicio.getDay(),
      enabled: true,
      startTime: '06:00',
      endTime: '23:00',
      slotShiftTime: null,
      basePrice: precoManha,
      bands: [
        { start: '06:00', end: '18:00', price: precoManha },
        { start: '18:00', end: '23:00', price: precoNoite },
      ],
    },
  ]
  const grades = new Map([
    ['prof-q1', dia(65, 75)],
    ['mens-q1', dia(120, 120)],
    ['pad-q1', dia(150, 180)],
  ])
  const ids = tabelasDaSessao({ plano: planoProfessorQ2, bookingCourtId: 'q1', bookingPriceTableId: null, tabelas })
  const precoEm = (de, ate) => {
    for (const id of ids) {
      const match = matchPriceDay(grades.get(id), de, ate)
      if (match) return priceAtInstant(match, de)
    }
    return null
  }
  assert.equal(precoEm(inicio, fim), 65)
  assert.equal(precoEm(noite, new Date(2026, 10, 4, 19)), 75)
})

const sessao = ({ horas = 1, cancelada = false, comCredito = false, valor, parte = valor }) => ({
  horas,
  cancelada,
  comCredito,
  valorPelaTabela: valor,
  parteDaMensalidade: parte,
})

const sessoes = (ativas, canceladas, valor, comCredito = 0) => [
  ...Array.from({ length: ativas }, () => sessao({ valor })),
  ...Array.from({ length: canceladas }, (_, i) => sessao({ cancelada: true, valor, comCredito: i < comCredito })),
]

test('Fernanda: 52h lançadas, 36h usadas; pela tabela o mês do professor vale 2.340', () => {
  const c = conciliarMensalidade(3380, sessoes(36, 16, 65), { professor: true })
  assert.equal(c.uso, 2340)
  assert.equal(c.totalPelaTabela, 2340)
  assert.equal(c.horasUso, 36)
  assert.equal(c.diferenca, 1040)
  assert.equal(c.horasCanceladasSemCredito, 16)
  assert.equal(c.explicacao, '16h canceladas sem crédito')
  assert.equal(c.ajusteSugerido, 2340)
})

test('Alencastro: 57h lançadas, 50h usadas; pela tabela 3.250', () => {
  const c = conciliarMensalidade(3705, sessoes(50, 7, 65), { professor: true })
  assert.equal(c.totalPelaTabela, 3250)
  assert.equal(c.diferenca, 455)
  assert.equal(c.explicacao, '7h canceladas sem crédito')
  assert.equal(c.ajusteSugerido, 3250)
})

test('uma hora cancelada fica no singular', () => {
  assert.equal(conciliarMensalidade(260, sessoes(3, 1, 65), { professor: true }).explicacao, '1h cancelada sem crédito')
})

test('professor: cancelada com crédito lançado continua no total, porque o crédito já a compensa', () => {
  const c = conciliarMensalidade(325, sessoes(2, 3, 65, 1), { professor: true })
  assert.equal(c.totalPelaTabela, 195)
  assert.equal(c.horasCanceladasComCredito, 1)
  assert.equal(c.horasCanceladasSemCredito, 2)
  assert.equal(c.diferenca, 130)
  assert.equal(c.explicacao, '2h canceladas sem crédito')
  assert.equal(c.ajusteSugerido, 195)
})

test('professor depois de um ajuste: nova cancelada volta a pedir o valor da tabela', () => {
  const c = conciliarMensalidade(2340, sessoes(35, 17, 65), { professor: true })
  assert.equal(c.totalPelaTabela, 2275)
  assert.equal(c.diferenca, 65)
  assert.equal(c.explicacao, PROFESSOR_FORA_DA_TABELA)
  assert.equal(c.ajusteSugerido, 2275)
})

test('professor com mensalidade abaixo da tabela: o total segue a tabela', () => {
  const c = conciliarMensalidade(243.23, [...sessoes(20, 0, 65), ...sessoes(5, 0, 69)], { professor: true })
  assert.equal(c.totalPelaTabela, 1645)
  assert.equal(c.diferenca, -1401.77)
  assert.equal(c.explicacao, PROFESSOR_FORA_DA_TABELA)
  assert.equal(c.ajusteSugerido, 1645)
})

test('professor com hora sem preço na tabela não tem total pela tabela nem ajuste', () => {
  const c = conciliarMensalidade(260, [...sessoes(3, 0, 65), sessao({ valor: null })], { professor: true })
  assert.equal(c.totalPelaTabela, null)
  assert.equal(c.horasSemPreco, 1)
  assert.equal(c.explicacao, PROFESSOR_SEM_PRECO)
  assert.equal(c.ajusteSugerido, null)
})

test('professor com mensalidade igual à tabela não gera explicação', () => {
  const c = conciliarMensalidade(260, sessoes(4, 0, 65), { professor: true })
  assert.equal(c.totalPelaTabela, 260)
  assert.equal(c.diferenca, 0)
  assert.equal(c.explicacao, null)
  assert.equal(c.ajusteSugerido, null)
})

test('mensalista com cancelamento: mensalidade de 10h a 140 pela tabela, 6h canceladas sem crédito; o mês vale 4 × 140 = 560', () => {
  const c = conciliarMensalidade(1400, sessoes(4, 6, 140))
  assert.equal(c.totalPelaTabela, 560)
  assert.equal(c.uso, 560)
  assert.equal(c.horasUso, 4)
  assert.equal(c.diferenca, 840)
  assert.equal(c.explicacao, '6h canceladas sem crédito')
  assert.equal(c.ajusteSugerido, 560)
})

test('mensalista com crédito: 8h a 120, 2h canceladas; o mês vale 720 e o crédito de 240 deixa 480 a pagar', () => {
  const c = conciliarMensalidade(960, sessoes(6, 2, 120))
  assert.equal(c.totalPelaTabela, 720)
  const a = abaterCreditoNoExtrato(240, { devido: c.totalPelaTabela, pago: 0 })
  assert.equal(a.aPagar, 480)
  assert.equal(a.restante, 0)
})

test('mensalista pela tabela: cancelada com crédito lançado continua no total, como no professor', () => {
  const c = conciliarMensalidade(325, sessoes(2, 3, 65, 1))
  assert.equal(c.totalPelaTabela, 195)
  assert.equal(c.diferenca, 130)
  assert.equal(c.explicacao, '2h canceladas sem crédito')
  assert.equal(c.ajusteSugerido, 195)
})

test('mensalista pela tabela sem cancelada não tem diferença nem ajuste', () => {
  const c = conciliarMensalidade(560, sessoes(4, 0, 140))
  assert.equal(c.totalPelaTabela, 560)
  assert.equal(c.diferenca, 0)
  assert.equal(c.explicacao, null)
  assert.equal(c.ajusteSugerido, null)
})

test('mensalista com valor combinado fora da tabela segue a mensalidade, rateada nas horas usadas', () => {
  const c = conciliarMensalidade(1000, [
    ...Array.from({ length: 4 }, () => sessao({ valor: 140, parte: 250 })),
    ...Array.from({ length: 6 }, () => sessao({ cancelada: true, valor: 140, parte: null })),
  ])
  assert.equal(c.totalPelaTabela, null)
  assert.equal(c.uso, 1000)
  assert.equal(c.diferenca, 0)
  assert.equal(c.ajusteSugerido, null)
})

test('mensalista já ajustado para as horas usadas não desconta as canceladas de novo', () => {
  const c = conciliarMensalidade(560, [
    ...Array.from({ length: 4 }, () => sessao({ valor: 140, parte: 140 })),
    ...Array.from({ length: 6 }, () => sessao({ cancelada: true, valor: 140, parte: null })),
  ])
  assert.equal(c.totalPelaTabela, null)
  assert.equal(c.uso, 560)
  assert.equal(c.diferenca, 0)
})

const quartaDoMensalista = (status, comCredito = false) =>
  sessao({ horas: 2, valor: 280, cancelada: status !== 'ativa', comCredito, parte: null })

test('mês ajustado para 560 e com mais uma quarta cancelada depois: segue a tabela, vale 280 e oferece novo ajuste', () => {
  const sessoesDoMes = [
    quartaDoMensalista('ativa'),
    quartaDoMensalista('cancelada'),
    quartaDoMensalista('cancelada'),
    quartaDoMensalista('cancelada'),
    quartaDoMensalista('cancelada'),
  ]
  const c = conciliarMensalidade(560, sessoesDoMes, { ajustadaNoMes: true })
  assert.equal(c.totalPelaTabela, 280)
  assert.equal(c.uso, 280)
  assert.equal(c.diferenca, 280)
  assert.equal(c.explicacao, '2h canceladas sem crédito')
  assert.equal(c.ajusteSugerido, 280)
  assert.equal(conciliarMensalidade(560, sessoesDoMes).totalPelaTabela, null)
})

test('mês ajustado com cancelada que ganhou crédito: o ajuste inclui a creditada e a hora continua a da tabela', () => {
  const c = conciliarMensalidade(
    840,
    [
      quartaDoMensalista('ativa'),
      quartaDoMensalista('ativa'),
      quartaDoMensalista('cancelada', true),
      quartaDoMensalista('cancelada'),
      quartaDoMensalista('cancelada'),
    ],
    { ajustadaNoMes: true }
  )
  assert.equal(c.totalPelaTabela, 840)
  assert.equal(c.diferenca, 0)
  assert.equal(c.explicacao, null)
})

test('mês ajustado para um desconto que a tabela não explica continua com a mensalidade rateada', () => {
  const c = conciliarMensalidade(
    1000,
    [quartaDoMensalista('ativa'), quartaDoMensalista('ativa'), quartaDoMensalista('cancelada'), quartaDoMensalista('cancelada'), quartaDoMensalista('cancelada')],
    { ajustadaNoMes: true }
  )
  assert.equal(c.totalPelaTabela, null)
})

test('mês ajustado que voltou a ter mais horas do que o ajuste não cobra acima do valor ajustado', () => {
  const c = conciliarMensalidade(
    560,
    [quartaDoMensalista('ativa'), quartaDoMensalista('ativa'), quartaDoMensalista('ativa'), quartaDoMensalista('cancelada'), quartaDoMensalista('cancelada')],
    { ajustadaNoMes: true }
  )
  assert.equal(c.totalPelaTabela, null)
})

test('mensalista com hora sem preço na tabela segue a mensalidade', () => {
  const c = conciliarMensalidade(420, [...sessoes(2, 0, 140), sessao({ cancelada: true, valor: null, parte: null })])
  assert.equal(c.totalPelaTabela, null)
  assert.equal(c.horasSemPreco, 0)
})

test('mensalidade fora da tabela: diferença que as canceladas não explicam ganha rótulo genérico', () => {
  const c = conciliarMensalidade(400, sessoes(4, 1, 65))
  assert.equal(c.totalPelaTabela, null)
  assert.equal(c.diferenca, 140)
  assert.equal(c.explicacao, 'ajuste da mensalidade em relação ao uso')
  assert.equal(c.ajusteSugerido, null)
})

test('mensalidade fora da tabela: cancelada sem valor não explica a diferença', () => {
  const c = conciliarMensalidade(260, [...sessoes(3, 0, 65), sessao({ cancelada: true, valor: null })])
  assert.equal(c.explicacao, 'ajuste da mensalidade em relação ao uso')
})

const resumo = (devido, pago, status = 'Pendente') => ({
  valor: Math.max(devido - pago, 0),
  status,
  pagoEm: null,
  devido,
  pago,
  emAberto: Math.max(devido - pago, 0),
})

test('resumo do professor passa a valer o total pela tabela', () => {
  const r = resumoPeloTotalDaTabela(resumo(3380, 0), 2340)
  assert.equal(r.devido, 2340)
  assert.equal(r.emAberto, 2340)
  assert.equal(r.status, 'Pendente')
})

test('resumo do professor quitado pela tabela vira Pago mesmo com a mensalidade maior', () => {
  const r = resumoPeloTotalDaTabela({ ...resumo(3380, 2340), pagoEm: null }, 2340)
  assert.equal(r.status, 'Pago')
  assert.equal(r.emAberto, 0)
  assert.equal(r.valor, 2340)
})

test('resumo do professor abaixo da tabela, com pagamento parcial, cobra o resto pela tabela', () => {
  const r = resumoPeloTotalDaTabela(resumo(243.23, 100), 1645)
  assert.equal(r.status, 'Pendente')
  assert.equal(r.devido, 1645)
  assert.equal(r.emAberto, 1545)
})

test('resumo sem total pela tabela fica como está', () => {
  const original = resumo(3380, 0)
  assert.equal(resumoPeloTotalDaTabela(original, null), original)
})

test('só mensalidade em aberto, sem rateio e com total pela tabela passa a cobrar pela tabela; quitada ou cancelada fica como foi', () => {
  const base = { rateio: false, mensalidadeEmAberto: true, totalPelaTabela: 2340 }
  assert.equal(totalDoExtratoPelaTabela(base), 2340)
  assert.equal(totalDoExtratoPelaTabela({ ...base, rateio: true }), null)
  assert.equal(totalDoExtratoPelaTabela({ ...base, mensalidadeEmAberto: false }), null)
  assert.equal(totalDoExtratoPelaTabela({ ...base, totalPelaTabela: null }), null)
})

test('resumo do professor com todas as horas canceladas e nada pago fica Cancelado', () => {
  const r = resumoPeloTotalDaTabela(resumo(260, 0), 0)
  assert.equal(r.status, 'Cancelado')
  assert.equal(r.devido, 0)
})

test('crédito da Fernanda abate o extrato inteiro e sobram 540', () => {
  const a = abaterCreditoNoExtrato(3075, { devido: 2535, pago: 0 })
  assert.deepEqual(a, { saldo: 3075, abatido: 2535, aPagar: 0, restante: 540, pagoAlemDoTotal: 0 })
})

test('crédito restante não muda depois de aplicar o crédito na mensalidade', () => {
  const antes = abaterCreditoNoExtrato(3075, { devido: 2535, pago: 0 })
  const depois = abaterCreditoNoExtrato(735, { devido: 2535, pago: 2340 })
  const aplicadoNaMensalidadeAntiga = abaterCreditoNoExtrato(0, { devido: 2535, pago: 3075 })
  assert.equal(depois.restante, antes.restante)
  assert.equal(depois.aPagar, 0)
  assert.equal(aplicadoNaMensalidadeAntiga.restante, antes.restante)
  assert.equal(aplicadoNaMensalidadeAntiga.pagoAlemDoTotal, 540)
})

test('crédito menor que o em aberto deixa o resto a pagar', () => {
  assert.deepEqual(abaterCreditoNoExtrato(500, { devido: 3250, pago: 0 }), {
    saldo: 500,
    abatido: 500,
    aPagar: 2750,
    restante: 0,
    pagoAlemDoTotal: 0,
  })
})

test('sem atleta filtrado não há abatimento; saldo negativo não abate nada', () => {
  assert.equal(abaterCreditoNoExtrato(null, { devido: 100, pago: 0 }), null)
  assert.deepEqual(abaterCreditoNoExtrato(-50, { devido: 100, pago: 0 }), {
    saldo: -50,
    abatido: 0,
    aPagar: 100,
    restante: 0,
    pagoAlemDoTotal: 0,
  })
})

const conciliacaoProfessor = {
  professor: true,
  cobradaPelaTabela: true,
  rateio: false,
  planoAtivo: true,
  mensalidadeStatus: 'Pendente',
  pago: 0,
  mensalidade: 3380,
  ajusteSugerido: 2340,
}

test('ajuste da mensalidade só é oferecido quando o reajuste do mês consegue gravar', () => {
  assert.equal(podeAjustarMensalidadePelaTabela(conciliacaoProfessor), true)
  assert.equal(podeAjustarMensalidadePelaTabela({ ...conciliacaoProfessor, mensalidade: 243.23, ajusteSugerido: 1645 }), true)
  assert.equal(podeAjustarMensalidadePelaTabela({ ...conciliacaoProfessor, cobradaPelaTabela: false }), true)
  assert.equal(podeAjustarMensalidadePelaTabela({ ...conciliacaoProfessor, pago: 100 }), false)
  assert.equal(podeAjustarMensalidadePelaTabela({ ...conciliacaoProfessor, rateio: true }), false)
  assert.equal(podeAjustarMensalidadePelaTabela({ ...conciliacaoProfessor, planoAtivo: false }), false)
  assert.equal(podeAjustarMensalidadePelaTabela({ ...conciliacaoProfessor, mensalidadeStatus: 'Pago' }), false)
  assert.equal(podeAjustarMensalidadePelaTabela({ ...conciliacaoProfessor, ajusteSugerido: null }), false)
  assert.equal(podeAjustarMensalidadePelaTabela({ ...conciliacaoProfessor, ajusteSugerido: 3380 }), false)
})

test('mensalista cobrado pela tabela pode ajustar a mensalidade para as horas usadas; o que segue a mensalidade não', () => {
  const mensalista = { ...conciliacaoProfessor, professor: false, mensalidade: 1400, ajusteSugerido: 560 }
  assert.equal(podeAjustarMensalidadePelaTabela(mensalista), true)
  assert.equal(podeAjustarMensalidadePelaTabela({ ...mensalista, cobradaPelaTabela: false }), false)
})

test('sessão cancelada só some do extrato quando o plano foi cancelado', () => {
  assert.equal(ehSessaoDePlanoCancelado({ ehMensal: true, cancelada: true, statusDoPlano: 'cancelado' }), true)
  assert.equal(ehSessaoDePlanoCancelado({ ehMensal: true, cancelada: true, statusDoPlano: 'ativo' }), false)
  assert.equal(ehSessaoDePlanoCancelado({ ehMensal: true, cancelada: true, statusDoPlano: 'pausado' }), false)
  assert.equal(ehSessaoDePlanoCancelado({ ehMensal: true, cancelada: true, statusDoPlano: 'encerrando' }), false)
  assert.equal(ehSessaoDePlanoCancelado({ ehMensal: true, cancelada: false, statusDoPlano: 'cancelado' }), false)
  assert.equal(ehSessaoDePlanoCancelado({ ehMensal: false, cancelada: true, statusDoPlano: null }), false)
  assert.equal(ehSessaoDePlanoCancelado({ ehMensal: true, cancelada: true, statusDoPlano: undefined }), false)
})

const brl = (v) => `R$ ${v.toFixed(2)}`
const horas = (h) => `${h}h`
const professorFernanda = {
  professor: true,
  cobradaPelaTabela: true,
  mensalidade: 3380,
  uso: 2340,
  horasUso: 36,
  diferenca: 1040,
  explicacao: '16h canceladas sem crédito',
  totalPelaTabela: 2340,
  horasCanceladasSemCredito: 16,
  horasCanceladasComCredito: 0,
}

test('extrato da Fernanda: valor usado, canceladas não cobradas e crédito restante de 540', () => {
  const resumoDoMes = { horas: 39, devido: 2535, pago: 0, emAberto: 2535, status: 'Pendente' }
  const linhas = buildExtratoResumoLinhas({
    resumo: resumoDoMes,
    conciliacoes: [professorFernanda],
    abatimento: abaterCreditoNoExtrato(3075, resumoDoMes),
    porRecorrencia: false,
    dataDoSaldo: '26/11',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas, [
    ['Horas usadas: 39h', 'Valor usado: R$ 2535.00'],
    ['Horas canceladas, não cobradas: 16h'],
    ['Crédito em 26/11: R$ 3075.00', 'A pagar: R$ 0.00', 'Crédito restante: R$ 540.00'],
  ])
})

test('extrato do professor sem total do mês: usado, crédito e a pagar', () => {
  const resumoDoMes = { horas: 69, devido: 4485, pago: 0, emAberto: 4485, status: 'Pendente' }
  const linhas = buildExtratoResumoLinhas({
    resumo: resumoDoMes,
    conciliacoes: [{ ...professorFernanda, horasUso: 69, uso: 4485, totalPelaTabela: 4485, horasCanceladasSemCredito: 3 }],
    abatimento: abaterCreditoNoExtrato(150, resumoDoMes),
    porRecorrencia: false,
    dataDoSaldo: '04/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas, [
    ['Horas usadas: 69h', 'Valor usado: R$ 4485.00'],
    ['Horas canceladas, não cobradas: 3h'],
    ['Crédito em 04/12: R$ 150.00', 'A pagar: R$ 4335.00'],
  ])
  assert.ok(linhas.flat().every((parte) => !/Total do mês|Em aberto|Situação/.test(parte)))
})

test('extrato do professor com crédito maior que o uso mostra o crédito restante', () => {
  const resumoDoMes = { horas: 24, devido: 1580, pago: 0, emAberto: 1580, status: 'Pendente' }
  const linhas = buildExtratoResumoLinhas({
    resumo: resumoDoMes,
    conciliacoes: [{ ...professorFernanda, horasUso: 24, uso: 1580, totalPelaTabela: 1580, horasCanceladasSemCredito: 8 }],
    abatimento: abaterCreditoNoExtrato(1750, resumoDoMes),
    porRecorrencia: false,
    dataDoSaldo: '04/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas.at(-1), ['Crédito em 04/12: R$ 1750.00', 'A pagar: R$ 0.00', 'Crédito restante: R$ 170.00'])
})

test('extrato do professor com pagamento parcial mostra o pago e o que falta', () => {
  const resumoDoMes = { horas: 69, devido: 4485, pago: 2000, emAberto: 2485, status: 'Pendente' }
  const linhas = buildExtratoResumoLinhas({
    resumo: resumoDoMes,
    conciliacoes: [{ ...professorFernanda, horasCanceladasSemCredito: 0 }],
    abatimento: abaterCreditoNoExtrato(150, resumoDoMes),
    porRecorrencia: false,
    dataDoSaldo: '04/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas, [
    ['Horas usadas: 69h', 'Valor usado: R$ 4485.00'],
    ['Pago: R$ 2000.00', 'Crédito em 04/12: R$ 150.00', 'A pagar: R$ 2335.00'],
  ])
})

test('extrato do professor sem crédito fecha com o pago e o a pagar', () => {
  const resumoDoMes = { horas: 10, devido: 650, pago: 650, emAberto: 0, status: 'Pago' }
  const linhas = buildExtratoResumoLinhas({
    resumo: resumoDoMes,
    conciliacoes: [{ ...professorFernanda, horasCanceladasSemCredito: 0 }],
    abatimento: abaterCreditoNoExtrato(0, resumoDoMes),
    porRecorrencia: false,
    dataDoSaldo: '04/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas, [
    ['Horas usadas: 10h', 'Valor usado: R$ 650.00'],
    ['Pago: R$ 650.00', 'A pagar: R$ 0.00'],
  ])
})

test('professor que pagou além do uso vê o pago a mais', () => {
  const resumoDoMes = { horas: 4, devido: 260, pago: 300, emAberto: 0, status: 'Pago' }
  const linhas = buildExtratoResumoLinhas({
    resumo: resumoDoMes,
    conciliacoes: [{ ...professorFernanda, horasCanceladasSemCredito: 0 }],
    abatimento: abaterCreditoNoExtrato(0, resumoDoMes),
    porRecorrencia: false,
    dataDoSaldo: '04/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas.at(-1), ['Pago: R$ 300.00', 'A pagar: R$ 0.00', 'Pago a mais: R$ 40.00'])
})

test('cancelada com crédito lançado aparece como cobrada no extrato do professor', () => {
  const linhas = buildExtratoResumoLinhas({
    resumo: { horas: 2, devido: 195, pago: 0, emAberto: 195, status: 'Pendente' },
    conciliacoes: [{ ...professorFernanda, horasCanceladasSemCredito: 2, horasCanceladasComCredito: 1 }],
    abatimento: null,
    porRecorrencia: false,
    dataDoSaldo: '04/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas[1], ['Horas canceladas, não cobradas: 2h', 'Horas canceladas com crédito lançado, cobradas: 1h'])
})

test('professor com mês já pago pela mensalidade gravada mantém o total do mês, sem chamar de valor usado', () => {
  const linhas = buildExtratoResumoLinhas({
    resumo: { horas: 24, devido: 243.23, pago: 243.23, emAberto: 0, status: 'Pago' },
    conciliacoes: [{ ...professorFernanda, cobradaPelaTabela: false, mensalidade: 243.23 }],
    abatimento: null,
    porRecorrencia: false,
    dataDoSaldo: '04/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas, [
    ['Horas no mês: 24h', 'Total do mês: R$ 243.23', 'Pago: R$ 243.23', 'Em aberto: R$ 0.00', 'Situação: Pago'],
  ])
})

test('extrato do professor com saldo de crédito negativo mostra o saldo e cobra o uso inteiro', () => {
  const resumoDoMes = { horas: 10, devido: 650, pago: 0, emAberto: 650, status: 'Pendente' }
  const linhas = buildExtratoResumoLinhas({
    resumo: resumoDoMes,
    conciliacoes: [{ ...professorFernanda, horasCanceladasSemCredito: 0 }],
    abatimento: abaterCreditoNoExtrato(-50, resumoDoMes),
    porRecorrencia: false,
    dataDoSaldo: '04/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas, [
    ['Horas usadas: 10h', 'Valor usado: R$ 650.00'],
    ['Crédito em 04/12: R$ -50.00', 'A pagar: R$ 650.00'],
  ])
})

test('atleta com plano de professor e plano comum mantém o total do mês', () => {
  const linhas = buildExtratoResumoLinhas({
    resumo: { horas: 42, devido: 2855, pago: 0, emAberto: 2855, status: 'Pendente' },
    conciliacoes: [
      professorFernanda,
      { ...professorFernanda, professor: false, cobradaPelaTabela: false, diferenca: 0, explicacao: null },
    ],
    abatimento: null,
    porRecorrencia: false,
    dataDoSaldo: '04/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas, [
    ['Horas no mês: 42h', 'Total do mês: R$ 2855.00', 'Pago: R$ 0.00', 'Em aberto: R$ 2855.00', 'Situação: Pendente'],
    ['Horas canceladas, fora do total: 16h'],
  ])
})

test('extrato do professor não mostra a mensalidade lançada nem a diferença ao atleta', () => {
  const linhas = buildExtratoResumoLinhas({
    resumo: { horas: 25, devido: 1645, pago: 0, emAberto: 1645, status: 'Pendente' },
    conciliacoes: [
      { ...professorFernanda, mensalidade: 243.23, uso: 1645, diferenca: -1401.77, totalPelaTabela: 1645, horasCanceladasSemCredito: 0 },
      { ...professorFernanda, totalPelaTabela: null, cobradaPelaTabela: false },
    ],
    abatimento: null,
    porRecorrencia: false,
    dataDoSaldo: '26/11',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.equal(linhas.length, 1)
})

test('professor com rateio continua cobrando a mensalidade e não diz que as canceladas ficaram fora', () => {
  const linhas = buildExtratoResumoLinhas({
    resumo: { horas: 36, devido: 3380, pago: 0, emAberto: 3380, status: 'Pendente' },
    conciliacoes: [{ ...professorFernanda, cobradaPelaTabela: false }],
    abatimento: null,
    porRecorrencia: false,
    dataDoSaldo: '26/11',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.equal(linhas.length, 1)
  assert.ok(linhas[0].includes('Total do mês: R$ 3380.00'))
})

test('extrato de mensalista fora da tabela mostra a diferença explicada pelas canceladas', () => {
  const linhas = buildExtratoResumoLinhas({
    resumo: { horas: 3, devido: 320, pago: 0, emAberto: 320, status: 'Pendente' },
    conciliacoes: [
      {
        professor: false,
        cobradaPelaTabela: false,
        mensalidade: 320,
        uso: 240,
        horasUso: 3,
        diferenca: 80,
        explicacao: '1h cancelada sem crédito',
        totalPelaTabela: null,
        horasCanceladasSemCredito: 1,
        horasCanceladasComCredito: 0,
      },
    ],
    abatimento: null,
    porRecorrencia: false,
    dataDoSaldo: '26/11',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas[1], ['Mensalidade: R$ 320.00', 'Uso no mês (3h): R$ 240.00', 'Diferença: R$ 80.00 (1h cancelada sem crédito)'])
})

const extratoDoMensalista = ({ mensalidade, sessoesDoMes, saldo }) => {
  const conciliacao = conciliarMensalidade(mensalidade, sessoesDoMes)
  const total = totalDoExtratoPelaTabela({ rateio: false, mensalidadeEmAberto: true, totalPelaTabela: conciliacao.totalPelaTabela })
  const r = resumoPeloTotalDaTabela(resumo(mensalidade, 0), total)
  return buildExtratoResumoLinhas({
    resumo: { horas: conciliacao.horasUso, devido: r.devido, pago: r.pago, emAberto: r.emAberto, status: r.status },
    conciliacoes: [{ ...conciliacao, professor: false, cobradaPelaTabela: total != null }],
    abatimento: abaterCreditoNoExtrato(saldo, { devido: r.devido, pago: r.pago }),
    porRecorrencia: false,
    dataDoSaldo: '09/12',
    formatCurrency: brl,
    formatHoras: horas,
  })
}

test('extrato do mensalista com cancelamento: 4h usadas a 140 somam 560 e as 6h canceladas ficam fora do total', () => {
  const linhas = extratoDoMensalista({ mensalidade: 1400, sessoesDoMes: sessoes(4, 6, 140), saldo: 0 })
  assert.deepEqual(linhas, [
    ['Horas no mês: 4h', 'Total do mês: R$ 560.00', 'Pago: R$ 0.00', 'Em aberto: R$ 560.00', 'Situação: Pendente'],
    ['Horas canceladas, fora do total: 6h'],
  ])
})

test('extrato do mensalista com crédito: 6h a 120 somam 720 e o crédito de 240 deixa 480 a pagar', () => {
  const linhas = extratoDoMensalista({ mensalidade: 960, sessoesDoMes: sessoes(6, 2, 120), saldo: 240 })
  assert.deepEqual(linhas, [
    ['Horas no mês: 6h', 'Total do mês: R$ 720.00', 'Pago: R$ 0.00', 'Em aberto: R$ 720.00', 'Situação: Pendente'],
    ['Horas canceladas, fora do total: 2h'],
    ['Saldo de crédito em 09/12: R$ 240.00', 'Crédito abatido: R$ 240.00', 'A pagar: R$ 480.00', 'Crédito restante: R$ 0.00'],
  ])
})

test('extrato com crédito já aplicado mantém os 540 restantes', () => {
  const resumoDoMes = { horas: 39, devido: 2535, pago: 2340, emAberto: 195, status: 'Pendente' }
  const linhas = buildExtratoResumoLinhas({
    resumo: resumoDoMes,
    conciliacoes: [],
    abatimento: abaterCreditoNoExtrato(735, resumoDoMes),
    porRecorrencia: true,
    dataDoSaldo: '26/11',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas.at(-1), [
    'Saldo de crédito nesta recorrência em 26/11: R$ 735.00',
    'Crédito abatido: R$ 195.00',
    'A pagar: R$ 0.00',
    'Crédito restante: R$ 540.00',
  ])
})

test('saldo sem nada em aberto aparece sozinho', () => {
  const linhas = buildExtratoResumoLinhas({
    resumo: null,
    conciliacoes: [],
    abatimento: abaterCreditoNoExtrato(735, null),
    porRecorrencia: true,
    dataDoSaldo: '26/11',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.deepEqual(linhas, [
    ['Nenhum valor em aberto ou pago neste período.'],
    ['Saldo de crédito nesta recorrência em 26/11: R$ 735.00'],
  ])
})

test('sem saldo de crédito o resumo fica só com os totais', () => {
  const linhas = buildExtratoResumoLinhas({
    resumo: { horas: 4, devido: 260, pago: 260, emAberto: 0, status: 'Pago' },
    conciliacoes: [],
    abatimento: abaterCreditoNoExtrato(0, { devido: 260, pago: 260 }),
    porRecorrencia: false,
    dataDoSaldo: '26/11',
    formatCurrency: brl,
    formatHoras: horas,
  })
  assert.equal(linhas.length, 1)
})

test('mensalidade cobrada pela tabela: a linha sai da tabela, e a cancelada só quando tem crédito', () => {
  const linha = (cancelada, canceladaComCredito) =>
    valorDaLinhaDoExtrato({ cobradaPelaTabela: true, cancelada, canceladaComCredito, parte: 81.25 })
  assert.deepEqual(linha(false, false), { valorReserva: null, pelaTabela: true })
  assert.deepEqual(linha(true, true), { valorReserva: null, pelaTabela: true })
  assert.deepEqual(linha(true, false), { valorReserva: null, pelaTabela: false })
})

test('professor com mês fechado, rateio ou sem preço continua com a parte da mensalidade, como mensalista comum', () => {
  const linha = (cancelada) =>
    valorDaLinhaDoExtrato({ cobradaPelaTabela: false, cancelada, canceladaComCredito: cancelada, parte: 81.25 })
  assert.deepEqual(linha(false), { valorReserva: 81.25, pelaTabela: false })
  assert.deepEqual(linha(true), { valorReserva: null, pelaTabela: false })
})

test('a mensalidade se divide só entre as reservas não canceladas, e as linhas somam o devido', () => {
  const reservas = [
    { id: 'a', status: 'confirmed', inicioISO: '2026-11-03T22:00:00Z', horas: 1 },
    { id: 'b', status: 'cancelled', inicioISO: '2026-11-10T22:00:00Z', horas: 1 },
    { id: 'c', status: 'confirmed', inicioISO: '2026-11-17T22:00:00Z', horas: 2 },
  ]
  const ativas = reservasDoRateioDaMensalidade(reservas)
  assert.deepEqual(ativas.map((r) => r.id), ['a', 'c'])
  const partes = ratearMensalidadeNasReservas(840, ativas)
  assert.equal(partes.get('b'), undefined)
  assert.equal(partes.get('a') + partes.get('c'), 840)
  const c = conciliarMensalidade(
    840,
    reservas.map((r) => sessao({ horas: r.horas, cancelada: r.status === 'cancelled', valor: null, parte: partes.get(r.id) ?? null }))
  )
  assert.equal(c.diferenca, 0)
  assert.equal(c.explicacao, null)
})

test('mês com todas as reservas canceladas: as linhas ficam sem valor e o PDF diz que as horas foram canceladas', () => {
  const reservas = [
    { id: 'a', status: 'cancelled', inicioISO: '2026-11-04T22:00:00Z', horas: 1 },
    { id: 'b', status: 'cancelled', inicioISO: '2026-11-11T22:00:00Z', horas: 1 },
  ]
  const partes = ratearMensalidadeNasReservas(480, reservasDoRateioDaMensalidade(reservas))
  for (const r of reservas) {
    assert.deepEqual(
      valorDaLinhaDoExtrato({ cobradaPelaTabela: false, cancelada: true, canceladaComCredito: false, parte: partes.get(r.id) ?? null }),
      { valorReserva: null, pelaTabela: false }
    )
  }
  const c = conciliarMensalidade(
    480,
    reservas.map((r) => sessao({ horas: r.horas, cancelada: true, valor: null, parte: partes.get(r.id) ?? null }))
  )
  assert.equal(c.uso, 0)
  assert.equal(c.diferenca, 480)
  assert.equal(c.explicacao, '2h canceladas sem crédito')
})

test('mensalista fora da tabela com o mês todo cancelado não ganha ajuste de mensalidade', () => {
  const c = conciliarMensalidade(480, [
    sessao({ horas: 2, cancelada: true, valor: null, parte: 240 }),
    sessao({ horas: 2, cancelada: true, valor: null, parte: 240 }),
  ])
  assert.equal(c.ajusteSugerido, 0)
  assert.equal(
    podeAjustarMensalidadePelaTabela({
      ...c,
      professor: false,
      cobradaPelaTabela: false,
      rateio: false,
      planoAtivo: true,
      mensalidadeStatus: 'Pendente',
      pago: 0,
    }),
    false
  )
})
