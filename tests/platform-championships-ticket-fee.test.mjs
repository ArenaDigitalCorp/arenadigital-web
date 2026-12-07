import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const model = loadTypescriptModule('src/modules/platform-championships/model.ts')
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const plain = value => JSON.parse(JSON.stringify(value))

const legacyItem = {
  id: '00000000-0000-4000-8000-000000000001',
  code: 'CAMP-1',
  name: 'Open de Verão',
  status: 'published',
  arena_id: '00000000-0000-4000-8000-000000000002',
  arena_name: 'Arena Centro',
  sports: ['Beach Tennis'],
  starts_at: null,
  ends_at: null,
  published_at: '2026-12-01T12:00:00Z',
  registration_opens_at: null,
  registration_closes_at: null,
  registration_open: true,
  registrations: 4,
  capacity: 16,
  blocked_at: null,
  blocked_reason: null,
}

const legacySummary = { total: 1, published: 1, registration_open: 1, blocked: 0, arenas: 1 }

test('fee input accepts up to two decimals with comma or dot and rejects everything else', () => {
  assert.equal(model.parseFeeInput('10'), 10)
  assert.equal(model.parseFeeInput(' 10,5 '), 10.5)
  assert.equal(model.parseFeeInput('7.25'), 7.25)
  assert.equal(model.parseFeeInput('0'), 0)
  for (const invalid of ['', 'abc', '-1', '10.555', '1.000,00', '12345', '1e2']) {
    assert.equal(model.parseFeeInput(invalid), null, invalid)
  }
})

test('fee input issue follows the limit of each mode', () => {
  assert.equal(model.feeInputIssue('percent', 100), null)
  assert.equal(model.feeInputIssue('percent', 0), null)
  assert.equal(model.feeInputIssue('percent', 100.01), 'Informe um percentual entre 0 e 100.')
  assert.equal(model.feeInputIssue('percent', null), 'Informe um percentual entre 0 e 100.')
  assert.equal(model.feeInputIssue('fixed', 1000), null)
  assert.equal(model.feeInputIssue('fixed', 1000.01), 'Informe um valor entre R$ 0,00 e R$ 1.000,00.')
  assert.equal(model.feeInputIssue('fixed', null), 'Informe um valor entre R$ 0,00 e R$ 1.000,00.')
})

test('fee text shown in the input uses the Brazilian decimal comma without grouping', () => {
  assert.equal(model.feeInputText(10.5), '10,5')
  assert.equal(model.feeInputText(1000), '1000')
  assert.equal(model.feeInputText(0), '0')
})

test('server-side fee schema mirrors the database limits', () => {
  const accepts = input => model.ticketFeeInputSchema.safeParse(input).success
  assert.ok(accepts({ feeMode: 'percent', feeValue: 10.5 }))
  assert.ok(accepts({ feeMode: 'percent', feeValue: 0.29 }))
  assert.ok(accepts({ feeMode: 'percent', feeValue: 100 }))
  assert.ok(accepts({ feeMode: 'fixed', feeValue: 1000 }))
  assert.ok(accepts({ feeMode: 'fixed', feeValue: 0 }))
  assert.ok(!accepts({ feeMode: 'percent', feeValue: 100.01 }))
  assert.ok(!accepts({ feeMode: 'fixed', feeValue: 1000.01 }))
  assert.ok(!accepts({ feeMode: 'fixed', feeValue: 2.555 }))
  assert.ok(!accepts({ feeMode: 'percent', feeValue: -1 }))
  assert.ok(!accepts({ feeMode: 'percent', feeValue: Number.NaN }))
  assert.ok(!accepts({ feeMode: 'percent', feeValue: Number.POSITIVE_INFINITY }))
  assert.ok(!accepts({ feeMode: 'other', feeValue: 1 }))
})

test('fee payload keeps who changed it and when', () => {
  const parsed = model.platformTicketFeeSchema.parse({
    fee_mode: 'percent',
    fee_value: '10.00',
    updated_at: '2026-12-05T13:00:00Z',
    updated_by_name: 'Equipe Arena',
  })
  assert.deepEqual(plain(parsed), {
    fee_mode: 'percent',
    fee_value: 10,
    updated_at: '2026-12-05T13:00:00Z',
    updated_by_name: 'Equipe Arena',
  })
  assert.equal(model.platformTicketFeeSchema.safeParse({ fee_mode: 'other', fee_value: 1 }).success, false)
})

test('platform list stays compatible with a database without ticket fields', () => {
  const parsed = model.platformListSchema.parse({ items: [legacyItem], total: 1, summary: legacySummary, arenas: [] })
  assert.equal(parsed.items[0].ticketing_enabled, false)
  assert.equal(parsed.items[0].tickets_sold, 0)
  assert.equal(parsed.items[0].tickets_available, undefined)
  assert.equal(parsed.summary.tickets_sold, 0)
  assert.equal(parsed.summary.platform_fee_retained, 0)
  assert.equal(parsed.summary.ticket_revenue, undefined)
})

test('platform list reads ticket sales, retained fee and the current fee', () => {
  const parsed = model.platformListSchema.parse({
    items: [{ ...legacyItem, ticketing_enabled: true, tickets_sold: 12, tickets_available: 88 }],
    total: 1,
    summary: {
      ...legacySummary,
      tickets_sold: 12,
      platform_fee_retained: '36.00',
      ticket_revenue: 360,
      ticket_fee: { fee_mode: 'percent', fee_value: 10 },
    },
    arenas: [],
  })
  assert.deepEqual(plain(parsed.items[0]).tickets_available, 88)
  assert.equal(parsed.summary.platform_fee_retained, 36)
  assert.equal(parsed.summary.ticket_revenue, 360)
  assert.deepEqual(plain(parsed.summary.ticket_fee), { fee_mode: 'percent', fee_value: 10 })
})

test('platform detail defaults the ticket indicators when the database omits them', () => {
  const kpis = model.platformDetailSchema.shape.kpis.parse({
    registrations_active: 3,
    registrations_cancelled: 1,
    collected_amount: '150.00',
  })
  assert.deepEqual(plain(kpis), {
    registrations_active: 3,
    registrations_cancelled: 1,
    collected_amount: 150,
    ticketing_enabled: false,
    tickets_sold: 0,
    tickets_reserved: 0,
    orders_paid: 0,
    ticket_revenue: 0,
    platform_fee_retained: 0,
    checked_in: 0,
  })
})

test('fee errors from the database become readable messages', () => {
  assert.equal(
    model.platformErrorMessage({ code: '55000', details: 'invalid_fee_value' }),
    'Informe uma taxa entre 0% e 100% ou um valor fixo de até R$ 1.000,00 por ingresso.',
  )
  assert.equal(model.platformErrorMessage({ code: '55000', details: 'invalid_fee_mode' }), 'Escolha entre percentual e valor fixo.')
})

test('saving the fee validates on the server, calls the RPC and refreshes the admin list', () => {
  const source = read('src/modules/platform-championships/actions.ts')
  const action = source.slice(source.indexOf('export async function setPlatformTicketFee'))
  const validation = action.indexOf('ticketFeeInputSchema.safeParse({ feeMode, feeValue })')
  const rpc = action.indexOf('client.rpc("platform_set_championship_ticket_fee"')
  assert.ok(validation > 0 && rpc > validation)
  assert.match(action, /if \(!parsed\.success\) return \{ ok: false/)
  assert.match(action, /p_fee_mode: parsed\.data\.feeMode,\s+p_fee_value: parsed\.data\.feeValue/)
  assert.match(action, /revalidatePath\("\/admin\/campeonatos"\)/)
  assert.match(source, /client\.rpc\("platform_get_championship_ticket_fee"\)/)
})

test('fee editor blocks double submits and tells that past orders keep their fee', () => {
  const source = read('src/modules/platform-championships/TicketFeeSettings.tsx')
  assert.match(source, /^"use client"/)
  assert.match(source, /if \(pending \|\| issue !== null \|\| value === null \|\| !changed\) return/)
  assert.match(source, /disabled=\{pending \|\| issue !== null \|\| !changed\}/)
  assert.match(source, /pedidos já feitos mantêm a taxa da compra/)
  assert.match(source, /ticketFeeCents\(EXAMPLE_PRICE_CENTS, preview\)/)
})

test('admin list shows the retained fee, the fee editor and the box office column', () => {
  const page = read('src/app/admin/campeonatos/page.tsx')
  assert.match(page, /label="Taxas sobre ingressos"/)
  assert.match(page, /formatCurrency\(summary\.platform_fee_retained\)/)
  assert.match(page, /<TicketFeeSettings fee=\{ticketFee\} \/>/)
  assert.match(page, />Bilheteria<\/th>/)
  assert.match(page, /item\.ticketing_enabled \?/)
  const detail = read('src/app/admin/campeonatos/[id]/page.tsx')
  assert.match(detail, /kpis\.ticketing_enabled \?/)
  assert.match(detail, /label="Ingressos"/)
})
