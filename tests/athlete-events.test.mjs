import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const repo = fileURLToPath(new URL('../', import.meta.url))
const moduleDir = join(repo, 'src/modules/athlete-events')
const routeDir = join(repo, 'src/app/eventos')

function sourceFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

const files = [...sourceFiles(moduleDir), ...sourceFiles(routeDir)].map(path => ({
  path: relative(repo, path),
  source: readFileSync(path, 'utf8'),
}))

const read = path => readFileSync(join(repo, path), 'utf8')
const plain = value => JSON.parse(JSON.stringify(value))

const paths = loadTypescriptModule('src/modules/athlete-events/paths.ts')
const errors = loadTypescriptModule('src/modules/athlete-events/errors.ts')
const format = loadTypescriptModule('src/modules/athlete-events/format.ts')
const validation = loadTypescriptModule('src/modules/athlete-events/validation.ts')
const pixPhase = loadTypescriptModule('src/modules/athlete-events/pix-phase.ts')
const showcase = loadTypescriptModule('src/modules/athlete-events/showcase.ts')
const championshipLabels = loadTypescriptModule('src/modules/championships/labels.ts')

const CHAMPIONSHIP_ID = '11111111-1111-4111-8111-111111111111'
const CATEGORY_ID = '22222222-2222-4222-8222-222222222222'

function registration(overrides = {}) {
  return {
    id: overrides.id ?? '33333333-3333-4333-8333-333333333333',
    status: 'confirmed',
    payment_status: 'not_required',
    fee: '0',
    hold_expires_at: null,
    created_at: '2026-12-01T12:00:00Z',
    cancelled_at: null,
    cancel_reason: null,
    registered_by_me: true,
    can_cancel: true,
    category: { id: CATEGORY_ID, name: 'Masculino A', composition: 'double', division: 'male', sport_name: 'Beach Tennis' },
    championship: { id: CHAMPIONSHIP_ID, name: 'Open', status: 'published', starts_at: null, ends_at: null, banner_url: null, arena_id: 'a', arena_name: 'Arena' },
    members: [],
    ...overrides,
  }
}

function commentsIn(path, source) {
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.ES2022, true, kind)
  const found = new Set()
  const visit = node => {
    for (const range of [...(ts.getLeadingCommentRanges(source, node.pos) ?? []), ...(ts.getTrailingCommentRanges(source, node.end) ?? [])]) {
      found.add(source.slice(range.pos, range.end))
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return [...found]
}

test('normalizeEventsPath only accepts same-origin paths under /eventos', () => {
  assert.equal(paths.normalizeEventsPath('/eventos'), '/eventos')
  assert.equal(paths.normalizeEventsPath(`/eventos/${CHAMPIONSHIP_ID}/inscricao?categoria=${CATEGORY_ID}`), `/eventos/${CHAMPIONSHIP_ID}/inscricao?categoria=${CATEGORY_ID}`)
  for (const unsafe of [
    null,
    '',
    'https://evil.example/eventos',
    '//evil.example/eventos',
    '/\\evil.example/eventos',
    '/eventos\\..\\dashboard',
    '/eventosx',
    '/dashboard',
    '/eventos/../dashboard',
    '/eventos/\nfoo',
    'eventos',
    `/eventos/${'a'.repeat(600)}`,
  ]) {
    assert.equal(paths.normalizeEventsPath(unsafe), null, String(unsafe))
  }
  assert.equal(paths.isEventsPath('/eventos/minhas-inscricoes'), true)
  assert.equal(paths.isEventsPath('/dashboard'), false)
})

test('postAuthPath never returns to an auth page or leaves /eventos', () => {
  assert.equal(paths.postAuthPath(null), '/eventos')
  assert.equal(paths.postAuthPath('/dashboard'), '/eventos')
  assert.equal(paths.postAuthPath('/eventos/entrar?next=/eventos/x'), '/eventos')
  assert.equal(paths.postAuthPath('/eventos/cadastro'), '/eventos')
  assert.equal(paths.postAuthPath('/eventos/recuperar-senha'), '/eventos')
  assert.equal(paths.postAuthPath('/eventos/nova-senha'), '/eventos/nova-senha')
  assert.equal(paths.postAuthPath(paths.EVENTS_MY_REGISTRATIONS), paths.EVENTS_MY_REGISTRATIONS)
})

test('auth links carry a sanitized next and notice code', () => {
  const target = paths.registrationPath(CHAMPIONSHIP_ID, CATEGORY_ID)
  assert.equal(target, `/eventos/${CHAMPIONSHIP_ID}/inscricao?categoria=${CATEGORY_ID}`)
  assert.equal(paths.signInPath(), '/eventos/entrar')
  assert.equal(paths.signInPath(null, 'link'), '/eventos/entrar?aviso=link')
  assert.equal(paths.signInPath(target), `/eventos/entrar?next=${encodeURIComponent(target)}`)
  assert.equal(paths.signInPath(target, 'gestor'), `/eventos/entrar?next=${encodeURIComponent(target)}&aviso=gestor`)
  assert.equal(paths.signInPath('https://evil.example'), '/eventos/entrar')
  assert.equal(paths.signUpPath(paths.EVENTS_MY_REGISTRATIONS), `/eventos/cadastro?next=${encodeURIComponent('/eventos/minhas-inscricoes')}`)
  assert.equal(paths.authCallbackPath('/dashboard'), `/auth/callback?next=${encodeURIComponent('/eventos')}`)
  assert.equal(paths.authCallbackPath(paths.EVENTS_NEW_PASSWORD), `/auth/callback?next=${encodeURIComponent('/eventos/nova-senha')}`)
  assert.equal(paths.bracketPath(CHAMPIONSHIP_ID), `/eventos/${CHAMPIONSHIP_ID}/chave`)
  assert.equal(paths.isSignInNotice('gestor'), true)
  assert.equal(paths.isSignInNotice('constructor'), false)
})

test('singleParam and isUuid read route input defensively', () => {
  assert.equal(paths.singleParam(undefined), null)
  assert.equal(paths.singleParam('  '), null)
  assert.equal(paths.singleParam('1'), '1')
  assert.equal(paths.singleParam(['a', 'b']), 'a')
  assert.equal(paths.singleParam([]), null)
  assert.equal(paths.isUuid(CHAMPIONSHIP_ID), true)
  assert.equal(paths.isUuid('not-a-uuid'), false)
  assert.equal(paths.isUuid(null), false)
})

test('error messages prefer the RPC detail key, then the operation code, then a fallback', () => {
  assert.equal(errors.athleteEventsErrorMessage('register', { code: '23514', details: 'sold_out' }), 'As vagas desta categoria se esgotaram.')
  assert.equal(errors.athleteEventsErrorMessage('register', { code: '23505', details: 'already_registered' }), 'Um dos atletas já está inscrito nesta categoria.')
  assert.equal(errors.athleteEventsErrorMessage('cancel', { code: '55000', details: 'paid_registration' }), 'Inscrição paga: solicite o cancelamento à arena.')
  assert.equal(errors.athleteEventsErrorMessage('profile', { code: '42501' }), errors.BACKOFFICE_ACCOUNT_MESSAGE)
  assert.equal(errors.athleteEventsErrorMessage('partner', { code: 'P0002' }), 'Não encontramos um atleta cadastrado com este e-mail.')
  assert.equal(errors.athleteEventsErrorMessage('partner', { code: '22023', details: 'self_partner' }), 'Informe o e-mail do seu parceiro, não o seu.')
  assert.equal(errors.athleteEventsErrorMessage('partner', { code: '22023', details: 'invalid_partners' }), 'Informe o parceiro da inscrição corretamente.')
  assert.equal(errors.athleteEventsErrorMessage('register', { code: '22023', details: 'invalid_partners' }), 'Informe o parceiro da inscrição corretamente.')
  assert.equal(errors.athleteEventsErrorMessage('register', { code: 'XX000', message: 'internal detail' }), 'Não foi possível concluir a inscrição. Tente novamente.')
  assert.equal(errors.athleteEventsErrorMessage('read', null), 'Não foi possível carregar os campeonatos. Tente novamente.')
  assert.equal(errors.athleteEventsErrorMessage('register', { code: 'constructor', details: 'toString' }), 'Não foi possível concluir a inscrição. Tente novamente.')
  const error = new errors.AthleteEventsError('cancel', { code: 'P0002', message: 'raw' })
  assert.equal(error.message, 'Inscrição não encontrada.')
  assert.equal(error.code, 'P0002')
  assert.equal(errors.isNotFound({ code: 'P0002' }), true)
})

test('fee and spot labels', () => {
  assert.equal(format.formatFee('0'), 'Gratuita')
  assert.equal(format.formatFee(null), 'Gratuita')
  assert.equal(format.formatFee('abc'), 'Gratuita')
  assert.match(format.formatFee('80.00'), /R\$\s?80,00/)
  assert.match(format.startingFeeLabel(45.5), /^a partir de R\$\s?45,50$/)
  assert.equal(format.startingFeeLabel(null), 'Gratuito')
  assert.equal(format.startingFeeLabel('0'), 'Gratuito')
  assert.equal(format.categoriesCountLabel(1), '1 categoria')
  assert.equal(format.categoriesCountLabel(3), '3 categorias')
  assert.equal(format.spotsLabel({ capacity: null, occupied: 3 }), '3 inscritos')
  assert.equal(format.spotsLabel({ capacity: 16, occupied: 15 }), '1 vaga restante')
  assert.equal(format.spotsLabel({ capacity: 16, occupied: 20 }), '0 vagas restantes')
  assert.equal(format.ageRangeLabel(18, 40), '18 a 40 anos')
  assert.equal(format.ageRangeLabel(null, null), null)
})

function listItem(overrides = {}) {
  return {
    id: overrides.id ?? CHAMPIONSHIP_ID,
    name: 'Copa de Verão',
    status: 'published',
    banner_url: null,
    starts_at: '2026-12-12T12:00:00Z',
    ends_at: '2026-12-13T21:00:00Z',
    registration_state: 'open',
    sports: ['Beach Tennis'],
    min_fee: '0',
    min_paid_fee: null,
    categories_count: 2,
    arena: { id: 'arena', name: 'Arena Sol', neighborhood: 'Centro', city: 'Florianópolis', uf: 'SC' },
    ...overrides,
  }
}

test('mixed free and paid categories show the cheapest paid fee, never "Gratuito"', () => {
  const mixed = listItem({ min_fee: '0', min_paid_fee: '60.00' })
  assert.match(format.startingFeeLabel(mixed.min_paid_fee), /^a partir de R\$\s?60,00$/)
  assert.equal(format.startingFeeLabel(listItem().min_paid_fee), 'Gratuito')
})

test('card place and period follow the prototype', () => {
  assert.equal(format.arenaPlaceLabel(listItem().arena), 'Arena Sol · Florianópolis/SC')
  assert.equal(format.arenaPlaceLabel({ name: 'Arena Sol', neighborhood: 'Centro', city: null, uf: null }), 'Arena Sol · Centro')
  assert.equal(format.arenaPlaceLabel({ name: 'Arena Sol', city: null, uf: null, neighborhood: null }), 'Arena Sol')
  assert.equal(format.formatShortPeriod('2026-12-12T12:00:00Z', '2026-12-13T21:00:00Z'), '12 dez – 13 dez')
  assert.equal(format.formatShortPeriod('2026-12-12T12:00:00Z', null), '12 dez')
  assert.equal(format.formatShortPeriod('2026-12-31T12:00:00Z', '2027-01-02T12:00:00Z'), '31 dez 2026 – 2 jan 2027')
  assert.equal(format.formatShortPeriod(null, null), 'Data a definir')
  assert.equal(format.localDay('2026-12-13T02:30:00Z'), '2026-12-12')
})

test('championship situation mirrors the prototype badge', () => {
  const now = Date.parse('2026-12-06T12:00:00Z')
  const situation = item => championshipLabels.championshipSituation(item, now)
  assert.equal(situation(listItem()), 'open')
  assert.equal(situation(listItem({ registration_state: 'sold_out' })), 'sold_out')
  assert.equal(situation(listItem({ registration_state: 'closed' })), 'closed')
  assert.equal(situation(listItem({ registration_state: 'soon' })), 'published')
  assert.equal(situation(listItem({ starts_at: '2026-12-06T11:00:00Z' })), 'in_progress')
  assert.equal(situation(listItem({ status: 'in_progress' })), 'in_progress')
  assert.equal(situation(listItem({ status: 'finished' })), 'finished')
  assert.equal(situation(listItem({ status: 'draft' })), 'draft')
  assert.equal(championshipLabels.SITUATION_LABEL.finished, 'Concluído')
  assert.equal(championshipLabels.SITUATION_LABEL.closed, 'Inscrições encerradas')
})

test('showcase filters by text, sport, city and São Paulo calendar windows', () => {
  const today = '2026-12-09'
  const filters = overrides => ({ ...plain(showcase.EMPTY_SHOWCASE_FILTERS), ...overrides })
  const item = listItem()
  assert.equal(showcase.matchesShowcase(item, filters({ query: 'florianopolis' }), today), true)
  assert.equal(showcase.matchesShowcase(item, filters({ query: 'COPA de verao' }), today), true)
  assert.equal(showcase.matchesShowcase(item, filters({ query: 'squash' }), today), false)
  assert.equal(showcase.matchesShowcase(item, filters({ sport: 'Beach Tennis' }), today), true)
  assert.equal(showcase.matchesShowcase(item, filters({ sport: 'Vôlei' }), today), false)
  assert.equal(showcase.matchesShowcase(item, filters({ city: 'Florianópolis/SC' }), today), true)
  assert.equal(showcase.matchesShowcase(item, filters({ city: 'Joinville/SC' }), today), false)
  assert.equal(showcase.matchesShowcase(item, filters({ period: 'fim_de_semana' }), today), true)
  assert.equal(showcase.matchesShowcase(item, filters({ period: 'semana' }), today), true)
  assert.equal(showcase.matchesShowcase(listItem({ starts_at: '2026-12-20T12:00:00Z', ends_at: null }), filters({ period: 'semana' }), today), false)
  assert.equal(showcase.matchesShowcase(listItem({ starts_at: '2026-12-20T12:00:00Z', ends_at: null }), filters({ period: 'mes' }), today), true)
  assert.equal(showcase.matchesShowcase(listItem({ starts_at: null, ends_at: null }), filters({ period: 'mes' }), today), false)
  assert.equal(showcase.matchesShowcase(listItem({ starts_at: '2026-12-01T12:00:00Z', ends_at: '2026-12-10T12:00:00Z' }), filters({ period: 'semana' }), today), true)
  assert.equal(showcase.matchesShowcase(listItem({ starts_at: '2026-12-14T02:30:00Z', ends_at: null }), filters({ period: 'fim_de_semana' }), today), true)
  assert.equal(showcase.hasShowcaseFilters(filters({})), false)
  assert.equal(showcase.hasShowcaseFilters(filters({ query: '   ' })), false)
  assert.equal(showcase.hasShowcaseFilters(filters({ period: 'mes' })), true)
})

test('weekend window covers the current weekend on Saturday and Sunday', () => {
  assert.equal(showcase.weekendStart('2026-12-09'), '2026-12-12')
  assert.equal(showcase.weekendStart('2026-12-12'), '2026-12-12')
  assert.equal(showcase.weekendStart('2026-12-13'), '2026-12-12')
  assert.equal(showcase.weekendStart('2026-12-14'), '2026-12-19')
  assert.equal(showcase.addDays('2026-12-31', 1), '2027-01-01')
})

test('showcase splits happening, upcoming and recent results', () => {
  const now = Date.parse('2026-12-06T12:00:00Z')
  const items = [
    listItem({ id: 'later', starts_at: '2026-12-20T12:00:00Z' }),
    listItem({ id: 'live', starts_at: '2026-12-06T10:00:00Z' }),
    listItem({ id: 'soon', starts_at: '2026-12-10T12:00:00Z' }),
    listItem({ id: 'old', status: 'finished', starts_at: '2026-11-01T12:00:00Z', ends_at: '2026-11-02T12:00:00Z' }),
    listItem({ id: 'recent', status: 'finished', starts_at: '2026-11-20T12:00:00Z', ends_at: '2026-11-21T12:00:00Z' }),
    listItem({ id: 'running', status: 'in_progress', starts_at: '2026-12-05T12:00:00Z' }),
  ]
  const split = showcase.splitShowcase(items, now)
  assert.deepEqual(plain(split.happening.map(item => item.id)), ['running', 'live'])
  assert.deepEqual(plain(split.upcoming.map(item => item.id)), ['soon', 'later'])
  assert.deepEqual(plain(split.finished.map(item => item.id)), ['recent', 'old'])
  assert.deepEqual(plain(showcase.showcaseCities([listItem(), listItem({ arena: { name: 'B', city: 'Blumenau', uf: 'SC' } }), listItem({ arena: { name: 'C', city: null } })])), ['Blumenau/SC', 'Florianópolis/SC'])
})

test('a pending registration stays active only while its hold lasts', () => {
  const now = Date.parse('2026-12-05T12:00:00Z')
  assert.equal(format.isActiveRegistration(registration(), now), true)
  assert.equal(format.isActiveRegistration(registration({ status: 'pending_payment', hold_expires_at: '2026-12-05T13:00:00Z' }), now), true)
  assert.equal(format.isActiveRegistration(registration({ status: 'pending_payment', hold_expires_at: '2026-12-05T11:00:00Z' }), now), false)
  assert.equal(format.isActiveRegistration(registration({ status: 'pending_payment', hold_expires_at: null }), now), true)
  assert.equal(format.isActiveRegistration(registration({ status: 'cancelled' }), now), false)

  const other = '44444444-4444-4444-8444-444444444444'
  const list = [
    registration({ id: 'a' }),
    registration({ id: 'b', status: 'pending_payment', hold_expires_at: '2026-12-05T11:00:00Z', category: { ...registration().category, id: other } }),
    registration({ id: 'c', championship: { ...registration().championship, id: other } }),
  ]
  assert.deepEqual([...format.activeCategoryIds(format.registrationsForChampionship(list, CHAMPIONSHIP_ID), now)], [CATEGORY_ID])

  const split = format.splitRegistrations(
    [
      registration({ id: 'active' }),
      registration({ id: 'finished', championship: { ...registration().championship, status: 'finished' } }),
      registration({ id: 'cancelled', status: 'cancelled' }),
    ],
    now,
  )
  assert.deepEqual(plain(split.active.map(item => item.id)), ['active'])
  assert.deepEqual(plain(split.past.map(item => item.id)), ['finished', 'cancelled'])
})

test('bannerStyle only renders http(s) images and escapes the URL', () => {
  assert.equal(format.bannerStyle(null), undefined)
  assert.equal(format.bannerStyle('javascript:alert(1)'), undefined)
  assert.equal(format.bannerStyle('data:image/png;base64,AAAA'), undefined)
  assert.equal(format.bannerStyle('not a url'), undefined)
  assert.deepEqual(plain(format.bannerStyle('https://cdn.example/banner.png')), { backgroundImage: 'url("https://cdn.example/banner.png")' })
  const quoted = format.bannerStyle('https://cdn.example/a").png')
  assert.ok(!quoted.backgroundImage.slice(5, -2).includes('")'))
  assert.equal(format.arenaAddress({ address: 'Rua A', number: '10', complement: null, neighborhood: 'Centro' }), 'Rua A, 10 · Centro')
  assert.equal(format.arenaAddress({ address: null, neighborhood: null }), null)
  assert.equal(format.memberNames([{ name: 'Ana' }, { name: 'Bia' }]), 'Ana e Bia')
})

test('athlete sign-up validation gates every required field', () => {
  const valid = {
    firstName: 'Ana',
    lastName: 'Souza',
    cpf: '529.982.247-25',
    email: ' Ana@Example.com ',
    password: 'Senha!Forte123',
    acceptedTerms: true,
    next: null,
  }
  assert.equal(validation.validateAthleteSignUp(valid), null)
  assert.equal(validation.validateAthleteSignUp({ ...valid, firstName: ' ' }), 'Informe seu nome.')
  assert.equal(validation.validateAthleteSignUp({ ...valid, lastName: '' }), 'Informe seu sobrenome.')
  assert.equal(validation.validateAthleteSignUp({ ...valid, cpf: '111.111.111-11' }), 'Informe um CPF válido.')
  assert.equal(validation.validateAthleteSignUp({ ...valid, email: 'ana@' }), 'Informe um e-mail válido.')
  assert.notEqual(validation.validateAthleteSignUp({ ...valid, password: 'curta' }), null)
  assert.match(validation.validateAthleteSignUp({ ...valid, acceptedTerms: false }), /aceite os Termos/)
  assert.equal(validation.normalizeSignUpEmail(' Ana@Example.com '), 'ana@example.com')
  assert.equal(validation.validatePartnerEmail('parceiro@example.com'), null)
  assert.equal(validation.validatePartnerEmail('parceiro'), 'Informe um e-mail válido.')
  assert.equal(validation.validateNewPassword('Senha!Forte123', 'Senha!Forte124'), 'As senhas não conferem.')
  assert.equal(validation.validateNewPassword('Senha!Forte123', 'Senha!Forte123'), null)
})

function loadCallback({ verifyError = null, profile = { success: true, athleteId: 'x' } } = {}) {
  const calls = { signOut: 0, verify: [], exchange: [], logs: [] }
  const supabase = {
    auth: {
      verifyOtp: async args => {
        calls.verify.push(args)
        return { error: verifyError }
      },
      exchangeCodeForSession: async code => {
        calls.exchange.push(code)
        return { error: verifyError }
      },
      signOut: async () => {
        calls.signOut += 1
      },
    },
  }
  const callback = loadTypescriptModule('src/modules/athlete-events/callback.ts', {
    'server-only': {},
    'next/server': { NextResponse: { redirect: url => ({ location: url.toString() }) } },
    '@/lib/supabase/server': { createSupabaseServerClient: async () => supabase },
    './server': { ensureAthleteProfile: async () => profile },
  })
  const observation = { log: (...args) => calls.logs.push(args) }
  const run = (query, next) => callback.completeAthleteEventsCallback(new URL(`https://arena.test/auth/callback?${query}`), next, observation)
  return { run, calls }
}

const location = response => new URL(response.location).pathname + new URL(response.location).search

test('callback signs the athlete in and returns to the sanitized next path', async () => {
  const { run, calls } = loadCallback()
  const target = paths.registrationPath(CHAMPIONSHIP_ID, CATEGORY_ID)
  assert.equal(location(await run('token_hash=abc&type=signup', target)), target)
  assert.deepEqual(plain(calls.verify), [{ token_hash: 'abc', type: 'signup' }])
  assert.equal(location(await run('code=xyz', '/eventos/entrar')), '/eventos')
  assert.deepEqual(calls.exchange, ['xyz'])
})

test('callback failures land on the right page with a notice code', async () => {
  const target = paths.EVENTS_MY_REGISTRATIONS
  const missing = loadCallback()
  assert.equal(location(await missing.run('', target)), paths.signInPath(target, 'link'))

  const providerError = loadCallback()
  assert.equal(location(await providerError.run('error=access_denied&error_description=expired', target)), paths.signInPath(target, 'link'))
  assert.equal(providerError.calls.verify.length + providerError.calls.exchange.length, 0)

  const recoveryFailed = loadCallback({ verifyError: new Error('expired') })
  assert.equal(location(await recoveryFailed.run('code=abc', paths.EVENTS_NEW_PASSWORD)), '/eventos/recuperar-senha?aviso=link')

  const recovery = loadCallback({ profile: { success: false, code: '42501' } })
  assert.equal(location(await recovery.run('code=abc', paths.EVENTS_NEW_PASSWORD)), '/eventos/nova-senha')
  assert.equal(recovery.calls.signOut, 0)

  const backoffice = loadCallback({ profile: { success: false, code: '42501' } })
  assert.equal(location(await backoffice.run('code=abc', target)), paths.signInPath(target, 'gestor'))
  assert.equal(backoffice.calls.signOut, 1)

  const unprovisioned = loadCallback({ profile: { success: false, code: 'P0002' } })
  assert.equal(location(await unprovisioned.run('code=abc', target)), paths.signInPath(target, 'perfil'))
  assert.equal(unprovisioned.calls.signOut, 1)
})

test('athlete area covers every expected route', () => {
  const present = files.map(file => file.path)
  for (const expected of [
    'src/app/eventos/layout.tsx',
    'src/app/eventos/page.tsx',
    'src/app/eventos/[id]/page.tsx',
    'src/app/eventos/[id]/inscricao/page.tsx',
    'src/app/eventos/[id]/chave/page.tsx',
    'src/app/eventos/minhas-inscricoes/page.tsx',
    'src/app/eventos/entrar/page.tsx',
    'src/app/eventos/cadastro/page.tsx',
    'src/app/eventos/recuperar-senha/page.tsx',
    'src/app/eventos/nova-senha/page.tsx',
    'src/app/eventos/inscricoes/[id]/pagamento/page.tsx',
  ]) {
    assert.ok(present.includes(expected), `${expected} is missing`)
  }
})

test('athlete area reaches championship data only through RPCs', () => {
  for (const file of files) {
    assert.doesNotMatch(file.source, /\.from\(/, `${file.path} queries a table directly`)
    assert.doesNotMatch(file.source, /\b(insert|update|upsert|delete)\s*\(/i, `${file.path} writes a table directly`)
  }
})

test('service role access stays confined to the sign-up pre-check', () => {
  const users = files.filter(file => /getSupabaseAdmin/.test(file.source)).map(file => file.path)
  assert.deepEqual(users, ['src/modules/athlete-events/actions.ts'])
  for (const path of ['src/modules/athlete-events/server.ts', 'src/modules/athlete-events/callback.ts']) {
    assert.match(read(path), /^import 'server-only'/, `${path} must be server-only`)
  }
})

test('athlete server actions export only async functions', () => {
  const source = read('src/modules/athlete-events/actions.ts')
  assert.match(source, /^'use server'/)
  const file = ts.createSourceFile('actions.ts', source, ts.ScriptTarget.ES2022, true)
  for (const statement of file.statements) {
    const exported = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)
    if (ts.isExportDeclaration(statement) || ts.isExportAssignment(statement)) assert.fail(`unexpected re-export: ${statement.getText()}`)
    if (!exported || ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) continue
    assert.ok(ts.isFunctionDeclaration(statement), `non-function export: ${statement.getText().split('\n')[0]}`)
    assert.ok(statement.modifiers.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword), `${statement.name?.text} must be async`)
  }
})

test('auth callback route delegates /eventos destinations to the athlete flow', () => {
  const source = read('src/app/auth/callback/route.ts')
  assert.match(source, /import \{ completeAthleteEventsCallback \} from "@\/modules\/athlete-events\/callback"/)
  assert.match(source, /if \(isEventsPath\(requestedNext\)\) \{/)
  assert.ok(source.indexOf('isEventsPath(requestedNext)') < source.indexOf('exchangeCodeForSession'), 'athlete branch must run before the backoffice exchange')
})

test('athlete area pages gate registration on the athlete session', () => {
  assert.match(read('src/app/eventos/[id]/inscricao/page.tsx'), /if \(!athlete\) redirect\(signInPath\(registrationPath\(id, categoryId\)\)\)/)
  assert.match(read('src/app/eventos/minhas-inscricoes/page.tsx'), /if \(!athlete\) redirect\(signInPath\(EVENTS_MY_REGISTRATIONS\)\)/)
  assert.match(read('src/app/eventos/inscricoes/[id]/pagamento/page.tsx'), /if \(!athlete\) redirect\(signInPath\(paymentPath\(id\)\)\)/)
  assert.match(read('src/modules/athlete-events/components/CategoryCard.tsx'), /acceptsRegistrations && category\.registration_state === 'open' && !registered/)
})

test('athlete area source has no comments', () => {
  for (const file of files) {
    assert.deepEqual(commentsIn(file.path, file.source), [], `${file.path} has comments`)
  }
})

test('payment path and Pix error messages', () => {
  assert.equal(paths.paymentPath(CHAMPIONSHIP_ID), `/eventos/inscricoes/${CHAMPIONSHIP_ID}/pagamento`)
  assert.equal(paths.isEventsPath(paths.paymentPath(CHAMPIONSHIP_ID)), true)
  assert.equal(errors.pixErrorMessage('hold_expired'), 'O prazo de pagamento desta inscrição terminou e a vaga foi liberada.')
  assert.equal(errors.pixErrorMessage('pix_unavailable'), 'O pagamento por Pix não está disponível para esta inscrição. Pague na arena.')
  assert.equal(errors.pixErrorMessage('asaas_secret_leak'), 'Não foi possível gerar o Pix agora. Tente novamente em instantes.')
  assert.equal(errors.pixErrorMessage('constructor'), 'Não foi possível gerar o Pix agora. Tente novamente em instantes.')
  assert.equal(errors.pixErrorMessage(null), 'Não foi possível gerar o Pix agora. Tente novamente em instantes.')
  assert.equal(errors.isPixRetryCode('billing_customer_pending'), true)
  assert.equal(errors.isPixRetryCode('already_paid'), false)
  assert.equal(errors.isPixRetryCode(undefined), false)
})

test('Pix screen offers a retry only while an uncertain attempt is still open', () => {
  const now = Date.parse('2026-12-05T15:00:00Z')
  const open = '2026-12-05T15:10:00Z'
  const closed = '2026-12-05T14:59:59Z'
  const view = (status, payment) => ({
    registration: { status, pix_available: true },
    payment: payment ? { pix_payload: null, ...payment } : null,
  })
  const phase = (status, payment) => pixPhase.pixPhaseOf(view(status, payment), now)
  assert.equal(phase('pending_payment', { status: 'retryable', pix_expires_at: open }), 'retry')
  assert.equal(phase('pending_payment', { status: 'retryable', pix_expires_at: open, pix_payload: 'pix' }), 'retry')
  assert.equal(phase('pending_payment', { status: 'retryable', pix_expires_at: closed }), 'choose')
  assert.equal(phase('pending_payment', { status: 'creating', pix_expires_at: open }), 'generating')
  assert.equal(phase('pending_payment', { status: 'pending', pix_expires_at: open }), 'generating')
  assert.equal(phase('pending_payment', { status: 'pending', pix_expires_at: open, pix_payload: 'pix' }), 'qr')
  assert.equal(phase('pending_payment', { status: 'pending', pix_expires_at: closed, pix_payload: 'pix' }), 'choose')
  assert.equal(phase('pending_payment', { status: 'failed', pix_expires_at: open }), 'choose')
  assert.equal(phase('pending_payment', null), 'choose')
  assert.equal(pixPhase.pixPhaseOf({ registration: { status: 'pending_payment', pix_available: false }, payment: null }, now), 'unavailable')
  assert.equal(phase('expired', { status: 'retryable', pix_expires_at: open }), 'expired')
  assert.equal(phase('confirmed', { status: 'retryable', pix_expires_at: open }), 'confirmed')
  assert.equal(phase('cancelled', { status: 'retryable', pix_expires_at: open }), 'cancelled')
  assert.deepEqual([...pixPhase.OPEN_CHARGE_PHASES].sort(), ['generating', 'qr'])
  assert.deepEqual([...pixPhase.POLLING_PHASES].sort(), ['generating', 'qr', 'retry'])
})

test('Pix payment goes through the Edge function with the athlete session and keys outcomes on the registration', () => {
  const actions = read('src/modules/athlete-events/actions.ts')
  assert.match(actions, /invokeChampionshipPix<[^>]+>\(\{\s*action,\s*registrationId/)
  assert.match(actions, /export async function createRegistrationPixAction\(registrationId: string\) \{\s*return runPixAction\('create_registration_pix', 'create', registrationId\)/)
  assert.match(actions, /export async function refreshRegistrationPixAction\(registrationId: string\) \{\s*return runPixAction\('refresh_registration_pix', 'status', registrationId\)/)
  const edge = read('src/modules/championships/pix-edge.ts')
  assert.match(edge, /^import 'server-only'/)
  assert.match(edge, /createSupabaseServerClient\(\)/)
  assert.match(edge, /functions\.invoke<unknown>\('championship-pix-payment'/)
  assert.doesNotMatch(edge, /getSupabaseAdmin|SERVICE_ROLE/)
  const pix = read('src/modules/athlete-events/components/PixPayment.tsx')
  assert.doesNotMatch(pix, /payment\.status === 'failed'/)
  assert.doesNotMatch(read('src/modules/athlete-events/pix-phase.ts'), /payment\.status === 'failed'/)
  assert.match(pix, /src=\{`data:image\/png;base64,/)
  assert.match(pix, /const shownPhase = latest\?\.success \? pixPhaseOf\(latest\.data, Date\.now\(\)\) : phase\s*if \(OPEN_CHARGE_PHASES\.has\(shownPhase\)\) return\s*setFailure\(\{ phase: shownPhase,/)
  assert.match(pix, /const error = failure\?\.phase === phase \? failure\.message : null/)
  assert.match(pix, /const polling = POLLING_PHASES\.has\(phase\)/)
  assert.match(pix, /phase === 'retry' \? \([\s\S]*?onClick=\{generate\} disabled=\{creating\}[\s\S]*?Tentar de novo[\s\S]*?\) : phase === 'generating'/)
  const form = read('src/modules/athlete-events/components/RegistrationForm.tsx')
  assert.match(form, /result\.data\.status === 'pending_payment' && result\.data\.pix_available\) \{\s*router\.push\(paymentPath\(result\.data\.id\)\)/)
})

test('a notification links only to targets the database still resolves', () => {
  const championship = '11111111-1111-4111-8111-111111111111'
  const category = '22222222-2222-4222-8222-222222222222'
  const notice = (type, championship_id, category_id) => ({ type, championship_id, category_id })
  assert.equal(paths.notificationPath(notice('championship_draw_published', championship, category)), paths.bracketPath(championship, category))
  assert.equal(paths.notificationPath(notice('championship_draw_published', championship, null)), paths.championshipPath(championship))
  assert.equal(paths.notificationPath(notice('championship_registration_confirmed', championship, category)), paths.championshipPath(championship))
  assert.equal(paths.notificationPath(notice('championship_cancelled', null, null)), null)
  assert.equal(paths.notificationPath(notice('championship_draw_published', null, category)), null)
})

test('registration and payment chips follow the prototype wording and every status has a tone', () => {
  assert.equal(championshipLabels.REGISTRATION_STATUS_LABEL.pending_payment, 'Pendente')
  assert.equal(championshipLabels.PAYMENT_STATUS_LABEL.pending, 'Aguardando pagamento')
  assert.equal(championshipLabels.PAYMENT_STATUS_LABEL.not_required, 'Gratuita')
  assert.equal(championshipLabels.PAYMENT_STATUS_LABEL.refunded, 'Reembolsado')
  assert.deepEqual(
    Object.keys(championshipLabels.PAYMENT_STATUS_TONE).sort(),
    Object.keys(championshipLabels.PAYMENT_STATUS_LABEL).sort(),
  )
  assert.deepEqual(
    Object.keys(championshipLabels.REGISTRATION_STATUS_TONE).sort(),
    Object.keys(championshipLabels.REGISTRATION_STATUS_LABEL).sort(),
  )
})

test('my registrations page loads notices beside registrations and keeps working when notices fail', () => {
  const page = read('src/app/eventos/minhas-inscricoes/page.tsx')
  assert.match(page, /Promise\.all\(\[\s*loadOrError<MyRegistration\[\]>\(listMyRegistrations, \[\]\),\s*loadOrError<ChampionshipNotificationList \| null>\(\(\) => listMyNotifications\(NOTIFICATIONS_SHOWN\), null\),/)
  assert.match(page, /if \(!athlete\) redirect\(signInPath\(EVENTS_MY_REGISTRATIONS\)\)/)
  const panel = read('src/modules/athlete-events/components/NotificationsPanel.tsx')
  assert.match(panel, /markNotificationsReadAction\(null\)/)
  assert.match(panel, /const href = notificationPath\(notification\)/)
  const actions = read('src/modules/athlete-events/actions.ts')
  assert.match(actions, /notificationIds\.length === 0 \|\| notificationIds\.length > 50 \|\| !notificationIds\.every\(isUuid\)/)
})

test('public detail sidebar summarizes fee, state and registration window across categories', () => {
  const category = (overrides = {}) => ({
    id: 'c1',
    fee: '0',
    sport_name: 'Beach Tennis',
    registration_state: 'open',
    registration_opens_at: '2026-12-01T12:00:00Z',
    registration_closes_at: '2027-01-10T23:59:00Z',
    ...overrides,
  })
  assert.equal(format.championshipFeeLabel([category()]), 'Gratuita')
  assert.match(format.championshipFeeLabel([category({ fee: '80.00' })]), /^R\$\s?80,00$/)
  assert.match(format.championshipFeeLabel([category({ fee: '0' }), category({ id: 'c2', fee: '120.00' }), category({ id: 'c3', fee: '80' })]), /^a partir de R\$\s?80,00$/)

  assert.equal(format.championshipRegistrationState([category({ registration_state: 'closed' }), category({ registration_state: 'soon' })]), 'soon')
  assert.equal(format.championshipRegistrationState([category({ registration_state: 'sold_out' }), category({ registration_state: 'open' })]), 'open')
  assert.equal(format.championshipRegistrationState([category({ registration_state: 'archived' })]), 'closed')
  assert.equal(format.championshipRegistrationState([]), 'closed')

  assert.equal(
    format.registrationWindowLabel([
      category({ registration_opens_at: '2026-12-05T12:00:00Z', registration_closes_at: '2027-01-20T02:00:00Z' }),
      category({ id: 'c2', registration_opens_at: '2026-12-01T12:00:00Z', registration_closes_at: '2027-01-10T12:00:00Z' }),
      category({ id: 'c3', registration_state: 'closed', registration_opens_at: '2026-11-01T12:00:00Z', registration_closes_at: '2027-02-01T12:00:00Z' }),
    ]),
    '01/12/2026 a 19/01/2027',
  )
  assert.equal(format.registrationWindowLabel([category({ registration_opens_at: null })]), 'até 10/01/2027')
  assert.equal(format.registrationWindowLabel([category({ registration_state: 'closed' })]), null)

  assert.deepEqual(plain(format.championshipSports([category(), category({ id: 'c2' }), category({ id: 'c3', sport_name: 'Vôlei' }), category({ id: 'c4', sport_name: null })])), ['Beach Tennis', 'Vôlei'])
  assert.deepEqual(
    plain(format.openCategoryIds([category(), category({ id: 'c2' }), category({ id: 'c3', registration_state: 'sold_out' })], new Set(['c1']))),
    ['c2'],
  )
})

test('public detail dates and map link stay in São Paulo time and encode the address', () => {
  assert.equal(format.formatWeekdayDate('2026-09-26T13:00:00Z'), 'Sábado, 26 de setembro')
  assert.equal(format.formatWeekdayDate('2026-09-27T02:30:00Z'), 'Sábado, 26 de setembro')
  assert.equal(format.formatWeekdayDate(null), null)
  assert.equal(format.formatWeekdayDate('not-a-date'), null)
  assert.equal(format.mapsSearchUrl(['Arena Sol', ' ', null, 'Rua A, 10 & B']), 'https://www.google.com/maps/search/?api=1&query=Arena%20Sol%2C%20Rua%20A%2C%2010%20%26%20B')
  assert.equal(format.mapsSearchUrl([null, '']), null)
})
