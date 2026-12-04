import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const report = await readFile(
  new URL('../src/modules/reports/actions/reportActions.ts', import.meta.url),
  'utf8'
)

function limiteDoDia(nome) {
  const corpo = report.match(new RegExp(`function ${nome}\\(date: string\\): string \\{\\s*return \`([^\`]+)\``))
  assert.ok(corpo, `${nome} não encontrado em reportActions.ts`)
  return (date) => corpo[1].replace('${date}', date)
}

const inicioDoDiaSP = limiteDoDia('inicioDoDiaSP')
const fimDoDiaSP = limiteDoDia('fimDoDiaSP')

function dentroDoMes(startTimeUtc, startDate, endDate) {
  const instante = Date.parse(startTimeUtc)
  return instante >= Date.parse(inicioDoDiaSP(startDate)) && instante <= Date.parse(fimDoDiaSP(endDate))
}

test('reserva às 21h30 do último dia do mês, no horário de Brasília, fica no mês', () => {
  assert.equal(dentroDoMes('2026-12-01T00:30:00Z', '2026-11-01', '2026-11-30'), true)
  assert.equal(dentroDoMes('2026-12-01T02:59:59.999Z', '2026-11-01', '2026-11-30'), true)
})

test('reserva à meia-noite do dia seguinte, no horário de Brasília, fica fora do mês', () => {
  assert.equal(dentroDoMes('2026-12-01T03:00:00Z', '2026-11-01', '2026-11-30'), false)
})

test('reserva às 21h30 do último dia do mês anterior fica fora do mês', () => {
  assert.equal(dentroDoMes('2026-11-01T00:30:00Z', '2026-11-01', '2026-11-30'), false)
  assert.equal(dentroDoMes('2026-11-01T03:00:00Z', '2026-11-01', '2026-11-30'), true)
})

test('a lista de reservas e a dívida avulsa do atleta usam o dia de Brasília', () => {
  assert.match(report, /if \(filters\.startDate\) query = query\.gte\('start_time', inicioDoDiaSP\(filters\.startDate\)\)/)
  assert.match(report, /if \(filters\.endDate\) query = query\.lte\('start_time', fimDoDiaSP\(filters\.endDate\)\)/)
  assert.match(report, /\.gte\('start_time', inicioDoDiaSP\(competenciaStart\)\)\s*\.lte\('start_time', fimDoDiaSP\(competenciaEnd\)\)/)
  assert.doesNotMatch(report, /'start_time', [^)]*'T23:59:59'\)/)
})
