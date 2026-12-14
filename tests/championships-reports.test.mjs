import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const reports = loadTypescriptModule('src/modules/championships/reports.ts')

const NOW = Date.parse('2026-12-06T15:00:00Z')
const plain = value => JSON.parse(JSON.stringify(value))

let sequence = 0
function registration(overrides = {}) {
  sequence += 1
  return {
    id: `reg-${sequence}`,
    code: `INS-${sequence}`,
    category_id: 'cat-a',
    status: 'confirmed',
    payment_status: 'not_required',
    hold_expires_at: null,
    fee: 0,
    source: 'backoffice',
    label: `Atleta ${sequence}`,
    created_at: '2026-12-05T13:00:00Z',
    members: [{ athlete_id: `ath-${sequence}`, name: `Atleta ${sequence}`, position: 1 }],
    ...overrides,
  }
}

test('daily series covers the last 14 São Paulo days and buckets by local day', () => {
  const series = reports.dailyRegistrations(
    [
      { created_at: '2026-12-06T02:59:00Z' },
      { created_at: '2026-12-06T03:00:00Z' },
      { created_at: '2026-12-06T14:00:00Z' },
      { created_at: '2026-11-23T03:00:00Z' },
      { created_at: '2026-11-23T02:59:00Z' },
    ],
    NOW,
  )
  assert.equal(series.length, 14)
  assert.equal(series[0].day, '2026-11-23')
  assert.equal(series[13].day, '2026-12-06')
  assert.equal(series[13].label, '06/12')
  assert.equal(series[13].value, 2)
  assert.equal(series[12].value, 1)
  assert.equal(series[0].value, 1)
  assert.equal(series.reduce((sum, point) => sum + point.value, 0), 4)
})

test('daily series stays aligned right after São Paulo midnight', () => {
  const series = reports.dailyRegistrations([{ created_at: '2026-12-07T03:10:00Z' }], Date.parse('2026-12-07T03:30:00Z'))
  assert.equal(series[13].day, '2026-12-07')
  assert.equal(series[13].value, 1)
})

test('category bars count active entries of live categories with capacity detail', () => {
  const data = {
    categories: [
      { id: 'cat-a', name: 'Simples A', archived_at: null, capacity: 16 },
      { id: 'cat-b', name: 'Livre', archived_at: null, capacity: null },
      { id: 'cat-old', name: 'Removida', archived_at: '2026-12-01T00:00:00Z', capacity: 8 },
    ],
    registrations: [
      registration(),
      registration({ status: 'pending_payment', hold_expires_at: '2026-12-07T00:00:00Z' }),
      registration({ status: 'pending_payment', hold_expires_at: '2026-12-06T00:00:00Z' }),
      registration({ status: 'cancelled' }),
      registration({ category_id: 'cat-old' }),
    ],
  }
  assert.deepEqual(plain(reports.registrationsByCategory(data, NOW)), [
    { label: 'Simples A', value: 2, detail: 'de 16' },
    { label: 'Livre', value: 0 },
  ])
})

test('status bars show lapsed pending entries as Prazo vencido and drop empty statuses', () => {
  const list = [
    registration(),
    registration({ status: 'pending_payment', hold_expires_at: '2026-12-07T00:00:00Z' }),
    registration({ status: 'pending_payment', hold_expires_at: '2026-12-06T00:00:00Z' }),
    registration({ status: 'expired' }),
  ]
  assert.deepEqual(plain(reports.registrationsByStatus(list, NOW)), [
    { label: 'Confirmada', value: 1 },
    { label: 'Pendente', value: 1 },
    { label: 'Prazo vencido', value: 2 },
  ])
})

test('payment bars sum fees by payment status', () => {
  const list = [
    registration({ payment_status: 'paid', fee: 80 }),
    registration({ payment_status: 'paid', fee: '40.50' }),
    registration({ payment_status: 'pending', fee: 80 }),
    registration({ payment_status: 'refunded', fee: 80 }),
    registration({ payment_status: 'not_required', fee: 0 }),
  ]
  assert.deepEqual(plain(reports.paymentsByStatus(list)), [
    { label: 'Pago', value: 120.5 },
    { label: 'Aguardando pagamento', value: 80 },
    { label: 'Reembolsado', value: 80 },
  ])
})

test('payment bars put pending fees of cancelled, expired or lapsed registrations under Não pago', () => {
  const list = [
    registration({ status: 'pending_payment', payment_status: 'pending', fee: 80, hold_expires_at: '2026-12-06T15:00:00.001Z' }),
    registration({ status: 'pending_payment', payment_status: 'pending', fee: 70, hold_expires_at: '2026-12-06T15:00:00.000Z' }),
    registration({ status: 'expired', payment_status: 'pending', fee: 60 }),
    registration({ status: 'cancelled', payment_status: 'pending', fee: 50 }),
  ]
  assert.deepEqual(plain(reports.paymentsByStatus(list, NOW)), [
    { label: 'Aguardando pagamento', value: 80 },
    { label: 'Não pago', value: 180 },
  ])
})

test('the CSV payment column says Não pago for a pending fee that will not come in', () => {
  const list = [
    registration({ code: 'INS-A', status: 'pending_payment', payment_status: 'pending', fee: 80, hold_expires_at: '2026-12-07T00:00:00Z' }),
    registration({ code: 'INS-B', status: 'pending_payment', payment_status: 'pending', fee: 80, hold_expires_at: '2026-12-06T15:00:00Z' }),
    registration({ code: 'INS-C', status: 'cancelled', payment_status: 'pending', fee: 80 }),
  ]
  const lines = reports.registrationsCsv({ categories: [{ id: 'cat-a', name: 'Simples A' }], registrations: list }, NOW).slice(1).trimEnd().split('\r\n')
  const payment = code => lines.find(line => line.startsWith(`${code};`)).split(';')[7]
  assert.equal(payment('INS-A'), 'Aguardando pagamento')
  assert.equal(payment('INS-B'), 'Não pago')
  assert.equal(payment('INS-C'), 'Não pago')
})

test('source bars use the prototype channel labels', () => {
  const list = [registration(), registration({ source: 'app' }), registration({ source: 'app' }), registration({ source: 'web' })]
  assert.deepEqual(plain(reports.registrationsBySource(list)), [
    { label: 'Painel (gestor)', value: 1 },
    { label: 'Página pública', value: 1 },
    { label: 'App do atleta', value: 2 },
  ])
})

test('registrations CSV has one row per member, São Paulo time and spreadsheet-safe cells', () => {
  const pair = registration({
    code: 'INS-9',
    label: 'Ana / =Bia',
    payment_status: 'paid',
    fee: 80,
    source: 'web',
    created_at: '2026-12-05T02:30:00Z',
    members: [
      { athlete_id: 'a', name: 'Ana; Souza', email: 'ana@example.com', phone: '+5511999990000', position: 1 },
      { athlete_id: 'b', name: '=Bia', email: null, phone: null, position: 2 },
    ],
  })
  const lapsed = registration({ code: 'INS-10', status: 'pending_payment', hold_expires_at: '2026-12-06T00:00:00Z', created_at: '2026-12-06T12:00:00Z' })
  const csv = reports.registrationsCsv({ categories: [{ id: 'cat-a', name: 'Simples A' }], registrations: [lapsed, pair] }, NOW)
  assert.ok(csv.startsWith('﻿'))
  const lines = csv.slice(1).trimEnd().split('\r\n')
  assert.equal(lines[0], 'Código;Categoria;Inscrição;Atleta;E-mail;Telefone;Status;Pagamento;Valor;Origem;Data')
  assert.equal(lines.length, 4)
  assert.equal(lines[1], `INS-9;Simples A;Ana / =Bia;"Ana; Souza";ana@example.com;'+55 (11) 99999-0000;Confirmada;Pago;80,00;Página pública;2026-12-04 23:30`)
  assert.equal(lines[2], `INS-9;Simples A;Ana / =Bia;'=Bia;;;Confirmada;Pago;80,00;Página pública;2026-12-04 23:30`)
  assert.equal(lines[3], `INS-10;Simples A;${lapsed.label};${lapsed.members[0].name};;;Prazo vencido;Gratuita;0,00;Painel (gestor);2026-12-06 09:00`)
  assert.equal(reports.registrationsCsvFileName({ code: 'CAMP-7' }), 'CAMP-7-inscricoes.csv')
})

test('registrations CSV lists partners without an account in their slot, marked as guests', () => {
  const pair = registration({
    code: 'INS-20',
    label: 'Ana / Caio',
    members: [{ athlete_id: 'a', name: 'Ana', email: 'ana@example.com', phone: null, position: 1 }],
    guests: [{ name: 'Caio', email: 'caio@example.com', position: 2 }],
  })
  const lines = reports.registrationsCsv({ categories: [{ id: 'cat-a', name: 'Duplas A' }], registrations: [pair] }, NOW).slice(1).trimEnd().split('\r\n')
  assert.equal(lines.length, 3)
  assert.match(lines[1], /^INS-20;Duplas A;Ana \/ Caio;Ana;ana@example\.com;;/)
  assert.match(lines[2], /^INS-20;Duplas A;Ana \/ Caio;Caio \(convidado\);caio@example\.com;;/)
})

test('financial summary matches the overview numbers', () => {
  const data = {
    starts_at: null,
    collected_amount: 150,
    categories: [{ id: 'cat-a', archived_at: null, capacity: 8, occupied: 0, matches_total: 0, matches_completed: 0, matches_scheduled: 0 }],
    registrations: [
      registration({ payment_status: 'paid', fee: 150 }),
      registration({ status: 'pending_payment', payment_status: 'pending', fee: 80, hold_expires_at: '2026-12-07T00:00:00Z' }),
      registration({ status: 'cancelled', payment_status: 'refunded', fee: 60 }),
    ],
  }
  assert.deepEqual(plain(reports.financialSummary(data, NOW)), { revenue: 150, pending: 80, refunded: 60 })
})
