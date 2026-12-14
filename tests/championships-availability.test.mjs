import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const ARENA_ID = 'f9200000-0000-4000-8000-000000000001'
const PRODUCTION_URL = 'https://vsehlxyowqqhakbjiznv.supabase.co'
const HOMOLOG_URL = 'https://zojnnynuxlmcdsfzdnie.supabase.co'
const LOCAL_URL = 'http://127.0.0.1:57421'
const BLOCKING_VALUES = [
  undefined,
  '',
  PRODUCTION_URL,
  'https://ci-placeholder.invalid',
  'http://192.168.0.10:57421',
  'https://example.com/zojnnynuxlmcdsfzdnie.supabase.co',
  'https://zojnnynuxlmcdsfzdnie.supabase.co.example.com',
  'zojnnynuxlmcdsfzdnie.supabase.co',
  'não é uma url',
]
const OPEN_VALUES = [HOMOLOG_URL, `${HOMOLOG_URL}/`, LOCAL_URL, 'http://localhost:54321', ' http://LOCALHOST:3000 ']
const ALL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
const CHAMPIONSHIP_PATHS = [
  '/eventos',
  '/eventos/',
  '/eventos/abc',
  '/eventos/abc/inscricao',
  '/eventos/minhas-inscricoes',
  '/eventos/circuitos/xyz',
  '/arena',
  '/arena/arena-sol',
  `/arena/arena-sol/evento/${ARENA_ID}`,
  '/ARENA/arena-sol',
  '/dashboard/campeonatos',
  `/dashboard/campeonatos/${ARENA_ID}`,
  `/dashboard/campeonatos/${ARENA_ID}/novo`,
  '/admin/campeonatos',
  '/admin/campeonatos/abc/detalhe',
  '/EVENTOS/abc',
  '/%65ventos/abc',
  '//dashboard//campeonatos/x',
  '/eventos/banner.png',
]
const OTHER_PATHS = ['/', '/eventos-x', '/eventosx/abc', '/arenas', '/arenas/abc', '/arena-x', '/dashboard', '/dashboard/campeonatosx', '/dashboard/finance/abc', '/admin', '/admin/overview', '/api/upload', '/auth/callback']

async function withSupabaseUrl(value, run) {
  const previous = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (value === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
  else process.env.NEXT_PUBLIC_SUPABASE_URL = value
  try {
    return await run()
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previous
  }
}

const label = value => value === undefined ? 'ausente' : JSON.stringify(value)

function Link({ href, children, ...rest }) {
  return createElement('a', { href, ...rest }, children)
}

const tooltipStub = {
  Tooltip: ({ children }) => createElement('span', { 'data-tooltip': '' }, children),
  TooltipTrigger: ({ children }) => children,
  TooltipContent: ({ children, className }) => createElement('span', { 'data-tooltip-content': '', className }, children),
}

test('supabaseEnvironment classifica a URL do Supabase com os rótulos da manutenção', async () => {
  const { supabaseEnvironment } = loadTypescriptModule('src/lib/supabase-environment.ts')
  const cases = [
    [PRODUCTION_URL, 'Produção'],
    ['https://VSEHLXYOWQQHAKBJIZNV.supabase.co/', 'Produção'],
    [HOMOLOG_URL, 'Homologação'],
    [`${HOMOLOG_URL}/rest/v1`, 'Homologação'],
    [LOCAL_URL, 'Local'],
    ['http://localhost:54321', 'Local'],
    ['http://localhost', 'Local'],
    [' http://LOCALHOST:3000 ', 'Local'],
    ['https://ci-placeholder.invalid', 'Conexão personalizada'],
    ['http://192.168.0.10:57421', 'Conexão personalizada'],
    ['http://[::1]:57421', 'Conexão personalizada'],
    ['https://example.com/zojnnynuxlmcdsfzdnie.supabase.co', 'Conexão personalizada'],
    ['https://zojnnynuxlmcdsfzdnie.supabase.co.example.com', 'Conexão personalizada'],
    ['https://vsehlxyowqqhakbjiznv.example.com', 'Conexão personalizada'],
    ['https://localhost.example.com', 'Conexão personalizada'],
    ['ftp://127.0.0.1', 'Conexão personalizada'],
    ['zojnnynuxlmcdsfzdnie.supabase.co', 'Conexão personalizada'],
    ['não é uma url', 'Conexão personalizada'],
    ['', 'Conexão personalizada'],
  ]
  for (const [connection, expected] of cases) assert.equal(supabaseEnvironment(connection), expected, connection)
  await withSupabaseUrl(undefined, () => assert.equal(supabaseEnvironment(), 'Conexão personalizada'))
  await withSupabaseUrl(HOMOLOG_URL, () => assert.equal(supabaseEnvironment(), 'Homologação'))
  await withSupabaseUrl(PRODUCTION_URL, () => assert.equal(supabaseEnvironment(), 'Produção'))
})

test('championshipsAvailable só libera em Homologação e Local', async () => {
  const { championshipsAvailable } = loadTypescriptModule('src/lib/championships-availability.ts')
  for (const value of BLOCKING_VALUES) {
    await withSupabaseUrl(value, () => assert.equal(championshipsAvailable(), false, `NEXT_PUBLIC_SUPABASE_URL ${label(value)}`))
  }
  for (const value of OPEN_VALUES) {
    await withSupabaseUrl(value, () => assert.equal(championshipsAvailable(), true, `NEXT_PUBLIC_SUPABASE_URL ${label(value)}`))
  }
})

test('isChampionshipsPath cobre os três prefixos e não pega vizinhos', () => {
  const { isChampionshipsPath } = loadTypescriptModule('src/lib/championships-availability.ts')
  for (const path of CHAMPIONSHIP_PATHS) assert.equal(isChampionshipsPath(path), true, path)
  for (const path of OTHER_PATHS) assert.equal(isChampionshipsPath(path), false, path)
  assert.equal(isChampionshipsPath('/%E0%A4%A'), false)
})

function loadProxy() {
  const sessions = []
  const { proxy, config } = loadTypescriptModule('src/proxy.ts', {
    '@/lib/supabase/middleware': {
      updateSession: async request => {
        sessions.push(`${request.method} ${request.nextUrl.pathname}`)
        return new Response(null, { status: 200, headers: { 'x-session': 'updated' } })
      },
    },
  })
  const call = (method, path) => {
    const nextUrl = new URL('https://arena.example')
    nextUrl.pathname = path
    return proxy({ method, nextUrl, headers: new Headers() })
  }
  return { call, config, sessions }
}

test('proxy responde 404 em qualquer método nos caminhos de campeonatos antes do updateSession quando bloqueado', async () => {
  for (const value of BLOCKING_VALUES) {
    await withSupabaseUrl(value, async () => {
      const { call, sessions } = loadProxy()
      for (const method of ALL_METHODS) {
        for (const path of CHAMPIONSHIP_PATHS) {
          const response = await call(method, path)
          assert.equal(response.status, 404, `${label(value)} ${method} ${path}`)
          assert.equal(response.headers.get('x-session'), null)
        }
      }
      assert.deepEqual(sessions, [])
      for (const path of OTHER_PATHS) assert.equal((await call('POST', path)).status, 200, `${label(value)} POST ${path}`)
      assert.equal(sessions.length, OTHER_PATHS.length)
    })
  }
})

test('proxy segue para o updateSession nos caminhos de campeonatos em Homologação e Local', async () => {
  for (const value of OPEN_VALUES) {
    await withSupabaseUrl(value, async () => {
      const { call, sessions } = loadProxy()
      for (const method of ALL_METHODS) {
        for (const path of CHAMPIONSHIP_PATHS) assert.equal((await call(method, path)).status, 200, `${label(value)} ${method} ${path}`)
      }
      assert.equal(sessions.length, ALL_METHODS.length * CHAMPIONSHIP_PATHS.length)
    })
  }
})

test('matcher do proxy inclui os prefixos de Campeonatos, inclusive caminhos com extensão estática', () => {
  const { config } = loadProxy()
  for (const prefix of ['/eventos/:path*', '/arena/:path*', '/dashboard/campeonatos/:path*', '/admin/campeonatos/:path*']) {
    assert.ok(config.matcher.includes(prefix), prefix)
  }
})

function loadDefaultRoute(resources) {
  return loadTypescriptModule('src/lib/dashboard-default-route.ts', {
    '@/lib/server-auth': { requireAuthenticatedDbUser: async () => ({ dbUserId: 'user-1' }) },
    '@/lib/accessible-arenas': {
      loadAccessibleArenas: async () => [{ id: ARENA_ID, isOwner: true, role: 'Gestor', assignedStationId: null, resources }],
    },
  })
}

test('rota padrão de campeonatos depende do ambiente e do recurso', async () => {
  for (const value of BLOCKING_VALUES) {
    await withSupabaseUrl(value, async () => {
      const { resolveDashboardDefaultRoute } = loadDefaultRoute(['championships', 'dashboard'])
      assert.equal(await resolveDashboardDefaultRoute('campeonatos'), '/dashboard', label(value))
      assert.equal(await resolveDashboardDefaultRoute('athletes'), '/dashboard')
    })
  }
  await withSupabaseUrl(LOCAL_URL, async () => {
    assert.equal(await loadDefaultRoute(['championships']).resolveDashboardDefaultRoute('campeonatos'), `/dashboard/campeonatos/${ARENA_ID}`)
    assert.equal(await loadDefaultRoute(['dashboard']).resolveDashboardDefaultRoute('campeonatos'), '/dashboard')
  })
})

function loadUpload() {
  const writes = []
  const accessChecks = []
  const termsChecks = []
  const { POST } = loadTypescriptModule('src/app/api/upload/route.ts', {
    '@/lib/server-auth': {
      assertArenaResourceAccess: async (_id, resource) => { accessChecks.push(resource) },
      assertCourtAccess: async () => {},
      AuthorizationError: Error,
    },
    '@/modules/terms/arena-terms-actions': {
      getArenaTermsStatus: async id => {
        termsChecks.push(id)
        return { accepted_at: '2026-11-20T12:00:00Z' }
      },
    },
    '@/lib/r2Client': {
      arenaBannerKey: () => 'banner.jpg',
      spaceImageKey: () => 'space.jpg',
      championshipImageKey: () => 'championship.jpg',
      uploadToR2: async (_bytes, key) => { writes.push(key); return `https://cdn.example/${key}` },
    },
  })
  async function upload(type) {
    const body = new FormData()
    body.set('type', type)
    body.set('arenaId', ARENA_ID)
    body.set('file', new File([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])], 'capa.jpg', { type: 'image/jpeg' }))
    return POST(new Request('https://arena.example/api/upload', { method: 'POST', body }))
  }
  return { upload, writes, accessChecks, termsChecks }
}

test('upload recusa o tipo championship sem checar acesso nem gravar quando bloqueado', async () => {
  for (const value of BLOCKING_VALUES) {
    await withSupabaseUrl(value, async () => {
      const { upload, writes, accessChecks, termsChecks } = loadUpload()
      const refused = await upload('championship')
      assert.equal(refused.status, 400, label(value))
      assert.deepEqual(await refused.json(), { error: 'Invalid upload fields.' })
      assert.deepEqual(writes, [])
      assert.deepEqual(accessChecks, [])
      assert.deepEqual(termsChecks, [])
      assert.equal((await upload('banner')).status, 200)
      assert.deepEqual(writes, ['banner.jpg'])
    })
  }
})

test('upload aceita o tipo championship em Homologação', async () => {
  await withSupabaseUrl(HOMOLOG_URL, async () => {
    const { upload, writes, accessChecks } = loadUpload()
    assert.equal((await upload('championship')).status, 200)
    assert.deepEqual(writes, ['championship.jpg'])
    assert.deepEqual(accessChecks, ['championships'])
  })
})

function loadCallback() {
  const athleteCalls = []
  const exchanges = []
  const { GET } = loadTypescriptModule('src/app/auth/callback/route.ts', {
    '@/lib/observability/server': { observeHttpRequest: () => ({ respond: response => response, log() {} }) },
    '@/lib/supabase/server': {
      createSupabaseServerClient: async () => ({
        auth: {
          exchangeCodeForSession: async code => { exchanges.push(code); return { error: new Error('codigo invalido') } },
          verifyOtp: async () => ({ error: new Error('token invalido') }),
        },
      }),
    },
    '@/modules/auth/actions/authActions': {
      ensureWebBackofficeAccessAction: async () => ({ success: false }),
      provisionAfterSignUpAction: async () => ({ success: false }),
    },
    '@/modules/athlete-events/callback': {
      completeAthleteEventsCallback: async (_url, next) => {
        athleteCalls.push(next)
        return new Response(null, { status: 307, headers: { location: next } })
      },
    },
  })
  const call = next => GET(new Request(`https://arena.example/auth/callback?code=abc&next=${encodeURIComponent(next)}`))
  return { call, athleteCalls, exchanges }
}

test('callback não entra no fluxo do atleta de /eventos quando bloqueado', async () => {
  for (const value of BLOCKING_VALUES) {
    await withSupabaseUrl(value, async () => {
      const { call, athleteCalls, exchanges } = loadCallback()
      const response = await call('/eventos/minhas-inscricoes')
      assert.deepEqual(athleteCalls, [], label(value))
      assert.deepEqual(exchanges, ['abc'])
      assert.match(response.headers.get('location'), /\/sign-in\?error=/)
    })
  }
})

test('callback delega /eventos ao fluxo do atleta em Local', async () => {
  await withSupabaseUrl(LOCAL_URL, async () => {
    const { call, athleteCalls, exchanges } = loadCallback()
    const response = await call('/eventos/minhas-inscricoes')
    assert.deepEqual(athleteCalls, ['/eventos/minhas-inscricoes'])
    assert.deepEqual(exchanges, [])
    assert.equal(response.headers.get('location'), '/eventos/minhas-inscricoes')
    await call('/dashboard')
    assert.deepEqual(exchanges, ['abc'])
  })
})

test('catálogo de manutenção mostra Campeonatos só quando disponível', () => {
  const { CLEANUP_MODULES, availableCleanupModules, availableCleanupGroups } = loadTypescriptModule('src/modules/data-maintenance/catalog.ts')
  const championships = CLEANUP_MODULES.find(item => item.id === 'championships')
  assert.ok(championships)
  assert.equal(availableCleanupModules(true).length, CLEANUP_MODULES.length)
  assert.equal(availableCleanupModules(false).length, CLEANUP_MODULES.length - 1)
  assert.ok(!availableCleanupModules(false).some(item => item.id === 'championships'))
  const groupStillUsed = CLEANUP_MODULES.some(item => item.id !== 'championships' && item.group === championships.group)
  assert.equal(availableCleanupGroups(false).includes(championships.group), groupStillUsed)
  assert.ok(availableCleanupGroups(true).includes(championships.group))
})

test('schema da manutenção recusa championships quando bloqueado e aceita em Homologação', async () => {
  const preview = modules => ({ arenaId: ARENA_ID, modules, reason: 'Testes finalizados', cutoff: null })
  const selection = modules => ({ arenaId: ARENA_ID, modules, cutoff: null })
  for (const value of BLOCKING_VALUES) {
    await withSupabaseUrl(value, () => {
      const { cleanupPreviewSchema, cleanupSelectionInputSchema } = loadTypescriptModule('src/modules/data-maintenance/schema.ts')
      for (const [schema, input] of [[cleanupPreviewSchema, preview], [cleanupSelectionInputSchema, selection]]) {
        const refused = schema.safeParse(input(['manual_transactions', 'championships']))
        assert.equal(refused.success, false, label(value))
        assert.equal(refused.error.issues[0].message, 'Um dos grupos selecionados não está disponível.')
        assert.equal(schema.safeParse(input(['manual_transactions'])).success, true)
      }
    })
  }
  await withSupabaseUrl(HOMOLOG_URL, () => {
    const { cleanupPreviewSchema, cleanupSelectionInputSchema } = loadTypescriptModule('src/modules/data-maintenance/schema.ts')
    assert.equal(cleanupPreviewSchema.safeParse(preview(['championships'])).success, true)
    assert.equal(cleanupSelectionInputSchema.safeParse(selection(['championships'])).success, true)
  })
})

test('página de manutenção mostra o ambiente e passa a disponibilidade calculados no servidor', async () => {
  const load = () => loadTypescriptModule('src/app/admin/maintenance/page.tsx', {
    '@/lib/server-auth': { assertPlatformSuperAdminAccess: async () => ({}) },
    '@/modules/data-maintenance/actions': { getCleanupArenas: async () => ({ success: true, data: [] }) },
    '@/modules/data-maintenance/components/MaintenanceSection': { MaintenanceSection: 'MaintenanceSection' },
  }).default
  const cases = [
    [PRODUCTION_URL, 'Produção', false],
    ['https://ci-placeholder.invalid', 'Conexão personalizada', false],
    ['http://192.168.0.10:57421', 'Conexão personalizada', false],
    [undefined, 'Conexão personalizada', false],
    [HOMOLOG_URL, 'Homologação', true],
    [LOCAL_URL, 'Local', true],
  ]
  for (const [value, environment, available] of cases) {
    await withSupabaseUrl(value, async () => {
      const page = await load()({ searchParams: Promise.resolve({}) })
      assert.equal(page.props.environment, environment, label(value))
      assert.equal(page.props.championshipsAvailable, available, label(value))
    })
  }
})

function layoutImports() {
  return {
    '@/lib/server-auth': {
      AuthorizationError: class extends Error {},
      requireWebBackofficeAccess: async () => ({ dbUserId: 'user-1' }),
      getPlatformAccessLevel: async () => null,
      hasExplicitArenaAccess: async () => true,
      assertPlatformSuperAdminAccess: async () => ({ dbUserId: 'user-1' }),
    },
    '@/lib/dashboard-bootstrap': { loadDashboardBootstrap: async () => ({ user: null, arenas: null }) },
    'next/navigation': { redirect(path) { throw new Error(`Redirect:${path}`) } },
    '@/components/dashboard/DashboardLayoutWrapper': { DashboardLayoutWrapper: 'Dashboard' },
    '@/modules/super-admin/components/SuperAdminShell': { SuperAdminShell: 'Admin' },
  }
}

test('layouts do painel e do admin passam a disponibilidade calculada no servidor', async () => {
  for (const [value, expected] of [...BLOCKING_VALUES.map(item => [item, false]), ...OPEN_VALUES.map(item => [item, true])]) {
    await withSupabaseUrl(value, async () => {
      const { default: dashboard } = loadTypescriptModule('src/app/dashboard/layout.tsx', layoutImports())
      const { default: admin } = loadTypescriptModule('src/app/admin/layout.tsx', layoutImports())
      assert.equal((await dashboard({ children: null })).props.championshipsAvailable, expected, `painel ${label(value)}`)
      assert.equal((await admin({ children: null })).props.championshipsAvailable, expected, `admin ${label(value)}`)
    })
  }
})

test('DashboardLayoutWrapper repassa a disponibilidade às duas sidebars', () => {
  const Passthrough = ({ children }) => children
  const { DashboardLayoutWrapper } = loadTypescriptModule('src/components/dashboard/DashboardLayoutWrapper.tsx', {
    '@/contexts/SidebarContext': { SidebarProvider: Passthrough, useSidebar: () => ({ isCollapsed: false }) },
    '@/contexts/ArenaContext': { ArenaProvider: Passthrough },
    './DashboardQueryProvider': { DashboardQueryProvider: Passthrough },
    '@/contexts/UserContext': { UserProvider: Passthrough },
    '@/modules/notifications/context/NotificationsContext': { NotificationsProvider: Passthrough },
    '@/components/dashboard/Sidebar': {
      Sidebar: ({ championshipsAvailable }) => createElement('nav', { 'data-championships': String(championshipsAvailable) }),
    },
    '@/components/dashboard/DashboardSubscriptionGate': { DashboardSubscriptionGate: () => null },
    '@/modules/terms/ArenaTermsNotice': { ArenaTermsNotice: () => null },
    '@/components/dashboard/WelcomeTutorialDialog': { WelcomeTutorialDialog: () => null },
    '@/components/ui/sheet': { Sheet: Passthrough, SheetContent: Passthrough },
  })
  for (const available of [false, true]) {
    const html = renderToStaticMarkup(createElement(DashboardLayoutWrapper, { championshipsAvailable: available }, 'conteudo'))
    assert.equal(html.split(`data-championships="${available}"`).length - 1, 2)
    assert.ok(!html.includes(`data-championships="${!available}"`))
  }
})

function renderSidebar({ championshipsAvailable, resources, collapsed = false }) {
  const { Sidebar } = loadTypescriptModule('src/components/dashboard/Sidebar.tsx', {
    'next/link': { __esModule: true, default: Link },
    'next/navigation': { usePathname: () => '/dashboard', useSearchParams: () => new URLSearchParams() },
    '@/contexts/SidebarContext': { useSidebar: () => ({ isCollapsed: collapsed, toggleSidebar() {} }) },
    '@/contexts/ArenaContext': {
      useArena: () => ({ selectedArena: ARENA_ID, selectedArenaDetails: { id: ARENA_ID, role: 'Gestor', isOwner: true, resources } }),
    },
    '@/contexts/UserContext': { useDbUser: () => ({ dbUser: null }) },
    '@/components/auth/UserMenu': { UserMenu: () => null },
    '@/components/shared/Logo': { Logo: () => null },
    './ArenaSelector': { ArenaSelector: () => null },
    '@/modules/notifications/components/NotificationsBell': { NotificationsBell: () => null },
    '@/lib/telemetry/client': { trackNavigation() {} },
    '@/components/ui/tooltip': tooltipStub,
  })
  return renderToStaticMarkup(createElement(Sidebar, { championshipsAvailable }))
}

test('sidebar mostra Campeonatos travado para qualquer usuário quando bloqueado', () => {
  for (const resources of [['dashboard'], ['dashboard', 'championships']]) {
    const html = renderSidebar({ championshipsAvailable: false, resources })
    assert.ok(!html.includes('href="/dashboard/campeonatos'), resources.join())
    assert.match(html, /<button[^>]*aria-disabled="true"[^>]*aria-label="Campeonatos, em breve"/)
    assert.match(html, />Campeonatos</)
    assert.match(html, /class="[^"]*md:hidden[^"]*">Em breve</)
    assert.match(html, /data-tooltip-content="" class="hidden md:block">Em breve</)
    assert.match(html, /lucide-lock/)
  }
  const collapsed = renderSidebar({ championshipsAvailable: false, resources: ['dashboard'], collapsed: true })
  assert.match(collapsed, /aria-label="Campeonatos, em breve"/)
  assert.match(collapsed, /lucide-lock/)
  assert.ok(!collapsed.includes('href="/dashboard/campeonatos'))
})

test('sidebar volta ao link de Campeonatos por recurso quando disponível', () => {
  const withResource = renderSidebar({ championshipsAvailable: true, resources: ['dashboard', 'championships'] })
  assert.ok(withResource.includes(`href="/dashboard/campeonatos/${ARENA_ID}"`))
  assert.ok(!withResource.includes('Campeonatos, em breve'))
  assert.ok(!withResource.includes('Em breve'))
  const withoutResource = renderSidebar({ championshipsAvailable: true, resources: ['dashboard'] })
  assert.ok(!withoutResource.includes('/dashboard/campeonatos'))
  assert.ok(!withoutResource.includes('Campeonatos'))
})

function renderAdminShell(championshipsAvailable) {
  const { SuperAdminShell } = loadTypescriptModule('src/modules/super-admin/components/SuperAdminShell.tsx', {
    'next/link': { __esModule: true, default: Link },
    'next/navigation': { usePathname: () => '/admin/overview' },
    '@/components/auth/UserMenu': { UserMenu: () => null },
    '@/components/ui/tooltip': tooltipStub,
  })
  return renderToStaticMarkup(createElement(SuperAdminShell, { canReturnToArena: false, championshipsAvailable }, 'conteudo'))
}

test('admin mostra Campeonatos travado quando bloqueado e link quando disponível', () => {
  const locked = renderAdminShell(false)
  assert.ok(!locked.includes('href="/admin/campeonatos"'))
  assert.match(locked, /<button[^>]*aria-disabled="true"[^>]*aria-label="Campeonatos, em breve"/)
  assert.match(locked, /class="[^"]*lg:hidden[^"]*">Em breve</)
  assert.match(locked, /data-tooltip-content="" class="hidden lg:block">Em breve</)
  assert.match(locked, /class="lucide lucide-lock[^"]*\bhidden\b[^"]*\blg:block\b/)
  assert.ok(locked.includes('href="/admin/moderation"'))
  const open = renderAdminShell(true)
  assert.ok(open.includes('href="/admin/campeonatos"'))
  assert.ok(!open.includes('Em breve'))
})

test('item travado renderiza com o tooltip real dentro do TooltipProvider', () => {
  const { TooltipProvider } = loadTypescriptModule('src/components/ui/tooltip.tsx')
  const { SuperAdminShell } = loadTypescriptModule('src/modules/super-admin/components/SuperAdminShell.tsx', {
    'next/link': { __esModule: true, default: Link },
    'next/navigation': { usePathname: () => '/admin/overview' },
    '@/components/auth/UserMenu': { UserMenu: () => null },
  })
  const html = renderToStaticMarkup(createElement(TooltipProvider, null, createElement(SuperAdminShell, { canReturnToArena: false, championshipsAvailable: false }, 'conteudo')))
  assert.match(html, /aria-label="Campeonatos, em breve"/)
  assert.ok(!html.includes('href="/admin/campeonatos"'))
})

const ATHLETE_ACTIONS = [
  ['signUpAthleteAction', 'sign_up', [{ firstName: '', lastName: 'Silva', cpf: '', email: 'atleta@example.com', password: '' }]],
  ['activateAthleteProfileAction', 'activate_profile', []],
  ['findPartnerAction', 'find_partner', [ARENA_ID, 'parceiro@example.com']],
  ['registerEntryAction', 'register_entry', [{ championshipId: ARENA_ID, categoryId: ARENA_ID, partners: [] }]],
  ['acceptGuestInviteAction', 'accept_guest_invite', [ARENA_ID]],
  ['updateGuestAction', 'update_guest', [{ registrationId: ARENA_ID, position: 2, name: 'Convidado', email: null }]],
  ['cancelRegistrationAction', 'cancel_registration', [ARENA_ID, null]],
  ['readRegistrationPaymentAction', 'read_registration_payment', [ARENA_ID]],
  ['markNotificationsReadAction', 'mark_notifications_read', [null]],
  ['createRegistrationPaymentAction', 'create_registration_payment', [ARENA_ID, 'pix']],
  ['refreshRegistrationPaymentAction', 'refresh_registration_payment', [ARENA_ID]],
  ['purchaseTicketsAction', 'purchase_tickets', [{}]],
  ['readTicketOrderPaymentAction', 'read_ticket_order_payment', [ARENA_ID]],
  ['createTicketOrderPaymentAction', 'create_ticket_order_payment', [ARENA_ID, 'pix']],
  ['refreshTicketOrderPaymentAction', 'refresh_ticket_order_payment', [ARENA_ID]],
]

function loadAthleteActions(observeServerAction) {
  const calls = []
  const recorder = name => new Proxy({}, {
    get: (_target, property) => () => {
      calls.push(`${name}.${String(property)}`)
      throw new Error(`${name}.${String(property)} não deveria rodar`)
    },
  })
  const actions = loadTypescriptModule('src/modules/athlete-events/actions.ts', {
    'next/headers': recorder('next/headers'),
    'next/cache': recorder('next/cache'),
    '@/lib/supabase/server': recorder('supabase/server'),
    '@/lib/supabase-server': recorder('supabase-server'),
    '@/lib/account-identity': recorder('account-identity'),
    '@/modules/championships/pix-edge': recorder('pix-edge'),
    './server': recorder('athlete-events/server'),
    '@/lib/observability/server': {
      observeServerAction: async context => {
        calls.push(`observe.${context.operation}`)
        return observeServerAction(context)
      },
    },
  })
  return { actions, calls }
}

test('as 15 actions exportadas do atleta começam pela trava', () => {
  const source = readFileSync(new URL('../src/modules/athlete-events/actions.ts', import.meta.url), 'utf8')
  const file = ts.createSourceFile('actions.ts', source, ts.ScriptTarget.ES2022, true)
  const exported = file.statements.filter(statement =>
    ts.isFunctionDeclaration(statement) && statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword))
  assert.deepEqual(exported.map(statement => statement.name.text), ATHLETE_ACTIONS.map(([name]) => name))
  for (const statement of exported) {
    assert.equal(statement.body.statements[0].getText(), 'if (!championshipsAvailable()) return championshipsUnavailable()', statement.name.text)
  }
})

test('actions do atleta recusam com "Campeonatos estará disponível em breve." sem tocar em nada quando bloqueado', async () => {
  for (const value of BLOCKING_VALUES) {
    await withSupabaseUrl(value, async () => {
      const { actions, calls } = loadAthleteActions(() => { throw new Error('observe não deveria rodar') })
      for (const [name, , args] of ATHLETE_ACTIONS) {
        assert.deepEqual({ ...(await actions[name](...args)) }, { success: false, error: 'Campeonatos estará disponível em breve.' }, `${label(value)} ${name}`)
      }
      assert.deepEqual(calls, [], label(value))
    })
  }
})

test('actions do atleta seguem o fluxo normal em Homologação e Local', async () => {
  for (const value of OPEN_VALUES) {
    await withSupabaseUrl(value, async () => {
      const { actions, calls } = loadAthleteActions(() => { throw new Error('passou da trava') })
      for (const [name, , args] of ATHLETE_ACTIONS) {
        await assert.rejects(actions[name](...args), /passou da trava/, `${label(value)} ${name}`)
      }
      assert.deepEqual(calls, ATHLETE_ACTIONS.map(([, operation]) => `observe.${operation}`), label(value))
    })
  }
  await withSupabaseUrl(LOCAL_URL, async () => {
    const completions = []
    const { actions, calls } = loadAthleteActions(() => ({ complete: outcome => completions.push(outcome), log() {} }))
    assert.deepEqual({ ...(await actions.signUpAthleteAction(ATHLETE_ACTIONS[0][2][0])) }, { success: false, error: 'Informe seu nome.' })
    assert.deepEqual(calls, ['observe.sign_up'])
    assert.deepEqual(completions, ['rejected'])
  })
})
