import assert from 'node:assert/strict'
import test from 'node:test'

import {
  creditoQueDaParaAplicar,
  lancarExcedenteComoCredito,
  mesJaPago,
  podeRegistrarPagamento,
  quemRecebeOCredito,
  recebidoDoParticipante,
  somarCreditoGerado,
} from '../src/modules/mensalistas/pagamento-rateio.ts'

test('rateio já pago continua aceitando pagamento de qualquer participante', () => {
  assert.equal(
    podeRegistrarPagamento({ rateio: true, mensalidadeStatus: 'quitado', cobrancaQuitada: false }),
    true
  )
  assert.equal(
    podeRegistrarPagamento({ rateio: true, mensalidadeStatus: 'quitado', cobrancaQuitada: true }),
    true
  )
})

test('mensalidade cancelada não aceita pagamento, com ou sem rateio', () => {
  assert.equal(
    podeRegistrarPagamento({ rateio: true, mensalidadeStatus: 'cancelado', cobrancaQuitada: false }),
    false
  )
  assert.equal(
    podeRegistrarPagamento({ rateio: false, mensalidadeStatus: 'cancelado', cobrancaQuitada: false }),
    false
  )
})

test('sem rateio, a cobrança quitada segue travada e a aberta segue liberada', () => {
  assert.equal(
    podeRegistrarPagamento({ rateio: false, mensalidadeStatus: 'quitado', cobrancaQuitada: true }),
    false
  )
  assert.equal(
    podeRegistrarPagamento({ rateio: false, mensalidadeStatus: 'aberto', cobrancaQuitada: false }),
    true
  )
})

test('mês sem nada a receber conta como já pago', () => {
  assert.equal(mesJaPago(0), true)
  assert.equal(mesJaPago(0.01), true)
  assert.equal(mesJaPago(0.02), false)
  assert.equal(mesJaPago(20), false)
})

test('avulso paga 150 num mês já pago: tudo vira crédito, mesmo sem marcar a opção', () => {
  assert.equal(
    lancarExcedenteComoCredito({ excedente: 150, restanteMensalidade: 0, marcado: false }),
    true
  )
})

test('mês em aberto só lança o excedente como crédito quando a opção é marcada', () => {
  assert.equal(
    lancarExcedenteComoCredito({ excedente: 20, restanteMensalidade: 130, marcado: false }),
    false
  )
  assert.equal(
    lancarExcedenteComoCredito({ excedente: 20, restanteMensalidade: 130, marcado: true }),
    true
  )
  assert.equal(
    lancarExcedenteComoCredito({ excedente: 0, restanteMensalidade: 130, marcado: true }),
    false
  )
})

test('mês já pago não deixa aplicar crédito, que o banco recusaria', () => {
  assert.equal(creditoQueDaParaAplicar({ temCadastro: true, saldo: 500, restanteMensalidade: 0 }), 0)
  assert.equal(creditoQueDaParaAplicar({ temCadastro: true, saldo: 500, restanteMensalidade: 0.01 }), 0)
})

test('mês em aberto deixa aplicar crédito até o que falta, só para quem tem cadastro', () => {
  assert.equal(creditoQueDaParaAplicar({ temCadastro: true, saldo: 500, restanteMensalidade: 130 }), 130)
  assert.equal(creditoQueDaParaAplicar({ temCadastro: true, saldo: 40, restanteMensalidade: 130 }), 40)
  assert.equal(creditoQueDaParaAplicar({ temCadastro: false, saldo: 500, restanteMensalidade: 130 }), 0)
})

test('a linha mostra o que o participante entregou, somando o que virou crédito', () => {
  assert.equal(recebidoDoParticipante(130, 20), 150)
  assert.equal(recebidoDoParticipante(0, 150), 150)
  assert.equal(recebidoDoParticipante(150, 0), 150)
})

test('crédito de avulso vai para o responsável; de quem tem cadastro, para a própria pessoa', () => {
  const responsavel = 'Responsável do Grupo'
  assert.equal(quemRecebeOCredito({ atleta_id: null, nome: 'avulso' }, responsavel), responsavel)
  assert.equal(
    quemRecebeOCredito({ atleta_id: 'cadastrado', nome: 'Participante Cadastrado' }, responsavel),
    'Participante Cadastrado'
  )
  assert.equal(
    quemRecebeOCredito({ atleta_id: null, nome: 'avulso' }, undefined),
    'o responsável pela reserva'
  )
})

test('soma o crédito gerado por cobrança e ignora linhas sem cobrança ou sem valor', () => {
  const porCobranca = somarCreditoGerado([
    { cobranca_id: 'a', valor: '20.00' },
    { cobranca_id: 'b', valor: 100 },
    { cobranca_id: 'b', valor: '50.10' },
    { cobranca_id: null, valor: 1750 },
    { cobranca_id: 'c', valor: 0 },
  ])
  assert.deepEqual(Object.fromEntries(porCobranca), { a: 20, b: 150.1 })
})
