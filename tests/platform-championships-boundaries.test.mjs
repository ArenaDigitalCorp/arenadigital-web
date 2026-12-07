import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'

const repo = fileURLToPath(new URL('../', import.meta.url))

function sourceFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

const files = [
  ...sourceFiles(join(repo, 'src/modules/platform-championships')),
  ...sourceFiles(join(repo, 'src/app/admin/campeonatos')),
  join(repo, 'src/modules/championships/components/PlatformBlockNotice.tsx'),
].map(path => ({ path: relative(repo, path), source: readFileSync(path, 'utf8') }))

const read = path => readFileSync(join(repo, path), 'utf8')

function parse(path, source) {
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  return ts.createSourceFile(path, source, ts.ScriptTarget.ES2022, true, kind)
}

function commentsIn(path, source) {
  const found = new Set()
  const visit = node => {
    for (const range of [...(ts.getLeadingCommentRanges(source, node.pos) ?? []), ...(ts.getTrailingCommentRanges(source, node.end) ?? [])]) {
      found.add(source.slice(range.pos, range.end))
    }
    ts.forEachChild(node, visit)
  }
  visit(parse(path, source))
  return [...found]
}

test('platform championship sources have no comments', () => {
  for (const { path, source } of files) {
    assert.deepEqual(commentsIn(path, source), [], `${path} has comments`)
  }
})

test('platform championship tables are reached only through RPCs', () => {
  for (const { path, source } of files) {
    assert.doesNotMatch(source, /\.from\(\s*['"`]/, `${path} reads a table directly`)
    assert.doesNotMatch(source, /getSupabaseAdmin|SUPABASE_SERVICE_ROLE/, `${path} uses the service role`)
  }
})

test('every exported platform action asserts super admin access first', () => {
  const path = 'src/modules/platform-championships/actions.ts'
  const source = read(path)
  assert.match(source, /^"use server"/)
  const file = parse(path, source)
  const declarations = file.statements.filter(
    statement =>
      ts.isFunctionDeclaration(statement) &&
      statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword),
  )
  assert.deepEqual(
    declarations.map(declaration => declaration.name?.getText()).sort(),
    [
      'addChampionshipNote',
      'getPlatformChampionship',
      'getPlatformTicketFee',
      'listPlatformChampionships',
      'setChampionshipBlock',
      'setPlatformTicketFee',
    ],
  )
  for (const declaration of declarations) {
    const name = declaration.name?.getText()
    assert.ok(declaration.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword), `${name} must be async`)
    assert.equal(declaration.body?.statements[0]?.getText(), 'await assertPlatformSuperAdminAccess()', `${name} must assert access first`)
  }
  const otherExports = file.statements.filter(statement => {
    if (ts.isExportDeclaration(statement) || ts.isExportAssignment(statement)) return true
    const exported = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)
    return exported && !ts.isFunctionDeclaration(statement)
  })
  assert.deepEqual(otherExports.map(statement => statement.getText().split('\n')[0]), [])
})

test('admin championship pages are server components', () => {
  for (const path of ['src/app/admin/campeonatos/page.tsx', 'src/app/admin/campeonatos/[id]/page.tsx']) {
    const source = read(path)
    assert.doesNotMatch(source, /^['"]use client['"]/, path)
    assert.match(source, /from "@\/modules\/platform-championships\/actions"/, path)
  }
  for (const path of ['src/app/admin/campeonatos/error.tsx', 'src/app/admin/campeonatos/[id]/error.tsx']) {
    assert.match(read(path), /^"use client"/, path)
  }
})

test('super admin navigation lists the championships section', () => {
  const shell = read('src/modules/super-admin/components/SuperAdminShell.tsx')
  assert.match(shell, /href: "\/admin\/campeonatos", label: "Campeonatos"/)
})

test('gestor screens surface the platform block', () => {
  for (const path of [
    'src/modules/championships/components/ChampionshipDetail.tsx',
    'src/modules/championships/components/ChampionshipWizard.tsx',
  ]) {
    assert.match(read(path), /<PlatformBlockNotice blockedAt=/, path)
  }
  assert.match(read('src/modules/championships/components/ChampionshipsPageClient.tsx'), /item\.blocked_at &&/)
  assert.match(read('src/modules/championships/components/PlatformBlockNotice.tsx'), /role="alert"/)
})
