import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import {
  canAccessArenaBackoffice,
  canManageArena,
  canManageArenaSubscription,
} from '../src/lib/arena-permissions.ts'

const subjects = {
  owner: { isOwner: true, role: 'Owner' },
  manager: { isOwner: false, role: 'Gestor' },
  attendant: { isOwner: false, role: 'Atendente' },
  cashier: { isOwner: false, role: 'Caixa' },
}

async function source(relativePath) {
  return readFile(new URL(`../${relativePath}`, import.meta.url), 'utf8')
}

function exportedFunctionBody(contents, functionName) {
  const start = contents.indexOf(`export async function ${functionName}`)
  assert.notEqual(start, -1, `${functionName} must exist`)
  const next = contents.indexOf('\nexport async function ', start + 1)
  return contents.slice(start, next === -1 ? contents.length : next)
}

test('arena capability matrix keeps management and ownership boundaries explicit', () => {
  assert.equal(canManageArena(subjects.owner), true)
  assert.equal(canManageArena(subjects.manager), true)
  assert.equal(canManageArena(subjects.attendant), false)
  assert.equal(canManageArena(subjects.cashier), false)

  assert.equal(canAccessArenaBackoffice(subjects.attendant), true)
  assert.equal(canAccessArenaBackoffice(subjects.cashier), false)

  assert.equal(canManageArenaSubscription(subjects.owner), true)
  assert.equal(canManageArenaSubscription(subjects.manager), true)
})

test('platform identities require explicit ownership or membership to access arenas', async () => {
  const serverAuth = await source('src/lib/server-auth.ts')
  assert.match(serverAuth, /Platform administrators cannot access customer arena backoffices/)
  assert.doesNotMatch(serverAuth, /role: 'PlatformAdmin'/)
  assert.match(serverAuth, /if \(!access\.isOwner\)/)

  const arenaAccess = exportedFunctionBody(serverAuth, 'assertArenaAccess')
  assert.doesNotMatch(arenaAccess, /Super administrators can only access/)
  assert.match(arenaAccess, /fetchArenaMembershipByArenaAndUser/)

  const arenasApi = await source('src/lib/accessible-arenas.ts')
  assert.match(arenasApi, /fetchArenaMembershipsByUser\(supabase, dbUserId, true\)/)
  assert.doesNotMatch(arenasApi, /platformArenasResult|role: 'PlatformAdmin'/)

  const adminArenaPage = await source('src/app/admin/arenas/[id]/page.tsx')
  assert.doesNotMatch(adminArenaPage, /\/dashboard\/arenas\/\$\{arena\.id\}/)
})

test('tenant screens check their corresponding ACL resource', async () => {
  const pages = [
    'src/app/dashboard/arenas/[id]/spaces/new/page.tsx',
    'src/app/dashboard/arenas/[id]/spaces/[spaceId]/edit/page.tsx',
    'src/app/dashboard/finance/[arenaId]/page.tsx',
    'src/app/dashboard/reports/[arenaId]/clientes-overview/page.tsx',
    'src/app/dashboard/reports/[arenaId]/status-pagamentos/page.tsx',
    'src/app/dashboard/settings/products/[id]/page.tsx',
    'src/app/dashboard/settings/users/[arenaId]/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/novo/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/[id]/page.tsx',
  ]

  const resources = ['spaces', 'spaces', 'finance.overview', 'reports.customers', 'reports.payments', 'catalog', 'settings.users', 'championships', 'championships', 'championships']
  for (const [index, page] of pages.entries()) {
    const contents = await source(page)
    assert.match(contents, new RegExp((resources[index] === 'settings.users' ? 'assertArenaAdminAccess' : 'assertArenaResourceAccess') + "\\((?:arenaId|id), '" + resources[index] + "'"), page)
  }

  const arenaClient = await source('src/modules/arenas/components/ArenaDetailPageClient.tsx')
  assert.match(arenaClient, /canManage && activeTab === 'espacos'/)
  assert.match(arenaClient, /canManage && activeTab === 'cadastro'/)

  const stationsClient = await source('src/modules/stations/components/StationsPageClient.tsx')
  assert.match(stationsClient, /actions=\{canManage \?/)
})
