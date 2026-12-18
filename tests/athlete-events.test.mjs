import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const repo = fileURLToPath(new URL('../', import.meta.url))
const moduleDir = join(repo, 'src/modules/athlete-events')
const routeDir = join(repo, 'src/app/eventos')
const arenaRouteDir = join(repo, 'src/app/arena')

function sourceFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

const files = [...sourceFiles(moduleDir), ...sourceFiles(routeDir), ...sourceFiles(arenaRouteDir)].map(path => ({
  path: relative(repo, path),
  source: readFileSync(path, 'utf8'),
}))

const read = path => readFileSync(join(repo, path), 'utf8')
const plain = value => JSON.parse(JSON.stringify(value))

const paths = loadTypescriptModule('src/modules/athlete-events/paths.ts')
const metadata = loadTypescriptModule('src/modules/athlete-events/metadata.ts')
const errors = loadTypescriptModule('src/modules/athlete-events/errors.ts')
const format = loadTypescriptModule('src/modules/athlete-events/format.ts')
const validation = loadTypescriptModule('src/modules/athlete-events/validation.ts')
const paymentPhase = loadTypescriptModule('src/modules/athlete-events/payment-phase.ts')
const showcase = loadTypescriptModule('src/modules/athlete-events/showcase.ts')
const championshipLabels = loadTypescriptModule('src/modules/championships/labels.ts')
const championshipPayments = loadTypescriptModule('src/modules/championships/payments.ts')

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

test('normalizeEventsPath only accepts same-origin paths under /eventos and the arena pages', () => {
  assert.equal(paths.normalizeEventsPath('/eventos'), '/eventos')
  assert.equal(paths.normalizeEventsPath(`/arena/arena-sol/evento/${CHAMPIONSHIP_ID}?x=1#ingressos`), `/arena/arena-sol/evento/${CHAMPIONSHIP_ID}?x=1#ingressos`)
  assert.equal(paths.normalizeEventsPath('/arena/arena-sol'), '/arena/arena-sol')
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
    '/arena',
    '/arenas/x',
    '/arena/../dashboard',
    '//evil.example/arena/x',
    '/eventos/\nfoo',
    'eventos',
    `/eventos/${'a'.repeat(600)}`,
  ]) {
    assert.equal(paths.normalizeEventsPath(unsafe), null, String(unsafe))
  }
  assert.equal(paths.isEventsPath('/eventos/minhas-inscricoes'), true)
  assert.equal(paths.isEventsPath('/dashboard'), false)
})

test('a championship links to its arena address when the arena has one, and to /eventos otherwise', () => {
  assert.equal(paths.arenaPath('arena-sol'), '/arena/arena-sol')
  assert.equal(paths.arenaChampionshipPath('arena-sol', CHAMPIONSHIP_ID), `/arena/arena-sol/evento/${CHAMPIONSHIP_ID}`)
  assert.equal(paths.publicChampionshipPath({ id: CHAMPIONSHIP_ID, arena: { slug: 'arena-sol' } }), `/arena/arena-sol/evento/${CHAMPIONSHIP_ID}`)
  assert.equal(paths.publicChampionshipPath({ id: CHAMPIONSHIP_ID, arena: { slug: null } }), `/eventos/${CHAMPIONSHIP_ID}`)
  assert.equal(paths.publicChampionshipPath({ id: CHAMPIONSHIP_ID, arena: {} }), `/eventos/${CHAMPIONSHIP_ID}`)
  assert.equal(paths.requestedChampionshipPath({ id: CHAMPIONSHIP_ID }), `/eventos/${CHAMPIONSHIP_ID}`)
  assert.equal(paths.requestedChampionshipPath({ id: CHAMPIONSHIP_ID, slug: 'Arena-Sol' }), `/arena/Arena-Sol/evento/${CHAMPIONSHIP_ID}`)
})

test('the arena address accepts only the slug the database generates', () => {
  for (const slug of ['arena', 'arena-sol', 'arena-sol-2', '9-de-julho', 'a'.repeat(60)]) assert.equal(paths.isArenaSlug(slug), true, slug)
  for (const slug of ['', 'Arena-Sol', '-arena', 'arena-', 'arena--sol', 'arena_sol', 'arena sol', 'açaí', 'a'.repeat(81), null, 7]) {
    assert.equal(paths.isArenaSlug(slug), false, String(slug))
  }
})

test('the redirect to the canonical address keeps the query string', () => {
  assert.equal(paths.withSearchParams('/arena/x/evento/1', {}), '/arena/x/evento/1')
  assert.equal(paths.withSearchParams('/arena/x/evento/1', { a: '1', b: ['2', '3'], c: undefined }), '/arena/x/evento/1?a=1&b=2&b=3')
  assert.equal(paths.withSearchParams('/arena/x/evento/1', { q: 'a b&c' }), '/arena/x/evento/1?q=a+b%26c')
})

test('the championship page redirects to the canonical address before rendering, and the arena routes reuse the event page', () => {
  const page = read('src/app/eventos/[id]/page.tsx')
  assert.match(page, /const canonicalPath = publicChampionshipPath\(championship\)\n\s+if \(requestedChampionshipPath\(requested\) !== canonicalPath\) redirect\(withSearchParams\(canonicalPath, await searchParams\)\)/)
  assert.ok(page.indexOf('redirect(withSearchParams') < page.indexOf('await loadViewer('))
  assert.equal(read('src/app/arena/[slug]/evento/[id]/page.tsx').trim(), "export { default, generateMetadata } from '../../../../eventos/[id]/page'")
  assert.equal(read('src/app/arena/layout.tsx').trim(), "export { default, metadata } from '../eventos/layout'")
  assert.match(read('src/modules/athlete-events/components/ChampionshipCard.tsx'), /href=\{publicChampionshipPath\(championship\)\}/)
  assert.match(page, /championshipHref=\{canonicalPath\}/)
  assert.match(read('src/modules/athlete-events/components/TicketPurchase.tsx'), /signInPath\(`\$\{championshipHref\}#ingressos`\)/)
})

test('the arena page reads its championships through the arena RPC and redirects to the lowercase slug', () => {
  const page = read('src/app/arena/[slug]/page.tsx')
  assert.match(page, /getPublicArenaChampionships\(slug, \{ limit: PAGE_SIZE, offset: 0 \}\)/)
  assert.match(page, /if \(!page\) notFound\(\)\n\s+if \(slug !== page\.arena\.slug\) redirect\(arenaPath\(page\.arena\.slug\)\)/)
  assert.match(read('src/modules/athlete-events/server.ts'), /athleteRpc\('read', 'get_public_arena_championships', \{ p_slug: slug, p_limit: page\.limit \?\? 50, p_offset: page\.offset \?\? 0 \}\)/)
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

test('the public page links to a category bracket only when it was drawn and the event is not cancelled', () => {
  const statuses = ['draft', 'published', 'in_progress', 'finished', 'cancelled']
  const linked = drawStatus => statuses.filter(status => paths.publicBracketVisible(status, { draw_status: drawStatus }))
  assert.deepEqual(linked('pending'), [])
  assert.deepEqual(linked('drawn'), ['published', 'in_progress', 'finished'])
  assert.deepEqual(linked('completed'), ['published', 'in_progress', 'finished'])
})

test('my registrations link to the bracket only when the database says the category bracket is visible', () => {
  const registration = bracketVisible => ({
    championship: { id: CHAMPIONSHIP_ID, status: 'in_progress' },
    category: { id: CATEGORY_ID, draw_status: 'drawn', bracket_visible: bracketVisible },
  })
  assert.equal(paths.registrationBracketPath(registration(true)), paths.bracketPath(CHAMPIONSHIP_ID, CATEGORY_ID))
  for (const value of [false, undefined, null, 'true', 1]) {
    assert.equal(paths.registrationBracketPath(registration(value)), null, `bracket_visible ${String(value)}`)
  }
  assert.equal('registrationBracketLinkVisible' in paths, false)
})

test('the bracket page of a cancelled championship answers with a notice before any draw text or bracket read', () => {
  const page = read('src/app/eventos/[id]/chave/page.tsx')
  const start = page.indexOf("if (championship.status === 'cancelled') {")
  const end = page.indexOf('const requestedCategory')
  assert.ok(start > 0 && end > start)
  const cancelledBranch = page.slice(start, end)
  assert.match(cancelledBranch, /Este campeonato foi cancelado\./)
  assert.match(cancelledBranch, /href=\{championshipPath\(championship\.id\)\}/)
  assert.doesNotMatch(cancelledBranch, /sorteio|ainda não tem chave|getPublicCompetition/)
  assert.ok(start < page.indexOf('await getPublicCompetition('))
  const card = read('src/modules/athlete-events/components/CategoryCard.tsx')
  assert.match(card, /\{bracketVisible && \(/)
  assert.doesNotMatch(card, /draw_status/)
  assert.match(read('src/app/eventos/[id]/page.tsx'), /bracketVisible=\{publicBracketVisible\(championship\.status, category\)\}/)
})

test('the registration page of a cancelled championship answers with a notice before any category choice or form', () => {
  const page = read('src/app/eventos/[id]/inscricao/page.tsx')
  assert.match(page, /const cancelled = championship\.status === 'cancelled'/)
  const start = page.indexOf('if (cancelled) {')
  const end = page.indexOf('} else if (!category) {')
  assert.ok(start > 0 && end > start)
  assert.match(page.slice(start, end), /<Notice championshipId=\{championship\.id\}>Este campeonato foi cancelado\.<\/Notice>/)
  assert.ok(end < page.indexOf('<RegistrationForm'))
  assert.match(page, /championship\.final_eligibility && !activeRegistration && !cancelled &&/)
})

test('a cancelled championship keeps its public pages out of search results', () => {
  const event = { name: 'Copa Verão', description: 'x'.repeat(200), status: 'published' }
  assert.deepEqual(plain(metadata.championshipMetadata(event)), { title: 'Copa Verão | Arena Digital', description: 'x'.repeat(160) })
  assert.deepEqual(plain(metadata.championshipMetadata({ ...event, description: null, status: 'cancelled' })), {
    title: 'Copa Verão (Cancelado) | Arena Digital',
    robots: { index: false },
  })
  for (const status of ['in_progress', 'finished']) {
    assert.equal(metadata.championshipMetadata({ ...event, status }).robots, undefined)
  }
  assert.deepEqual(plain(metadata.championshipMetadata(null)), {})
  assert.deepEqual(plain(metadata.bracketMetadata({ status: 'finished' })), { title: 'Chave | Arena Digital' })
  assert.deepEqual(plain(metadata.bracketMetadata(null)), { title: 'Chave | Arena Digital' })
  assert.deepEqual(plain(metadata.bracketMetadata({ status: 'cancelled' })), { title: 'Chave (Cancelado) | Arena Digital', robots: { index: false } })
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

test('entry errors show the database text for teams and keep the fixed dupla text as fallback', () => {
  const team = (operation, details, message) => errors.athleteEventsErrorMessage(operation, { code: '22023', details, message })
  assert.equal(team('register', 'invalid_partners', 'Informe os integrantes da equipe corretamente.'), 'Informe os integrantes da equipe corretamente.')
  assert.equal(team('partner', 'self_partner', 'Informe o e-mail de outro integrante, não o seu.'), 'Informe o e-mail de outro integrante, não o seu.')
  assert.equal(
    errors.athleteEventsErrorMessage('register', { code: '23514', details: 'partner_unavailable', message: 'Não foi possível concluir a inscrição com um dos integrantes.' }),
    'Não foi possível concluir a inscrição com um dos integrantes.',
  )
  assert.equal(team('register', 'invalid_team_name', 'O nome da equipe deve ter até 60 caracteres.'), 'O nome da equipe deve ter até 60 caracteres.')
  assert.equal(team('register', 'invalid_team_name'), 'Informe um nome de equipe válido.')
  const invisible = 'O nome da equipe tem caracteres invisíveis ou emoji composto. Use letras, números e emojis simples.'
  assert.equal(team('register', 'invalid_team_name', invisible), invisible)
  assert.equal(team('register', 'partner_unavailable', '   '), 'Não foi possível concluir a inscrição com este parceiro.')
  assert.equal(team('cancel', 'invalid_partners', 'texto interno'), 'Informe o parceiro da inscrição corretamente.')
  assert.equal(team('register', 'sold_out', 'texto interno'), 'As vagas desta categoria se esgotaram.')
})

test('guest entry errors show the database text and invite errors have fixed texts', () => {
  const required = 'Em etapa de circuito, informe o e-mail de cada convidado. É por ele que os pontos entram no ranking.'
  assert.equal(errors.athleteEventsErrorMessage('register', { code: '22023', details: 'guest_email_required', message: required }), required)
  assert.equal(
    errors.athleteEventsErrorMessage('register', { code: '22023', details: 'invalid_guest_name', message: 'Informe o nome do parceiro/integrante sem conta.' }),
    'Informe o nome do parceiro/integrante sem conta.',
  )
  assert.equal(errors.athleteEventsErrorMessage('invite', { code: 'P0002', details: 'invite_not_found', message: 'raw' }), 'Convite não encontrado.')
  assert.equal(errors.athleteEventsErrorMessage('invite', { code: '55000', details: 'invite_unavailable' }), 'Esta inscrição não está mais ativa.')
  assert.equal(errors.athleteEventsErrorMessage('invite', { code: '23505', details: 'already_in_registration' }), 'Você já faz parte desta inscrição.')
  assert.equal(errors.athleteEventsErrorMessage('invite', { code: 'XX000' }), 'Não foi possível abrir o convite. Tente novamente.')
  const notFound = new errors.AthleteEventsError('partner', { code: 'P0002', details: ' partner_not_found ', message: 'raw' })
  assert.equal(notFound.detail, errors.PARTNER_NOT_FOUND)
  assert.equal(new errors.AthleteEventsError('partner', { code: 'P0002' }).detail, null)
})

test('guest names are trimmed, collapsed and limited like the database', () => {
  assert.equal(validation.validateGuestName('  Caio  '), null)
  assert.equal(validation.normalizeGuestName('  Caio   de   Souza '), 'Caio de Souza')
  assert.equal(validation.validateGuestName(' C '), 'Informe o nome do convidado.')
  assert.equal(validation.validateGuestName('x'.repeat(80)), null)
  assert.equal(validation.validateGuestName('x'.repeat(81)), 'O nome do convidado deve ter até 80 caracteres.')
})

test('my registration lists members and guests in slot order, guests marked', () => {
  const entry = registration({
    members: [{ athlete_id: 'a', name: 'Ana', photo_url: null, position: 1 }],
    guests: [{ name: 'Caio', position: 2, email: 'caio@example.com', invite_token: CATEGORY_ID }],
  })
  assert.deepEqual(plain(format.entryNames(entry)), ['Ana', 'Caio (convidado)'])
  assert.deepEqual(plain(format.entryNames(registration({ members: [{ athlete_id: 'a', name: 'Ana', photo_url: null, position: 1 }] }))), ['Ana'])
  assert.equal(paths.guestInvitePath(CATEGORY_ID), `/eventos/convite/${CATEGORY_ID}`)
  assert.equal(paths.postAuthPath(paths.guestInvitePath(CATEGORY_ID)), `/eventos/convite/${CATEGORY_ID}`)
})

test('registration sends partners with or without an account and the circuit stage explains the e-mail', () => {
  const server = read('src/modules/athlete-events/server.ts')
  assert.match(server, /'register_championship_web_entry_with_guests'/)
  assert.doesNotMatch(server, /'register_championship_web_entry'/)
  assert.match(read('src/app/eventos/[id]/inscricao/page.tsx'), /circuitStage=\{Boolean\(championship\.circuit\)\}/)
  const form = read('src/modules/athlete-events/components/RegistrationForm.tsx')
  assert.match(form, /const circuitNote = circuitStage \? CIRCUIT_EMAIL_NOTE : ''/)
  assert.match(form, /const placed = partnerFromLookup\(result, name, partnerEmail\)/)
  const actions = read('src/modules/athlete-events/actions.ts')
  const invite = read('src/app/eventos/convite/[token]/page.tsx')
  assert.match(invite, /if \(!invite && auth\.athlete\) redirect\(EVENTS_MY_REGISTRATIONS\)/)
  for (const action of ['signUpAthleteAction', 'activateAthleteProfileAction']) {
    const body = actions.slice(actions.indexOf(`export async function ${action}`))
    const next = body.indexOf('export async function', 1)
    assert.match(body.slice(0, next), /await claimGuestEntries\(supabase\)/, `${action} links guest slots after the profile`)
  }
})

test('guest edit errors speak to the registrant', () => {
  const guest = (code, details, message) => errors.athleteEventsErrorMessage('guest', { code, details, message })
  const locked = 'A chave desta categoria já foi sorteada. Para corrigir o convidado, fale com a arena.'
  assert.equal(guest('55000', 'guest_locked', locked), locked)
  assert.equal(guest('22023', 'invalid_partners', 'Cada integrante precisa de um e-mail diferente.'), 'Cada integrante precisa de um e-mail diferente.')
  assert.equal(guest('23514', 'partner_unavailable', 'Não foi possível entrar nesta inscrição.'), 'Não foi possível incluir a pessoa deste e-mail nesta inscrição.')
  assert.equal(guest('23505', 'already_registered', 'Um dos atletas já está inscrito nesta categoria.'), 'Este e-mail já está em outra inscrição desta categoria.')
  assert.equal(guest('55000', 'registration_inactive', 'raw'), 'Esta inscrição não está mais ativa.')
  assert.equal(guest('P0002', 'registration_not_found', 'raw'), 'Inscrição não encontrada.')
  assert.equal(guest('P0002', 'guest_not_found', 'raw'), 'Convidado não encontrado nesta inscrição. Recarregue a página.')
  assert.equal(guest('42501', null, 'raw'), errors.ATHLETE_SESSION_REQUIRED_MESSAGE)
  assert.equal(guest('XX000', null, 'raw'), 'Não foi possível corrigir o convidado. Tente novamente.')
  assert.equal(errors.athleteEventsErrorMessage('register', { code: '23514', details: 'partner_unavailable', message: 'texto do banco' }), 'texto do banco')
})

test('guest edit validates before the database and sends the normalised guest', async () => {
  const registrationId = registration().id
  const updated = registration({ guests: [{ name: 'Caio Souza', position: 2, email: 'caio@example.com', invite_token: CATEGORY_ID }] })
  const sent = []
  const revalidated = []
  const completions = []
  const actions = loadTypescriptModule('src/modules/athlete-events/actions.ts', {
    'next/headers': {},
    'next/cache': { revalidatePath: path => revalidated.push(path) },
    '@/lib/supabase/server': {},
    '@/lib/supabase-server': {},
    '@/lib/account-identity': {},
    '@/modules/championships/pix-edge': { ChampionshipPixError: class extends Error {} },
    '@/lib/championships-availability': { championshipsAvailable: () => true },
    '@/lib/observability/server': { observeServerAction: async () => ({ complete: outcome => completions.push(outcome), log() {} }) },
    './server': {
      updateMyGuest: async (...args) => {
        sent.push(args)
        return { linked: false, registration: updated }
      },
    },
  })
  const invalidRequest = 'Não foi possível validar a solicitação. Recarregue a página e tente novamente.'
  const refused = [
    [{ registrationId: 'x', position: 2, name: 'Caio', email: null }, invalidRequest],
    [{ registrationId, position: 1, name: 'Caio', email: null }, invalidRequest],
    [{ registrationId, position: 2.5, name: 'Caio', email: null }, invalidRequest],
    [{ registrationId, position: 13, name: 'Caio', email: null }, invalidRequest],
    [{ registrationId, position: 2, name: 7, email: null }, invalidRequest],
    [{ registrationId, position: 2, name: 'Caio', email: 7 }, invalidRequest],
    [{ registrationId, position: 2, name: ' C ', email: 'caio@example.com' }, 'Informe o nome do convidado.'],
    [{ registrationId, position: 2, name: 'Caio', email: null }, 'Informe o e-mail do convidado.'],
    [{ registrationId, position: 2, name: 'Caio' }, 'Informe o e-mail do convidado.'],
    [{ registrationId, position: 2, name: 'Caio', email: '' }, 'Informe o e-mail do convidado.'],
    [{ registrationId, position: 2, name: 'Caio', email: '   ' }, 'Informe o e-mail do convidado.'],
    [{ registrationId, position: 2, name: 'Caio', email: 'caio@' }, 'Informe um e-mail válido.'],
  ]
  for (const [input, error] of refused) {
    assert.deepEqual(plain(await actions.updateGuestAction(input)), { success: false, error }, JSON.stringify(input))
  }
  assert.deepEqual(sent, [])
  assert.equal((await actions.updateGuestAction({ registrationId, position: 2, name: '  Caio   Souza ', email: ' Caio@Example.com ' })).success, true)
  assert.equal((await actions.updateGuestAction({ registrationId, position: 12, name: 'Caio', email: 'caio.doze@example.com' })).success, true)
  assert.deepEqual(plain(sent), [
    [registrationId, 2, 'Caio Souza', 'caio@example.com'],
    [registrationId, 12, 'Caio', 'caio.doze@example.com'],
  ])
  assert.deepEqual(revalidated.slice(0, 2), [paths.championshipPath(CHAMPIONSHIP_ID), paths.EVENTS_MY_REGISTRATIONS])
  assert.deepEqual(completions, [...refused.map(() => 'rejected'), 'completed', 'completed'])
})

test('registration refuses a guest without e-mail before the database and sends the normalised partners', async () => {
  const sent = []
  const actions = loadTypescriptModule('src/modules/athlete-events/actions.ts', {
    'next/headers': {},
    'next/cache': { revalidatePath() {} },
    '@/lib/supabase/server': {},
    '@/lib/supabase-server': {},
    '@/lib/account-identity': {},
    '@/modules/championships/pix-edge': { ChampionshipPixError: class extends Error {} },
    '@/lib/championships-availability': { championshipsAvailable: () => true },
    '@/lib/observability/server': { observeServerAction: async () => ({ complete() {}, log() {} }) },
    './server': {
      registerChampionshipEntry: async (...args) => {
        sent.push(args)
        return registration()
      },
    },
  })
  const entry = partners => actions.registerEntryAction({ championshipId: CHAMPIONSHIP_ID, categoryId: CATEGORY_ID, partners, teamName: null, operationId: CHAMPIONSHIP_ID })
  for (const email of [null, undefined, '', '   ']) {
    assert.deepEqual(plain(await entry([{ name: 'Caio', email }])), { success: false, error: 'Informe o e-mail do convidado.' }, String(email))
  }
  assert.deepEqual(plain(await entry([{ name: 'Caio', email: 7 }])), { success: false, error: 'Não foi possível validar a solicitação. Recarregue a página e tente novamente.' })
  assert.deepEqual(plain(await entry([{ name: 'Caio', email: 'caio@' }])), { success: false, error: 'Informe um e-mail válido.' })
  assert.deepEqual(sent, [])
  assert.equal((await entry([{ name: '  Caio   Souza ', email: ' Caio@Example.com ' }])).success, true)
  assert.equal((await entry([{ athlete_id: CATEGORY_ID }])).success, true)
  assert.deepEqual(plain(sent.map(args => args[1])), [[{ name: 'Caio Souza', email: 'caio@example.com' }], [{ athlete_id: CATEGORY_ID }]])
})

test('adding a partner links the account found by the e-mail, otherwise keeps a named guest with that e-mail', () => {
  const lookup = loadTypescriptModule('src/modules/athlete-events/partner-lookup.ts')
  const found = { success: true, data: { athlete_id: CATEGORY_ID, name: 'Bruno Saque' } }
  assert.deepEqual(plain(lookup.partnerFromLookup(found, '', 'bruno@example.com')), { kind: 'account', athlete_id: CATEGORY_ID, name: 'Bruno Saque', email: 'bruno@example.com' })
  assert.equal(lookup.partnerFromLookup(found, 'Nome Digitado', 'bruno@example.com').name, 'Bruno Saque')
  const notFound = { success: false, error: 'Parceiro não encontrado.', code: errors.PARTNER_NOT_FOUND }
  assert.deepEqual(plain(lookup.partnerFromLookup(notFound, '  Caio   Souza ', 'caio@example.com')), { kind: 'guest', name: 'Caio Souza', email: 'caio@example.com' })
  assert.equal(lookup.partnerFromLookup(notFound, ' ', 'caio@example.com'), 'Não há conta de atleta com este e-mail. Informe o nome do convidado.')
  assert.equal(lookup.partnerFromLookup(notFound, 'x'.repeat(81), 'caio@example.com'), 'Não há conta de atleta com este e-mail. O nome do convidado deve ter até 80 caracteres.')
  assert.equal(lookup.partnerFromLookup({ success: false, error: errors.BACKOFFICE_ACCOUNT_MESSAGE, code: '42501' }, 'Caio', 'gestor@example.com'), errors.BACKOFFICE_ACCOUNT_MESSAGE)
  assert.equal(lookup.partnerFromLookup({ success: false, error: 'Falhou.' }, 'Caio', 'caio@example.com'), 'Falhou.')
})

test('the partner slot opens with name and a required e-mail, without a separate search step', () => {
  const { RegistrationForm } = loadTypescriptModule('src/modules/athlete-events/components/RegistrationForm.tsx', {
    'next/navigation': { useRouter: () => ({ refresh() {}, push() {} }) },
    sonner: { toast: { success() {}, message() {}, error() {} } },
    '../actions': {},
  })
  const category = {
    id: CATEGORY_ID, name: 'Masculino C', sport_id: null, sport_name: 'Beach Tennis', division: 'male', level_name: null,
    min_age: null, max_age: null, composition: 'double', team_size: null, capacity: 8, occupied: 0, fee: '65.00',
    cash_hold_hours: 48, registration_opens_at: null, registration_closes_at: null, format: 'single_elimination',
    registration_state: 'open', draw_status: 'pending', entries: [],
  }
  const render = (overrides, circuitStage = false) => renderToStaticMarkup(createElement(RegistrationForm, {
    championshipId: CHAMPIONSHIP_ID, category: { ...category, ...overrides }, circuitStage,
  }))
  const double = render({})
  assert.match(double, /<label for="partner-name"[^>]*>Nome do parceiro<\/label>/)
  assert.match(double, /<label for="partner-email"[^>]*>E-mail do parceiro<\/label>/)
  assert.match(double, /<input id="partner-email" type="email"[^>]*required=""/)
  assert.match(double, /Adicionar parceiro/)
  assert.doesNotMatch(double, /Buscar|opcional|Inscrever como convidado|Voltar para a busca/)
  assert.doesNotMatch(double, /Nesta etapa de circuito/)
  assert.match(render({}, true), /Nesta etapa de circuito, é pelo e-mail que os pontos entram no ranking\./)
  const team = render({ composition: 'team', team_size: 3 })
  assert.match(team, /Nome do integrante 2[\s\S]*E-mail do integrante 2[\s\S]*Nome do integrante 3[\s\S]*E-mail do integrante 3/)
  assert.equal(team.match(/Adicionar integrante/g).length, 2)
})

test('the registrant edits guests only where the database allows it and the status card follows the edit', () => {
  const server = read('src/modules/athlete-events/server.ts')
  assert.match(server, /athleteRpc\('guest', 'update_my_championship_guest'/)
  const invites = read('src/modules/athlete-events/components/GuestInvites.tsx')
  assert.match(invites, /const editable = registration\.can_edit_guests === true/)
  assert.match(invites, /result\.data\.linked/)
  assert.match(invites, /validateGuestName\(name\) \?\? \(email\.trim\(\) \? validatePartnerEmail\(email\) : GUEST_EMAIL_MISSING\)/)
  assert.match(invites, /email: email\.trim\(\),/)
  assert.match(invites, /disabled=\{saving \|\| !name\.trim\(\) \|\| !email\.trim\(\)\}/)
  const form = read('src/modules/athlete-events/components/RegistrationForm.tsx')
  assert.match(form, /<GuestInvites registration=\{registration\} onUpdated=\{setRegistration\} \/>/)
  assert.match(form, /findPartnerAction\(categoryId, partnerEmail\)/)
  assert.match(read('src/modules/athlete-events/components/MyRegistrationsList.tsx'), /<GuestInvites registration=\{registration\} \/>/)
})

test('the guest card shows Editar only when the database opens the edit', () => {
  const { GuestInvites } = loadTypescriptModule('src/modules/athlete-events/components/GuestInvites.tsx', {
    'next/navigation': { useRouter: () => ({ refresh() {} }) },
    sonner: { toast: { success() {}, message() {} } },
    '../actions': { updateGuestAction: async () => null },
  })
  const guests = [
    { name: 'Bruno Teixeira', position: 2, email: null, invite_token: CATEGORY_ID },
    { name: 'Caio', position: 3, email: 'caio@example.com', invite_token: CHAMPIONSHIP_ID },
  ]
  const render = overrides => renderToStaticMarkup(createElement(GuestInvites, { registration: registration({ guests, ...overrides }) }))
  const open = render({ can_edit_guests: true })
  assert.equal(open.match(/>Editar</g)?.length, 2)
  assert.match(open, /Bruno Teixeira<span[^>]*> · sem e-mail<\/span>/)
  assert.match(open, /Caio<span[^>]*> · caio@example.com<\/span>/)
  assert.doesNotMatch(render({ can_edit_guests: false }), />Editar</)
  assert.doesNotMatch(render({}), />Editar</)
  assert.equal(render({ guests: [{ name: 'Sem convite', position: 2, email: null }] }), '')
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

test('the showcase names a league by its legs', () => {
  const label = championshipLabels.formatLabel
  assert.equal(label('round_robin', 2), 'Pontos corridos (turno e returno)')
  assert.equal(label('round_robin', 1), 'Todos contra todos')
  assert.equal(label('round_robin', null), 'Todos contra todos')
  assert.equal(label('round_robin'), 'Todos contra todos')
  assert.equal(label('single_elimination', 2), championshipLabels.FORMAT_LABEL.single_elimination)
  assert.equal(label('groups_knockout', null), championshipLabels.FORMAT_LABEL.groups_knockout)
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
  assert.deepEqual(plain(split.cancelled), [])
  assert.deepEqual(plain(showcase.showcaseCities([listItem(), listItem({ arena: { name: 'B', city: 'Blumenau', uf: 'SC' } }), listItem({ arena: { name: 'C', city: null } })])), ['Blumenau/SC', 'Florianópolis/SC'])
})

test('cancelled championships go to their own group, by start date, whatever their dates', () => {
  const now = Date.parse('2026-12-06T12:00:00Z')
  const items = [
    listItem({ id: 'cancelled-later', status: 'cancelled', registration_state: 'closed', starts_at: '2026-12-20T12:00:00Z', ends_at: null }),
    listItem({ id: 'cancelled-today', status: 'cancelled', registration_state: 'closed', starts_at: '2026-12-06T10:00:00Z', ends_at: null }),
    listItem({ id: 'cancelled-running', status: 'cancelled', registration_state: 'closed', starts_at: '2026-12-04T12:00:00Z', ends_at: '2026-12-08T12:00:00Z' }),
    listItem({ id: 'soon', starts_at: '2026-12-10T12:00:00Z' }),
  ]
  const split = showcase.splitShowcase(items, now)
  assert.deepEqual(plain(split.cancelled.map(item => item.id)), ['cancelled-running', 'cancelled-today', 'cancelled-later'])
  assert.deepEqual(plain(split.upcoming.map(item => item.id)), ['soon'])
  assert.deepEqual(plain(split.happening), [])
  assert.deepEqual(plain(split.finished), [])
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
  const calls = { signOut: 0, verify: [], exchange: [], logs: [], claims: 0 }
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
    './server': {
      ensureAthleteProfile: async () => profile,
      claimGuestEntries: async session => {
        assert.equal(session, supabase)
        calls.claims += 1
        return 0
      },
    },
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
  assert.equal(calls.claims, 2)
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
  for (const failed of [missing, providerError, recoveryFailed, recovery, backoffice, unprovisioned]) assert.equal(failed.calls.claims, 0)
})

test('athlete area covers every expected route', () => {
  const present = files.map(file => file.path)
  for (const expected of [
    'src/app/eventos/layout.tsx',
    'src/app/eventos/page.tsx',
    'src/app/eventos/[id]/page.tsx',
    'src/app/eventos/[id]/inscricao/page.tsx',
    'src/app/eventos/[id]/chave/page.tsx',
    'src/app/eventos/circuitos/[id]/page.tsx',
    'src/app/eventos/minhas-inscricoes/page.tsx',
    'src/app/eventos/entrar/page.tsx',
    'src/app/eventos/cadastro/page.tsx',
    'src/app/eventos/recuperar-senha/page.tsx',
    'src/app/eventos/nova-senha/page.tsx',
    'src/app/eventos/inscricoes/[id]/pagamento/page.tsx',
    'src/app/eventos/convite/[token]/page.tsx',
    'src/app/arena/layout.tsx',
    'src/app/arena/[slug]/page.tsx',
    'src/app/arena/[slug]/evento/[id]/page.tsx',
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
  assert.match(source, /if \(championshipsAvailable\(\) && isEventsPath\(requestedNext\)\) \{/)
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

test('payment path and payment error messages', () => {
  assert.equal(paths.paymentPath(CHAMPIONSHIP_ID), `/eventos/inscricoes/${CHAMPIONSHIP_ID}/pagamento`)
  assert.equal(paths.isEventsPath(paths.paymentPath(CHAMPIONSHIP_ID)), true)
  const fallback = 'Não foi possível gerar a cobrança agora. Tente novamente em instantes.'
  assert.equal(errors.paymentErrorMessage('hold_expired'), 'O prazo de pagamento desta inscrição terminou e a vaga foi liberada.')
  assert.equal(errors.paymentErrorMessage('pix_unavailable'), 'O pagamento online não está disponível para esta inscrição. Pague na arena.')
  assert.equal(errors.paymentErrorMessage('card_unavailable'), 'O pagamento com cartão não está disponível para esta inscrição. Pague com Pix ou na arena.')
  assert.equal(errors.paymentErrorMessage('payment_method_switch_blocked'), 'A cobrança anterior já está em processamento e não pode ser trocada. Aguarde a confirmação.')
  for (const code of ['invalid_payment_method', 'payment_method_mismatch', 'payment_method_switch_pending', 'payment_method_switch_failed', 'card_invoice_missing']) {
    assert.notEqual(errors.paymentErrorMessage(code), fallback, code)
  }
  assert.equal(errors.paymentErrorMessage('asaas_secret_leak'), fallback)
  assert.equal(errors.paymentErrorMessage('constructor'), fallback)
  assert.equal(errors.paymentErrorMessage(null), fallback)
  assert.equal(errors.isPaymentRetryCode('billing_customer_pending'), true)
  assert.equal(errors.isPaymentRetryCode('payment_method_switch_pending'), true)
  assert.equal(errors.isPaymentRetryCode('already_paid'), false)
  assert.equal(errors.isPaymentRetryCode(undefined), false)
})

test('payment screen offers a retry only while an uncertain attempt is still open', () => {
  const now = Date.parse('2026-12-05T15:00:00Z')
  const open = '2026-12-05T15:10:00Z'
  const closed = '2026-12-05T14:59:59Z'
  const view = (status, payment) => ({
    registration: { status, pix_available: true },
    payment: payment ? { pix_payload: null, ...payment } : null,
  })
  const phase = (status, payment) => paymentPhase.paymentPhaseOf(view(status, payment), now)
  assert.equal(phase('pending_payment', { status: 'retryable', pix_expires_at: open }), 'retry')
  assert.equal(phase('pending_payment', { status: 'retryable', pix_expires_at: open, pix_payload: 'pix' }), 'retry')
  assert.equal(phase('pending_payment', { status: 'retryable', pix_expires_at: closed }), 'choose')
  assert.equal(phase('pending_payment', { status: 'creating', pix_expires_at: open }), 'generating')
  assert.equal(phase('pending_payment', { status: 'pending', pix_expires_at: open }), 'generating')
  assert.equal(phase('pending_payment', { status: 'pending', pix_expires_at: open, pix_payload: 'pix' }), 'qr')
  assert.equal(phase('pending_payment', { status: 'pending', pix_expires_at: closed, pix_payload: 'pix' }), 'choose')
  assert.equal(phase('pending_payment', { status: 'failed', pix_expires_at: open }), 'choose')
  assert.equal(phase('pending_payment', null), 'choose')
  assert.equal(paymentPhase.paymentPhaseOf({ registration: { status: 'pending_payment', pix_available: false }, payment: null }, now), 'unavailable')
  assert.equal(phase('expired', { status: 'retryable', pix_expires_at: open }), 'expired')
  assert.equal(phase('confirmed', { status: 'retryable', pix_expires_at: open }), 'confirmed')
  assert.equal(phase('cancelled', { status: 'retryable', pix_expires_at: open }), 'cancelled')
  assert.deepEqual([...paymentPhase.OPEN_CHARGE_PHASES].sort(), ['generating', 'invoice', 'qr'])
  assert.deepEqual([...paymentPhase.POLLING_PHASES].sort(), ['generating', 'invoice', 'qr', 'retry'])
  assert.deepEqual([...paymentPhase.LOCKED_METHOD_PHASES].sort(), ['generating', 'retry'])
})

test('card charges open the hosted invoice and never read the Pix payload', () => {
  const now = Date.parse('2026-12-05T15:00:00Z')
  const open = '2026-12-05T15:10:00Z'
  const closed = '2026-12-05T14:59:59Z'
  const invoice = 'http://127.0.0.1:57999/i/pay_1'
  const registrationOf = overrides => ({ status: 'pending_payment', pix_available: true, card_available: true, ...overrides })
  const card = overrides => ({ billing_type: 'CREDIT_CARD', status: 'pending', pix_payload: null, invoice_url: invoice, expires_at: open, pix_expires_at: open, ...overrides })
  const phase = (payment, registration = registrationOf({})) => paymentPhase.paymentPhaseOf({ registration, payment }, now)
  assert.equal(phase(card({})), 'invoice')
  assert.equal(phase(card({ pix_payload: 'pix' })), 'invoice')
  assert.equal(phase(card({ invoice_url: null })), 'generating')
  assert.equal(phase(card({ invoice_url: 'javascript:alert(1)' })), 'generating')
  assert.equal(phase(card({ expires_at: closed, pix_expires_at: closed })), 'choose')
  assert.equal(phase(card({ status: 'retryable' })), 'retry')
  assert.equal(phase(card({ status: 'creating', invoice_url: null })), 'generating')
  assert.equal(phase({ billing_type: 'PIX', status: 'pending', pix_payload: 'pix', invoice_url: invoice, pix_expires_at: open }), 'qr')
  assert.equal(phase(null, registrationOf({ pix_available: false, card_available: true })), 'choose')
  assert.equal(phase(null, registrationOf({ pix_available: false, card_available: false })), 'unavailable')
  assert.equal(phase(null, { status: 'pending_payment', pix_available: false }), 'unavailable')

  assert.equal(paymentPhase.safeInvoiceUrl('https://sandbox.asaas.com/i/abc'), 'https://sandbox.asaas.com/i/abc')
  assert.equal(paymentPhase.safeInvoiceUrl(invoice), invoice)
  assert.equal(paymentPhase.safeInvoiceUrl('javascript:alert(1)'), null)
  assert.equal(paymentPhase.safeInvoiceUrl('data:text/html,hi'), null)
  assert.equal(paymentPhase.safeInvoiceUrl('/i/relative'), null)
  assert.equal(paymentPhase.safeInvoiceUrl(null), null)
})

test('the athlete sees the hold of the category and the pay-later way only when the venue accepts it', () => {
  assert.equal(paymentPhase.holdDurationLabel({ hold_minutes: 60, cash_hold_hours: 24 }), '1 h')
  assert.equal(paymentPhase.holdDurationLabel({ hold_minutes: 1440, cash_hold_hours: 24 }), '24 h')
  assert.equal(paymentPhase.holdDurationLabel({ hold_minutes: 45, cash_hold_hours: 24 }), '45 min')
  assert.equal(paymentPhase.holdDurationLabel({ cash_hold_hours: 48 }), '48 h')
  assert.equal(paymentPhase.holdDurationLabel({ cash_hold_hours: null }), null)
  assert.equal(paymentPhase.paysAtVenue({}), true)
  assert.equal(paymentPhase.paysAtVenue({ pay_at_venue: false }), false)
  const checkout = read('src/modules/athlete-events/components/ChargeCheckout.tsx')
  assert.match(checkout, /payAtVenue = true,/)
  assert.match(checkout, /\{payAtVenue && \(\s*<Link href=\{laterHref\}[\s\S]*?Reservar e pagar depois/)
  assert.match(read('src/modules/athlete-events/components/RegistrationPayment.tsx'), /payAtVenue=\{paysAtVenue\(initial\.registration\)\}/)
  assert.doesNotMatch(read('src/modules/athlete-events/components/TicketOrderPayment.tsx'), /payAtVenue/)
  const form = read('src/modules/athlete-events/components/RegistrationForm.tsx')
  assert.match(form, /Depois da reserva\{holdDuration \? `, em até \$\{holdDuration\}` : ''\}/)
  assert.match(form, /Esta categoria não aceita pagamento na arena/)
})

test('the rendered registration and payment screens follow the pay-at-venue option', () => {
  const mocks = {
    'next/navigation': { useRouter: () => ({ refresh() {}, push() {} }) },
    sonner: { toast: { success() {}, message() {}, error() {} } },
    '../actions': {},
  }
  const { RegistrationForm } = loadTypescriptModule('src/modules/athlete-events/components/RegistrationForm.tsx', mocks)
  const { RegistrationPayment } = loadTypescriptModule('src/modules/athlete-events/components/RegistrationPayment.tsx', mocks)
  const category = {
    id: CATEGORY_ID, name: 'Masculino A', sport_id: null, sport_name: 'Beach Tennis', division: 'male', level_name: null,
    min_age: null, max_age: null, composition: 'single', team_size: null, capacity: 8, occupied: 0, fee: '50.00',
    cash_hold_hours: 24, registration_opens_at: null, registration_closes_at: null, format: 'single_elimination',
    registration_state: 'open', draw_status: 'pending', entries: [],
  }
  const form = overrides => renderToStaticMarkup(createElement(RegistrationForm, {
    championshipId: CHAMPIONSHIP_ID, category: { ...category, ...overrides }, circuitStage: false,
  }))
  const onlineOnly = form({ online_payment: true, pay_at_venue: false, hold_minutes: 60 })
  assert.match(onlineOnly, /Depois da reserva, em até 1 h/)
  assert.match(onlineOnly, /A vaga fica reservada por 1 h\. Pague online, com Pix ou cartão, logo após reservar\. Esta categoria não aceita pagamento na arena/)
  const venue = form({ online_payment: true, pay_at_venue: true, hold_minutes: 1440 })
  assert.match(venue, /Depois da reserva, em até 24 h/)
  assert.match(venue, /quando a arena aceitar, ou na arena/)
  assert.match(form({}), /Depois da reserva, em até 24 h/)

  const pending = overrides => ({
    registration: registration({
      status: 'pending_payment', payment_status: 'pending', fee: '50.00', hold_expires_at: '2999-01-01T12:00:00Z',
      pix_available: true, card_available: true, pix: null, ...overrides,
    }),
    payment: null,
  })
  const payment = overrides => renderToStaticMarkup(createElement(RegistrationPayment, { initial: pending(overrides) }))
  const strict = payment({ pay_at_venue: false })
  assert.doesNotMatch(strict, /Reservar e pagar depois/)
  assert.doesNotMatch(strict, /pague na arena/)
  assert.match(strict, /Pague até /)
  const relaxed = payment({ pay_at_venue: true })
  assert.match(relaxed, /Reservar e pagar depois/)
  assert.match(relaxed, /Se preferir, pague na arena até /)
  assert.match(payment({}), /Reservar e pagar depois/)
})

test('payment method follows the server charge and older backends stay Pix-only', () => {
  const now = Date.parse('2026-12-05T15:00:00Z')
  const open = '2026-12-05T15:10:00Z'
  const closed = '2026-12-05T14:59:59Z'
  const legacy = { status: 'pending_payment', pix_available: true }
  const both = { ...legacy, card_available: true }
  assert.deepEqual(plain(paymentPhase.availableMethods(legacy)), ['pix'])
  assert.deepEqual(plain(paymentPhase.availableMethods(both)), ['pix', 'card'])
  assert.deepEqual(plain(paymentPhase.availableMethods({ pix_available: false, card_available: true })), ['card'])
  assert.equal(paymentPhase.onlinePaymentAvailable({ pix_available: false }), false)
  assert.equal(paymentPhase.onlinePaymentAvailable({ pix_available: false, card_available: true }), true)
  assert.equal(paymentPhase.paymentOptionsLabel(legacy), 'com Pix ou na arena')
  assert.equal(paymentPhase.paymentOptionsLabel(both), 'com Pix, cartão ou na arena')
  assert.equal(paymentPhase.paymentOptionsLabel({ pix_available: false }), 'na arena')
  assert.equal(paymentPhase.paymentOptionsLabel({ ...both, pay_at_venue: false }), 'com Pix ou cartão')
  assert.equal(paymentPhase.paymentOptionsLabel({ ...legacy, pay_at_venue: false }), 'com Pix')
  assert.equal(paymentPhase.paymentOptionsLabel({ ...both, pay_at_venue: true }), 'com Pix, cartão ou na arena')
  assert.equal(paymentPhase.billingTypeOf({}), 'PIX')
  assert.equal(paymentPhase.methodOfCharge({ billing_type: 'CREDIT_CARD' }), 'card')
  assert.equal(paymentPhase.chargeExpiresAt({ pix_expires_at: open }), open)
  assert.equal(paymentPhase.chargeExpiresAt({ expires_at: closed, pix_expires_at: open }), closed)
  assert.equal(paymentPhase.isPaymentMethod('card'), true)
  assert.equal(paymentPhase.isPaymentMethod('boleto'), false)
  assert.equal(paymentPhase.isPaymentMethod(undefined), false)
  const defaultMethod = (registration, payment) => {
    const view = { registration, payment }
    return paymentPhase.defaultPaymentMethod(view, paymentPhase.paymentPhaseOf(view, now))
  }
  assert.equal(defaultMethod(both, null), 'pix')
  assert.equal(defaultMethod({ ...both, pix_available: false }, null), 'card')
  assert.equal(defaultMethod(both, { billing_type: 'CREDIT_CARD', status: 'pending', invoice_url: 'https://x.test/i/1', pix_expires_at: open }), 'card')
  assert.equal(defaultMethod(both, { billing_type: 'CREDIT_CARD', status: 'retryable', pix_expires_at: open }), 'card')
  assert.equal(defaultMethod(both, { billing_type: 'CREDIT_CARD', status: 'expired', pix_expires_at: closed }), 'card')
  assert.equal(defaultMethod(legacy, { billing_type: 'CREDIT_CARD', status: 'expired', pix_expires_at: closed }), 'pix')
})

test('online refunds and labels follow the charge method', () => {
  const paidCard = { payment_status: 'paid', fee: 50, pix: { status: 'paid', billing_type: 'CREDIT_CARD', amount_cents: 5000, refund_state: null } }
  const paidPix = { ...paidCard, pix: { ...paidCard.pix, billing_type: 'PIX' } }
  const legacyPix = { ...paidCard, pix: { status: 'paid', amount_cents: 5000, refund_state: null } }
  assert.equal(championshipPayments.isPaidOnline(paidCard), true)
  assert.equal(championshipPayments.isPaidOnline({ ...paidCard, pix: { ...paidCard.pix, refund_state: 'requested' } }), false)
  assert.equal(championshipPayments.onlineRefundChannel(paidCard), 'no cartão')
  assert.equal(championshipPayments.onlineRefundChannel(paidPix), 'pelo Pix')
  assert.equal(championshipPayments.onlineRefundChannel(legacyPix), 'pelo Pix')
  assert.equal(championshipPayments.refundableAmount(paidCard), 50)
  assert.equal(championshipLabels.onlinePaymentStatusLabel({ status: 'paid', billing_type: 'CREDIT_CARD' }), 'Pago no cartão')
  assert.equal(championshipLabels.onlinePaymentStatusLabel({ status: 'paid', billing_type: 'PIX' }), 'Pago via Pix')
  assert.equal(championshipLabels.onlinePaymentStatusLabel({ status: 'refunded' }), 'Pix estornado')
  for (const status of Object.keys(championshipLabels.PIX_STATUS_LABEL)) {
    assert.ok(championshipLabels.CARD_STATUS_LABEL[status], status)
    assert.ok(championshipLabels.ONLINE_PAYMENT_STATUS_TONE[status], status)
  }
})

test('online payment goes through the Edge function with the athlete session and keys outcomes on the registration', () => {
  const actions = read('src/modules/athlete-events/actions.ts')
  assert.match(actions, /invokeChampionshipPix<[^>]+>\(\s*edgeRequest\(registrationId, request\),?\s*\)/)
  assert.match(actions, /if \(request\.action === 'create' && !isPaymentMethod\(request\.method\)\) return finish\(observer, \{ success: false, error: INVALID_REQUEST_MESSAGE \}\)/)
  assert.match(actions, /request\.method === 'card' \? \{ action: 'create', registrationId, method: 'card' \} : \{ action: 'create', registrationId \}/)
  assert.match(actions, /export async function createRegistrationPaymentAction\(registrationId: string, method: PaymentMethod\): Promise<AthleteActionResult<RegistrationPaymentView>> \{\s*if \(!championshipsAvailable\(\)\) return championshipsUnavailable\(\)\s*return runPaymentAction\('create_registration_payment', registrationId, \{ action: 'create', method \}\)/)
  assert.match(actions, /export async function refreshRegistrationPaymentAction\(registrationId: string\): Promise<AthleteActionResult<RegistrationPaymentView>> \{\s*if \(!championshipsAvailable\(\)\) return championshipsUnavailable\(\)\s*return runPaymentAction\('refresh_registration_payment', registrationId, \{ action: 'status' \}\)/)
  const edge = read('src/modules/championships/pix-edge.ts')
  assert.match(edge, /^import 'server-only'/)
  assert.match(edge, /createSupabaseServerClient\(\)/)
  assert.match(edge, /functions\.invoke<unknown>\('championship-pix-payment'/)
  assert.doesNotMatch(edge, /getSupabaseAdmin|SERVICE_ROLE/)
  const screen = read('src/modules/athlete-events/components/ChargeCheckout.tsx')
  const registrationScreen = read('src/modules/athlete-events/components/RegistrationPayment.tsx')
  assert.match(registrationScreen, /<ChargeCheckout[\s\S]*?toCharge=\{registrationChargeView\}[\s\S]*?actions=\{REGISTRATION_ACTIONS\}/)
  assert.doesNotMatch(registrationScreen, /useEffect|useState/)
  const ticketScreen = read('src/modules/athlete-events/components/TicketOrderPayment.tsx')
  assert.match(ticketScreen, /<ChargeCheckout[\s\S]*?toCharge=\{ticketOrderChargeView\}[\s\S]*?actions=\{TICKET_ORDER_ACTIONS\}/)
  assert.doesNotMatch(screen, /payment\.status === 'failed'/)
  assert.doesNotMatch(read('src/modules/athlete-events/payment-phase.ts'), /payment\.status === 'failed'/)
  assert.match(screen, /src=\{`data:image\/png;base64,/)
  assert.match(screen, /<a href=\{invoiceUrl\} target="_blank" rel="noopener noreferrer"/)
  assert.match(screen, /const invoiceUrl = !switching && phase === 'invoice' \? safeInvoiceUrl\(payment\?\.invoice_url\) : null/)
  assert.doesNotMatch(screen, /window\.open/)
  assert.match(screen, /const shownPhase = chargePhaseOf\(toCharge\(shownView\), Date\.now\(\)\)/)
  assert.match(screen, /if \(OPEN_CHARGE_PHASES\.has\(shownPhase\) && shownView\.payment && methodOfCharge\(shownView\.payment\) === method\) \{\s*setChosen\(null\)\s*return\s*\}\s*setFailure\(\{ phase: shownPhase,/)
  assert.match(screen, /const selected = methodLocked && chargeMethod \? chargeMethod : \(chosen \?\? defaultChargeMethod\(charge, phase\)\)/)
  assert.match(screen, /const error = failure\?\.phase === phase \? failure\.message : null/)
  assert.match(screen, /const polling = POLLING_PHASES\.has\(phase\)/)
  assert.match(screen, /document\.addEventListener\('visibilitychange', reloadWhenVisible\)/)
  assert.match(screen, /phase === 'retry' \? \([\s\S]*?onClick=\{\(\) => generate\(selected\)\} disabled=\{creating\}[\s\S]*?Tentar de novo[\s\S]*?\) : phase === 'generating'/)
  const form = read('src/modules/athlete-events/components/RegistrationForm.tsx')
  assert.match(form, /result\.data\.status === 'pending_payment' && onlinePaymentAvailable\(result\.data\)\) \{\s*router\.push\(paymentPath\(result\.data\.id\)\)/)
  assert.doesNotMatch(form, /pix_available/)
  assert.doesNotMatch(read('src/modules/athlete-events/components/MyRegistrationsList.tsx'), /pix_available/)
})

test('a notification links only to targets the database still resolves', () => {
  const championship = '11111111-1111-4111-8111-111111111111'
  const category = '22222222-2222-4222-8222-222222222222'
  const order = '33333333-3333-4333-8333-333333333333'
  const notice = (type, championship_id, category_id, order_id = null) => ({ type, championship_id, category_id, order_id })
  assert.equal(paths.notificationPath(notice('championship_draw_published', championship, category)), paths.bracketPath(championship, category))
  assert.equal(paths.notificationPath(notice('championship_draw_published', championship, null)), paths.championshipPath(championship))
  assert.equal(paths.notificationPath(notice('championship_registration_confirmed', championship, category)), paths.championshipPath(championship))
  assert.equal(paths.notificationPath(notice('championship_cancelled', null, null)), null)
  assert.equal(paths.notificationPath(notice('championship_draw_published', null, category)), null)
  for (const type of ['championship_ticket_order_paid', 'championship_ticket_order_refunded', 'championship_ticket_order_cancelled']) {
    assert.equal(paths.notificationPath(notice(type, championship, null, order)), `/eventos/minhas-inscricoes#pedido-${order}`)
    assert.equal(paths.notificationPath(notice(type, championship, null, null)), paths.championshipPath(championship))
  }
  assert.equal(paths.notificationPath(notice('championship_registration_confirmed', championship, category, order)), paths.championshipPath(championship))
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

test('my area loads registrations, ticket orders and notices side by side and keeps working when one of them fails', () => {
  const page = read('src/app/eventos/minhas-inscricoes/page.tsx')
  assert.match(page, /Promise\.all\(\[\s*loadOrError<MyRegistration\[\]>\(listMyRegistrations, \[\]\),\s*loadOrError<BuyerTicketOrder\[\]>\(listMyTicketOrders, \[\]\),\s*loadOrError<ChampionshipNotificationList \| null>\(\(\) => listMyNotifications\(NOTIFICATIONS_SHOWN\), null\),/)
  assert.match(page, /const listError = registrations\.error \?\? orders\.error/)
  assert.match(page, /\(!listError \|\| registrations\.data\.length \+ orders\.data\.length > 0\) && <MyRegistrationsList registrations=\{registrations\.data\} orders=\{orders\.data\} now=\{now\} \/>/)
  assert.match(page, />Minhas inscrições e ingressos<\/h1>/)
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
