import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const link = loadTypescriptModule('src/modules/championships/match-link.ts')

const MATCH = '7db82fb9-569f-423f-a123-23c2523ecde6'

test('a match link is read only from #match-<uuid>, in lower case', () => {
  assert.equal(link.linkedMatchId(`#match-${MATCH}`), MATCH)
  assert.equal(link.linkedMatchId(`#match-${MATCH.toUpperCase()}`), MATCH)
  assert.equal(link.linkedMatchId(`#MATCH-${MATCH}`), MATCH)
  assert.equal(link.linkedMatchId(''), null)
  assert.equal(link.linkedMatchId('#'), null)
  assert.equal(link.linkedMatchId('#match-'), null)
  assert.equal(link.linkedMatchId('#match-123'), null)
  assert.equal(link.linkedMatchId('#match-7db82fb9-569f-423f-a123-23c2523ecdeg'), null)
  assert.equal(link.linkedMatchId(`#match-${MATCH}x`), null)
  assert.equal(link.linkedMatchId(`#match-${MATCH}/`), null)
  assert.equal(link.linkedMatchId(`#match-${MATCH}&outro=1`), null)
  assert.equal(link.linkedMatchId(`#x-match-${MATCH}`), null)
  assert.equal(link.linkedMatchId(`#${MATCH}`), null)
  assert.equal(link.linkedMatchId(`match-${MATCH}`), null)
})

const category = (id, draw_status = 'drawn') => ({ id, draw_status })

test('the search starts in the selected category and keeps the order of the others', () => {
  assert.deepEqual([...link.categorySearchOrder([category('a'), category('b'), category('c')], 'b')], ['b', 'a', 'c'])
  assert.deepEqual([...link.categorySearchOrder([category('a'), category('b', 'completed'), category('c')], 'a')], ['a', 'b', 'c'])
})

test('the search skips categories without a draw, including the selected one', () => {
  assert.deepEqual([...link.categorySearchOrder([category('a'), category('b', 'pending'), category('c')], 'c')], ['c', 'a'])
  assert.deepEqual([...link.categorySearchOrder([category('a', 'pending'), category('b'), category('c', 'completed')], 'a')], ['b', 'c'])
  assert.deepEqual([...link.categorySearchOrder([category('a', 'pending'), category('b', 'pending')], 'a')], [])
})

function lookup(hits, onCall = () => {}) {
  const calls = []
  return {
    calls,
    hasMatch: async categoryId => {
      calls.push(categoryId)
      await onCall(categoryId)
      return hits.includes(categoryId)
    },
  }
}

test('the search is sequential and stops at the first category that has the match', async () => {
  const { calls, hasMatch } = lookup(['b', 'c'])
  assert.equal(await link.findCategoryWithMatch(['a', 'b', 'c'], hasMatch, new AbortController().signal), 'b')
  assert.deepEqual(calls, ['a', 'b'])
})

test('a match that is in no category goes through all of them and finds nothing', async () => {
  const { calls, hasMatch } = lookup([])
  assert.equal(await link.findCategoryWithMatch(['a', 'b', 'c'], hasMatch, new AbortController().signal), null)
  assert.deepEqual(calls, ['a', 'b', 'c'])
})

test('a category that fails to load is skipped and the search goes on', async () => {
  const failures = [
    async categoryId => {
      if (categoryId === 'a') throw new Error('rede caiu')
      return categoryId === 'b'
    },
    categoryId => {
      if (categoryId === 'a') throw new Error('rede caiu')
      return Promise.resolve(categoryId === 'b')
    },
  ]
  for (const failing of failures) {
    const calls = []
    const hasMatch = categoryId => {
      calls.push(categoryId)
      return failing(categoryId)
    }
    assert.equal(await link.findCategoryWithMatch(['a', 'b', 'c'], hasMatch, new AbortController().signal), 'b')
    assert.deepEqual(calls, ['a', 'b'])
  }
})

test('a failure after cancelling still ends the search with nothing', async () => {
  const controller = new AbortController()
  const calls = []
  const hasMatch = async categoryId => {
    calls.push(categoryId)
    controller.abort()
    throw new Error('rede caiu')
  }
  assert.equal(await link.findCategoryWithMatch(['a', 'b'], hasMatch, controller.signal), null)
  assert.deepEqual(calls, ['a'])
})

test('a search cancelled before it starts asks nothing', async () => {
  const controller = new AbortController()
  controller.abort()
  const { calls, hasMatch } = lookup(['a'])
  assert.equal(await link.findCategoryWithMatch(['a', 'b'], hasMatch, controller.signal), null)
  assert.deepEqual(calls, [])
})

test('a late answer after cancelling is ignored and the search stops', async () => {
  const controller = new AbortController()
  const { calls, hasMatch } = lookup(['b'], categoryId => {
    if (categoryId === 'b') controller.abort()
  })
  assert.equal(await link.findCategoryWithMatch(['a', 'b', 'c'], hasMatch, controller.signal), null)
  assert.deepEqual(calls, ['a', 'b'])
})

test('cancelling while a category is loading stops before the next one', async () => {
  const controller = new AbortController()
  const { calls, hasMatch } = lookup([], categoryId => {
    if (categoryId === 'a') controller.abort()
  })
  assert.equal(await link.findCategoryWithMatch(['a', 'b', 'c'], hasMatch, controller.signal), null)
  assert.deepEqual(calls, ['a'])
})
