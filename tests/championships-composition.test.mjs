import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const composition = loadTypescriptModule('src/modules/championships/composition.ts')

test('entry size follows the category composition', () => {
  assert.equal(composition.entrySize({ composition: 'single' }), 1)
  assert.equal(composition.entrySize({ composition: 'double', team_size: null }), 2)
  assert.equal(composition.entrySize({ composition: 'team', team_size: 5 }), 5)
  assert.equal(composition.entrySize({ composition: 'team', team_size: null }), 0)
})

test('composition label shows the team size when known', () => {
  assert.equal(composition.compositionLabel({ composition: 'single' }), 'Individual')
  assert.equal(composition.compositionLabel({ composition: 'double' }), 'Dupla')
  assert.equal(composition.compositionLabel({ composition: 'team', team_size: 4 }), 'Equipe de 4')
  assert.equal(composition.compositionLabel({ composition: 'team', team_size: null }), 'Equipe')
})

test('team name rules match the database', () => {
  assert.equal(composition.teamNameError('Os Imbatíveis'), null)
  assert.equal(composition.teamNameError('  Os Imbatíveis  '), null)
  assert.equal(composition.teamNameError(''), 'Dê um nome à equipe.')
  assert.equal(composition.teamNameError('   '), 'Dê um nome à equipe.')
  assert.equal(composition.teamNameError('é'.repeat(60)), null)
  assert.equal(composition.teamNameError('🏐'.repeat(60)), null)
  assert.equal(composition.teamNameError('é'.repeat(61)), 'O nome da equipe deve ter até 60 caracteres.')
  assert.equal(composition.teamNameError('Os\u0007Imbatíveis'), 'O nome da equipe tem caracteres inválidos.')
  assert.equal(composition.teamNameError('Os\u0085Imbatíveis'), 'O nome da equipe tem caracteres inválidos.')
  assert.equal(composition.teamNameError('Os\tImbatíveis'), 'O nome da equipe tem caracteres inválidos.')
})

const INVISIBLE = 'O nome da equipe tem caracteres invisíveis ou emoji composto. Use letras, números e emojis simples.'
const INVISIBLE_RANGES = [
  [0x00ad, 0x00ad],
  [0x034f, 0x034f],
  [0x115f, 0x115f],
  [0x1160, 0x1160],
  [0x180e, 0x180e],
  [0x200b, 0x200f],
  [0x202a, 0x202e],
  [0x2060, 0x206f],
  [0x2800, 0x2800],
  [0x3164, 0x3164],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
]
const inside = codePoint => INVISIBLE_RANGES.some(([first, last]) => codePoint >= first && codePoint <= last)
const hex = codePoint => `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`

test('the invisible character list is the same as the database migration', () => {
  assert.equal(
    composition.TEAM_NAME_INVISIBLE_CHARACTER.source,
    String.raw`[\u00AD\u034F\u115F\u1160\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0]`,
  )
  assert.equal(composition.TEAM_NAME_INVISIBLE_MESSAGE, INVISIBLE)
})

test('every invisible character is refused inside the team name, range by range', () => {
  for (const [first, last] of INVISIBLE_RANGES) {
    for (let codePoint = first; codePoint <= last; codePoint += 1) {
      assert.equal(composition.teamNameError(`Os${String.fromCodePoint(codePoint)}Imbatíveis`), INVISIBLE, hex(codePoint))
    }
  }
})

test('the neighbours of each invisible range stay accepted', () => {
  const neighbours = INVISIBLE_RANGES.flatMap(([first, last]) => [first - 1, last + 1]).filter(codePoint => !inside(codePoint))
  assert.deepEqual(neighbours.map(hex), [
    'U+00AC', 'U+00AE', 'U+034E', 'U+0350', 'U+115E', 'U+1161', 'U+180D', 'U+180F', 'U+200A', 'U+2010',
    'U+2029', 'U+202F', 'U+205F', 'U+2070', 'U+27FF', 'U+2801', 'U+3163', 'U+3165', 'U+FEFE', 'U+FF00', 'U+FF9F', 'U+FFA1',
  ])
  for (const codePoint of neighbours) {
    assert.equal(composition.teamNameError(`Os${String.fromCodePoint(codePoint)}Imbatíveis`), null, hex(codePoint))
  }
})

test('simple emojis pass and emojis joined with ZWJ are refused with the database text', () => {
  for (const emoji of ['❤️', '👍🏽', '🇧🇷', '⚽']) {
    assert.equal(composition.teamNameError(`Os Imbatíveis ${emoji}`), null, emoji)
    assert.equal(composition.teamNameCharacterError(`Os Imbatíveis ${emoji}`), null, emoji)
  }
  for (const emoji of ['\u{1F468}\u200D\u{1F469}\u200D\u{1F467}', '\u{1F3F3}\uFE0F\u200D\u{1F308}', '\u{1F469}\u200D\u{1F4BB}']) {
    assert.equal(composition.teamNameError(`Os Imbatíveis ${emoji}`), INVISIBLE, emoji)
    assert.equal(composition.teamNameCharacterError(`Os Imbatíveis ${emoji}`), INVISIBLE, emoji)
  }
})

test('the team name is checked after trimming, as it is sent to the database', () => {
  assert.equal(composition.teamNameError('\uFEFFOs Imbatíveis\uFEFF'), null)
  assert.equal(composition.teamNameError('\uFEFF'), 'Dê um nome à equipe.')
  assert.equal(composition.teamNameError('\u3164'), INVISIBLE)
  assert.equal(composition.teamNameError('\u2800\u2800'), INVISIBLE)
  assert.equal(composition.teamNameError(`${'é'.repeat(61)}\u200B`), 'O nome da equipe deve ter até 60 caracteres.')
  assert.equal(composition.teamNameError('Os\u0007\u200BImbatíveis'), 'O nome da equipe tem caracteres inválidos.')
})

test('repeated e-mails are detected after trimming and case folding, ignoring blanks', () => {
  assert.equal(composition.repeatedEmail(['a@x.com', 'b@x.com', '']), false)
  assert.equal(composition.repeatedEmail(['a@x.com', ' A@X.com ']), true)
  assert.equal(composition.repeatedEmail(['', '  ', 'a@x.com']), false)
})
