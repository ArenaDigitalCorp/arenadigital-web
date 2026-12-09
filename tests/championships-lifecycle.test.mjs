import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const lifecycle = loadTypescriptModule('src/modules/championships/lifecycle.ts')

const plain = value => JSON.parse(JSON.stringify(value))

function subject(overrides = {}) {
  return { status: 'published', blocked_at: null, archived_at: null, registrations_closed_at: null, ...overrides }
}

function visible(overrides, options) {
  const items = lifecycle.menuItems(subject(overrides), options)
  return Object.entries(items)
    .filter(([, value]) => value)
    .map(([key, value]) => (typeof value === 'string' ? `${key}:${value}` : key))
}

test('draft menu offers publishing and deleting, never public page or lifecycle moves', () => {
  assert.deepEqual(plain(visible({ status: 'draft' })), ['edit', 'duplicate', 'publish', 'cancel', 'deleteDraft'])
})

test('published menu toggles registrations and can finish, revert or cancel', () => {
  assert.deepEqual(plain(visible({ status: 'published' })), [
    'manage',
    'edit',
    'manageRegistrations',
    'publicPage',
    'duplicate',
    'registrations:close',
    'finish',
    'revert',
    'cancel',
  ])
  assert.equal(lifecycle.menuItems(subject({ registrations_closed_at: '2026-12-06T12:00:00Z' })).registrations, 'reopen')
})

test('in progress menu can finish or cancel but no longer reverts or toggles registrations', () => {
  assert.deepEqual(plain(visible({ status: 'in_progress' })), ['manage', 'edit', 'manageRegistrations', 'publicPage', 'duplicate', 'finish', 'cancel'])
})

test('finished menu reopens or archives, and archiving removes both plus the public page', () => {
  assert.deepEqual(plain(visible({ status: 'finished' })), ['manage', 'manageRegistrations', 'publicPage', 'duplicate', 'reopen', 'archive'])
  assert.deepEqual(plain(visible({ status: 'finished', archived_at: '2026-12-06T12:00:00Z' })), ['manage', 'manageRegistrations', 'duplicate'])
})

test('cancelled menu only archives, once', () => {
  assert.deepEqual(plain(visible({ status: 'cancelled' })), ['manage', 'manageRegistrations', 'duplicate', 'archive'])
  assert.deepEqual(plain(visible({ status: 'cancelled', archived_at: '2026-12-06T12:00:00Z' })), ['manage', 'manageRegistrations', 'duplicate'])
})

test('platform block hides the public page and the detail header omits manage', () => {
  assert.equal(lifecycle.menuItems(subject({ blocked_at: '2026-12-06T12:00:00Z' })).publicPage, false)
  assert.equal(lifecycle.menuItems(subject(), { includeManage: false }).manage, false)
})

test('finish confirmation warns about matches still without result', () => {
  assert.equal(
    lifecycle.confirmCopy('finish', { name: 'Copa', pending_matches: 0 }).description,
    'O status passa para Concluído e os resultados ficam publicados como finais.',
  )
  assert.match(lifecycle.confirmCopy('finish', { name: 'Copa', pending_matches: 1 }).description, /Ainda há 1 partida sem resultado\.$/)
  assert.match(lifecycle.confirmCopy('finish', { name: 'Copa', pending_matches: 3 }).description, /Ainda há 3 partidas sem resultado\.$/)
})

test('delete confirmation quotes the trimmed name and falls back for blank drafts', () => {
  assert.equal(lifecycle.confirmCopy('delete', { name: '  Copa  ' }).description, '"Copa" será removido. Esta ação não pode ser desfeita.')
  assert.equal(lifecycle.confirmCopy('delete', { name: '   ' }).description, '"Sem nome" será removido. Esta ação não pode ser desfeita.')
})

test('every confirmation has a title, action label and success toast', () => {
  for (const kind of ['publish', 'finish', 'reopen', 'revert', 'archive', 'delete']) {
    const copy = lifecycle.confirmCopy(kind, { name: 'Copa' })
    assert.ok(copy.title && copy.description && copy.confirmLabel && copy.success, kind)
  }
  assert.equal(lifecycle.duplicatedToast('CMP-0042'), 'Cópia criada como rascunho (CMP-0042).')
})
