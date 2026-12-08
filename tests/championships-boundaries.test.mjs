import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'

const repo = fileURLToPath(new URL('../', import.meta.url))
const moduleDir = join(repo, 'src/modules/championships')
const routeDir = join(repo, 'src/app/dashboard/campeonatos')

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

function exportedFunctions(source) {
  const file = ts.createSourceFile('actions.ts', source, ts.ScriptTarget.ES2022, true)
  return file.statements.filter(
    statement =>
      ts.isFunctionDeclaration(statement) &&
      statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword),
  )
}

function firstTryStatement(declaration) {
  const [first] = declaration.body?.statements ?? []
  return first && ts.isTryStatement(first) ? first.tryBlock.statements[0]?.getText() ?? '' : ''
}

function exportsOtherThanFunctions(source) {
  const file = ts.createSourceFile('actions.ts', source, ts.ScriptTarget.ES2022, true)
  return file.statements
    .filter(statement => {
      if (ts.isExportDeclaration(statement) || ts.isExportAssignment(statement)) return true
      const exported = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)
      if (!exported) return false
      return !ts.isFunctionDeclaration(statement) && !ts.isInterfaceDeclaration(statement) && !ts.isTypeAliasDeclaration(statement)
    })
    .map(statement => statement.getText().split('\n')[0])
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

test('championship module covers every expected source file', () => {
  const paths = files.map(file => file.path)
  for (const expected of [
    'src/modules/championships/actions.ts',
    'src/modules/championships/catalog.ts',
    'src/modules/championships/server.ts',
    'src/modules/championships/ticketing-actions.ts',
    'src/modules/championships/ownership.ts',
    'src/app/dashboard/campeonatos/[arenaId]/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/[id]/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/novo/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/circuitos/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/circuitos/[circuitId]/page.tsx',
  ]) {
    assert.ok(paths.includes(expected), `${expected} is missing`)
  }
})

test('championship tables are never read or written directly', () => {
  for (const { path, source } of files) {
    assert.doesNotMatch(source, /\.from\(\s*['"`]championship/, `${path} touches a championship table directly`)
  }
})

test('service role client is limited to the read-only catalog', () => {
  for (const { path, source } of files) {
    if (path === 'src/modules/championships/catalog.ts') continue
    assert.doesNotMatch(source, /getSupabaseAdmin|SUPABASE_SERVICE_ROLE/, `${path} uses the service role`)
  }
  const catalog = read('src/modules/championships/catalog.ts')
  assert.doesNotMatch(catalog, /\.(?:insert|update|upsert|delete|rpc)\(/)
})

test('championship RPCs run with the caller session', () => {
  const server = read('src/modules/championships/server.ts')
  assert.match(server, /^import 'server-only'/)
  assert.match(server, /createSupabaseServerClient\(\)/)
  assert.doesNotMatch(server, /getSupabaseAdmin/)
})

test('every exported server action asserts the championships resource first', () => {
  for (const path of [
    'src/modules/championships/actions.ts',
    'src/modules/championships/catalog.ts',
    'src/modules/championships/ticketing-actions.ts',
    'src/modules/championships/circuit-actions.ts',
  ]) {
    const source = read(path)
    assert.match(source, /^'use server'/)
    assert.deepEqual(exportsOtherThanFunctions(source), [], `${path} exports something other than functions and types`)
    const declarations = exportedFunctions(source)
    assert.ok(declarations.length > 0)
    for (const declaration of declarations) {
      const name = declaration.name?.getText()
      assert.ok(declaration.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword), `${name} must be async`)
      assert.equal(
        firstTryStatement(declaration),
        "await assertArenaResourceAccess(arenaId, 'championships')",
        `${path}:${name} must assert access before anything else`,
      )
    }
  }
})

test('server actions never throw to the client', () => {
  const declarations = [
    'src/modules/championships/actions.ts',
    'src/modules/championships/ticketing-actions.ts',
    'src/modules/championships/circuit-actions.ts',
  ].flatMap(path => exportedFunctions(read(path)))
  for (const declaration of declarations) {
    const statements = declaration.body?.statements ?? []
    assert.equal(statements.length, 1, `${declaration.name?.getText()} must wrap its body in try/catch`)
    assert.ok(ts.isTryStatement(statements[0]))
    assert.match(statements[0].catchClause?.getText() ?? '', /return championshipFailure\(/)
  }
})

test('circuit actions prove the circuit or stage belongs to the arena before any other RPC', () => {
  const source = read('src/modules/championships/circuit-actions.ts')
  const declarations = exportedFunctions(source)
  for (const declaration of declarations) {
    const name = declaration.name?.getText()
    const body = declaration.body?.getText() ?? ''
    const rpc = body.indexOf('championshipRpc(')
    if (name === 'listCircuitsAction') {
      assert.match(body, /championshipRpc\('list_arena_championship_circuits', \{ p_arena_id: arenaId \}\)/)
      continue
    }
    const ownership = Math.min(...['ownedCircuit(', 'ownedChampionship('].map(call => body.indexOf(call)).filter(index => index >= 0))
    assert.ok(Number.isFinite(ownership), `${name} must check ownership`)
    assert.ok(rpc === -1 || ownership < rpc, `${name} must check ownership before calling an RPC`)
  }
  assert.match(source, /async function ownedCircuit[\s\S]*?sameArenaCircuit\(arenaId,/)
})

test('championship pages gate on the resource and fall back to the arena list', () => {
  for (const path of [
    'src/app/dashboard/campeonatos/[arenaId]/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/[id]/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/novo/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/circuitos/page.tsx',
    'src/app/dashboard/campeonatos/[arenaId]/circuitos/[circuitId]/page.tsx',
  ]) {
    const source = read(path)
    assert.match(source, /assertArenaResourceAccess\(arenaId, 'championships'\)/, path)
    assert.match(source, /redirect\('\/dashboard\/settings\/arenas'\)/, path)
  }
})

test('server pages do not import runtime helpers from client modules', () => {
  const clientModules = new Set(
    files.filter(file => /^'use client'/.test(file.source)).map(file => file.path.replace(/\.(ts|tsx)$/, '')),
  )
  for (const { path, source } of files.filter(file => file.path.endsWith('page.tsx'))) {
    assert.doesNotMatch(source, /^'use client'/, `${path} must stay a server component`)
    for (const match of source.matchAll(/import\s+\{([^}]*)\}\s+from\s+'@\/(modules\/championships\/[^']+)'/g)) {
      if (!clientModules.has(`src/${match[2]}`)) continue
      const names = match[1].split(',').map(name => name.trim()).filter(Boolean)
      for (const name of names) {
        assert.match(name, /^(?:type\s|[A-Z])/, `${path} imports ${name} from client module ${match[2]}`)
      }
    }
  }
})

test('banner uploads require the championships resource and stay under the arena prefix', () => {
  const route = read('src/app/api/upload/route.ts')
  assert.match(route, /championship:\s*"championships"/)
  assert.match(read('src/lib/r2Client.ts'), /`arenas\/\$\{arenaId\}\/championships\/\$\{filename\}`/)
})

test('championship sources carry no comments', () => {
  for (const { path, source } of files) {
    assert.deepEqual(commentsIn(path, source), [], `${path} has comments`)
  }
})

function exportedFunctionBody(path, name) {
  const declaration = exportedFunctions(read(path)).find(item => item.name?.getText() === name)
  assert.ok(declaration, `${name} is missing from ${path}`)
  return declaration.body?.getText() ?? ''
}

test('competition actions confirm the category belongs to the arena before any write', () => {
  const writes = {
    getCategoryCompetitionAction: null,
    generateDrawAction: 'persist_championship_category_draw',
    discardDrawAction: 'discard_championship_category_draw',
    recordResultAction: 'record_championship_match_result',
    reopenResultAction: 'reopen_championship_match_result',
  }
  for (const [name, rpc] of Object.entries(writes)) {
    const body = exportedFunctionBody('src/modules/championships/actions.ts', name)
    const owned = body.indexOf('ownedCompetition(arenaId, ')
    assert.ok(owned > 0, `${name} must load the category through ownedCompetition`)
    if (!rpc) continue
    const call = body.indexOf(`championshipRpc('${rpc}'`)
    assert.ok(call > owned, `${name} must check ownership before ${rpc}`)
    assert.match(body, /p_expected_revision: parsed\.expectedRevision/, `${name} must send the expected revision`)
    assert.match(body, /p_operation_id: parsed\.operationId/, `${name} must send the operation id`)
  }
  for (const name of ['recordResultAction', 'reopenResultAction']) {
    assert.match(
      exportedFunctionBody('src/modules/championships/actions.ts', name),
      /current\.matches\.some\(match => match\.id === parsed\.matchId\)/,
      `${name} must reject matches from other categories`,
    )
  }
})

test('draws are generated on the server, seeded by the operation id', () => {
  assert.match(exportedFunctionBody('src/modules/championships/actions.ts', 'generateDrawAction'), /seed: parsed\.operationId/)
  for (const { path, source } of files.filter(file => /^'use client'/.test(file.source))) {
    assert.doesNotMatch(source, /from '\.\.?\/(?:\.\.\/)?(?:bracket\/generate|server)'/, `${path} must not import the generator or the RPC client`)
  }
})

test('arena refund processing confirms ownership before calling the Pix Edge function', () => {
  const declarations = exportedFunctions(read('src/modules/championships/actions.ts'))
  const action = declarations.find(declaration => declaration.name?.getText() === 'processChampionshipRefundsAction')
  assert.ok(action, 'processChampionshipRefundsAction is missing')
  const body = action.getText()
  const owned = body.indexOf('ownedChampionship(arenaId, championshipId)')
  const invoke = body.indexOf("invokeChampionshipPix<")
  assert.ok(owned > 0 && invoke > owned, 'ownership must be checked before the Edge call')
  assert.match(body, /action: 'process-refunds', championshipId/)
  const list = declarations.find(declaration => declaration.name?.getText() === 'listPendingRefundsAction')
  assert.ok(list, 'listPendingRefundsAction is missing')
  assert.match(list.getText(), /championshipRpc\('list_championship_pending_refunds', \{ p_championship_id: championshipId \}\)/)
})

test('schedule actions confirm the championship belongs to the arena before any write', () => {
  const writes = {
    getChampionshipScheduleAction: null,
    saveScheduleSettingsAction: 'save_championship_schedule_settings',
    reserveCourtWindowAction: 'reserve_championship_court_window',
    releaseCourtWindowAction: 'release_championship_court_window',
    scheduleMatchesAction: 'schedule_championship_matches',
  }
  for (const [name, rpc] of Object.entries(writes)) {
    const body = exportedFunctionBody('src/modules/championships/actions.ts', name)
    const asserted = body.indexOf("assertArenaResourceAccess(arenaId, 'championships')")
    const owned = body.indexOf('ownedSchedule(arenaId, ')
    assert.ok(asserted > 0 && owned > asserted, `${name} must assert the resource and then load the schedule through ownedSchedule`)
    if (!rpc) continue
    const call = body.indexOf(`championshipRpc('${rpc}'`)
    assert.ok(call > owned, `${name} must check ownership before ${rpc}`)
  }
  assert.match(
    exportedFunctionBody('src/modules/championships/actions.ts', 'saveScheduleSettingsAction'),
    /p_expected_revision: parsed\.expectedRevision/,
  )
  assert.match(
    exportedFunctionBody('src/modules/championships/actions.ts', 'releaseCourtWindowAction'),
    /current\.windows\.some\(window => window\.id === parsed\.windowId\)/,
  )
  assert.match(
    exportedFunctionBody('src/modules/championships/actions.ts', 'scheduleMatchesAction'),
    /parsed\.items\.every\(item => known\.has\(item\.match_id\)\)/,
  )
  const ownership = read('src/modules/championships/actions.ts')
  assert.match(ownership, /schedule\.championship\.arena_id !== arenaId/)
})

test('the schedule domain stays pure so client components can import it', () => {
  const source = read('src/modules/championships/schedule.ts')
  const imports = [...source.matchAll(/from '([^']+)'/g)].map(match => match[1])
  assert.deepEqual([...new Set(imports)].sort(), ['./competition', './types'])
  for (const path of ['SchedulePanel.tsx', 'ScheduleDialogs.tsx', 'ScheduleSettings.tsx']) {
    const component = read(`src/modules/championships/components/${path}`)
    assert.match(component, /^'use client'/, `${path} must be a client component`)
    assert.doesNotMatch(component, /from '\.\.\/server'|from '\.\.\/bracket\/generate'|createSupabase/, `${path} must not reach the server client`)
  }
})

test('ticketing actions confirm the championship belongs to the arena before writing or listing orders', () => {
  const path = 'src/modules/championships/ticketing-actions.ts'
  const scoped = {
    saveChampionshipTicketingAction: 'save_championship_ticketing',
    listTicketOrdersAction: 'list_championship_ticket_orders',
    sellTicketsAtCounterAction: 'sell_championship_tickets_at_counter',
  }
  for (const [name, rpc] of Object.entries(scoped)) {
    const body = exportedFunctionBody(path, name)
    const owned = body.indexOf('await ownedChampionship(arenaId, parsed.championshipId)')
    const call = body.indexOf(`championshipRpc('${rpc}'`)
    assert.ok(owned > 0 && call > owned, `${name} must check ownership before ${rpc}`)
  }
  assert.match(exportedFunctionBody(path, 'saveChampionshipTicketingAction'), /p_expected_revision: parsed\.expectedRevision/)
  assert.match(exportedFunctionBody(path, 'sellTicketsAtCounterAction'), /p_operation_id: parsed\.operationId/)
  assert.match(exportedFunctionBody(path, 'listTicketOrdersAction'), /p_limit: TICKET_ORDERS_PAGE_SIZE/)
  assert.match(
    exportedFunctionBody(path, 'listPendingTicketRefundsAction'),
    /championshipRpc\('list_championship_ticket_order_pending_refunds', \{ p_championship_id: championshipId \}\)/,
  )
  const ownership = read('src/modules/championships/ownership.ts')
  assert.match(ownership, /^import 'server-only'/)
  assert.match(ownership, /championship\.arena_id !== arenaId/)
})

test('arena refund processing returns the pending ticket refunds next to the registration ones', () => {
  const body = exportedFunctionBody('src/modules/championships/actions.ts', 'processChampionshipRefundsAction')
  assert.match(body, /ticketRefunds: result\.ticketRefunds \?\? \[\]/)
})
