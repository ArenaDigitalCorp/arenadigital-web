import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const payload = loadTypescriptModule('src/modules/championships/payload.ts')
const format = loadTypescriptModule('src/modules/athlete-events/format.ts')
const validation = loadTypescriptModule('src/modules/athlete-events/validation.ts')
const fields = loadTypescriptModule('src/modules/championships/components/ChampionshipFields.tsx', {
  '@/components/ui/button': { Button: 'button' },
  '@/components/ui/image-upload': { ImageUpload: () => null },
  '@/components/ui/input': { Input: 'input' },
  '@/components/ui/textarea': { Textarea: 'textarea' },
  '@/lib/utils': { cn: (...names) => names.filter(Boolean).join(' ') },
  'lucide-react': { Trash2: 'svg' },
})

const PHONE_ERROR = 'Informe um telefone de contato válido, com DDD ou código do país.'
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

function draft(overrides = {}) {
  return { ...payload.emptyChampionshipDraft('Arena X'), name: 'Etapa', locationKind: 'to_confirm', ...overrides }
}

test('the championship contact phone is saved in E.164, as in the rest of the app', () => {
  assert.equal(payload.validateChampionshipDraft(draft({ contactPhone: '+55 (48) 99642-6091' })).payload.contact_phone, '+5548996426091')
  assert.equal(payload.validateChampionshipDraft(draft({ contactPhone: '(48) 3333-4444' })).payload.contact_phone, '+554833334444')
  assert.equal(payload.validateChampionshipDraft(draft({ contactPhone: '+1 202 555 0123' })).payload.contact_phone, '+12025550123')
  assert.equal(payload.validateChampionshipDraft(draft({ contactPhone: '   ' })).payload.contact_phone, null)
})

test('an incomplete or textual contact phone is refused instead of being repaired', () => {
  assert.equal(payload.validateChampionshipDraft(draft({ contactPhone: '(48) 9964' })).error, PHONE_ERROR)
  assert.equal(payload.validateChampionshipDraft(draft({ contactPhone: 'ligar na arena' })).error, PHONE_ERROR)
  assert.equal(payload.championshipPayload(draft({ contactPhone: ' ligar na arena ' })).contact_phone, 'ligar na arena')
})

test('the server schema normalizes a phone sent without the mask', () => {
  const valid = payload.validateChampionshipDraft(draft()).payload
  assert.equal(payload.championshipPayloadSchema.parse({ ...valid, contact_phone: '48 99642-6091' }).contact_phone, '+5548996426091')
  assert.equal(payload.championshipPayloadSchema.parse({ ...valid, contact_phone: null }).contact_phone, null)
  assert.equal(payload.championshipPayloadSchema.safeParse({ ...valid, contact_phone: '99642-6091' }).success, false)
})

test('a saved phone and the same phone retyped with the mask compare as unchanged', () => {
  const stored = payload.championshipPayload(draft({ contactPhone: '+5548996426091' }))
  const retyped = payload.championshipPayload(draft({ contactPhone: '+55 (48) 99642-6091' }))
  assert.equal(JSON.stringify(retyped), JSON.stringify(stored))
})

test('the contact e-mail is trimmed and lowercased, as in the rest of the app', () => {
  assert.equal(payload.validateChampionshipDraft(draft({ contactEmail: ' Org@Arena.COM ' })).payload.contact_email, 'org@arena.com')
  assert.equal(payload.validateChampionshipDraft(draft({ contactEmail: '' })).payload.contact_email, null)
  assert.equal(payload.validateChampionshipDraft(draft({ contactEmail: 'sem-arroba' })).error, 'E-mail de contato inválido.')
})

test('the contact phone field uses the app phone mask and shows the saved number formatted', () => {
  const html = renderToStaticMarkup(
    createElement(fields.BasicFields, {
      draft: draft({ contactPhone: '+5548996426091' }),
      onChange: () => {},
      bannerFile: null,
      onBannerFile: () => {},
      descriptionRequired: true,
    }),
  )
  const input = html.match(/<input[^>]*id="championship-phone"[^>]*>/)?.[0] ?? ''
  assert.match(input, /type="tel"/)
  assert.match(input, /inputMode="tel"|inputmode="tel"/)
  assert.match(input, /value="\+55 \(48\) 99642-6091"/)
})

test('public phone links dial the canonical number', () => {
  assert.equal(format.phoneHref('+55 (48) 99642-6091'), 'tel:+5548996426091')
  assert.equal(format.phoneHref('(48) 99642-6091'), 'tel:+5548996426091')
  assert.equal(format.phoneHref('+1 202 555 0123'), 'tel:+12025550123')
  assert.equal(format.phoneHref('(48) 9964'), 'tel:489964')
})

test('athlete sign-up accepts a CPF with or without the mask and refuses hidden letters', () => {
  const valid = {
    firstName: 'Ana',
    lastName: 'Souza',
    cpf: '529.982.247-25',
    email: 'ana@example.com',
    password: 'Senha!Forte123',
    acceptedTerms: true,
    next: null,
  }
  assert.equal(validation.validateAthleteSignUp(valid), null)
  assert.equal(validation.validateAthleteSignUp({ ...valid, cpf: '52998224725' }), null)
  assert.equal(validation.validateAthleteSignUp({ ...valid, cpf: 'abc52998224725' }), 'Informe um CPF válido.')
  assert.match(source('src/modules/athlete-events/actions.ts'), /const cpf = normalizeCpf\(input\.cpf\)/)
})

test('championship screens show phones with formatPhone, never the raw value', () => {
  const files = [
    'src/modules/championships/components/ParticipantsPanel.tsx',
    'src/modules/championships/components/RegistrationDialogs.tsx',
    'src/modules/championships/components/RegistrationsPanel.tsx',
    'src/modules/championships/components/ChampionshipSummary.tsx',
    'src/modules/championships/reports.ts',
    'src/app/admin/campeonatos/[id]/page.tsx',
    'src/app/eventos/[id]/page.tsx',
    'src/app/arena/[slug]/page.tsx',
  ]
  for (const file of files) {
    const text = source(file)
    assert.match(text, /import \{ formatPhone \} from ['"]@\/lib\/brasil-document['"]/, file)
    assert.doesNotMatch(text, /\{(person|athlete|value)\.phone\}|person\.phone \?\? ''|maskPhone\(|\[championship\.contact_phone,/, file)
  }
  assert.doesNotMatch(source('src/modules/championships/components/RegistrationDialogs.tsx'), /nome ou telefone/)
})
