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

test('repeated e-mails are detected after trimming and case folding, ignoring blanks', () => {
  assert.equal(composition.repeatedEmail(['a@x.com', 'b@x.com', '']), false)
  assert.equal(composition.repeatedEmail(['a@x.com', ' A@X.com ']), true)
  assert.equal(composition.repeatedEmail(['', '  ', 'a@x.com']), false)
})
