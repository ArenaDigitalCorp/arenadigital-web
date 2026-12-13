import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const fields = loadTypescriptModule('src/modules/championships/components/ChampionshipFields.tsx', {
  '@/components/ui/button': { Button: 'button' },
  '@/components/ui/image-upload': { ImageUpload: () => null },
  '@/components/ui/input': { Input: 'input' },
  '@/components/ui/textarea': { Textarea: 'textarea' },
  '@/components/ui/label': { Label: 'label' },
  '@/lib/utils': { cn: (...names) => names.filter(Boolean).join(' ') },
  'lucide-react': { Trash2: 'svg', Loader2: 'svg', Check: 'svg' },
})

const draft = {
  name: '',
  description: '',
  bannerUrl: '',
  organizerDisplayName: '',
  targetAudience: '',
  ageRangeLabel: '',
  contactPhone: '',
  contactEmail: '',
  startsAt: '',
  endsAt: '',
  locationKind: 'other',
  locationDetails: '',
  participationMode: 'free',
  maxEntriesPerAthlete: '',
  regulation: '',
  cancellationPolicy: '',
}

const render = (component, props = {}) => renderToStaticMarkup(createElement(component, { draft, onChange: () => {}, ...props }))
const placeholderOf = (html, pattern) => html.match(new RegExp(`<(?:input|textarea)[^>]*${pattern}[^>]*>`))?.[0].match(/placeholder="([^"]*)"/)?.[1] ?? null

test('every text field of the championship wizard shows an example while empty', () => {
  const basic = render(fields.BasicFields, { bannerFile: null, onBannerFile: () => {}, descriptionRequired: true })
  for (const id of ['championship-name', 'championship-description', 'championship-organizer', 'championship-audience', 'championship-age', 'championship-phone', 'championship-email']) {
    assert.match(placeholderOf(basic, `id="${id}"`) ?? '', /^Ex\.: \S/, id)
  }
  assert.match(basic, /Obrigatória, com pelo menos 10 caracteres\. Conte o que o atleta precisa saber antes de se inscrever\./)

  assert.match(placeholderOf(render(fields.ScheduleFields), 'id="championship-location"') ?? '', /^Ex\.: .*Florianópolis\/SC$/)
  assert.match(
    placeholderOf(render(fields.ScheduleFields, { draft: { ...draft, locationKind: 'arena' } }), 'id="championship-location"') ?? '',
    /^Ex\.: quadras 1 a 4/,
  )
  assert.equal(placeholderOf(render(fields.ParticipationFields), 'id="championship-max-entries"'), 'Ex.: 2')

  const regulation = render(fields.RegulationFields)
  assert.match(placeholderOf(regulation, 'aria-label="Regulamento"') ?? '', /^Ex\.:\n• .+W\.O\./s)
  assert.match(placeholderOf(regulation, 'aria-label="Política de cancelamento"') ?? '', /^Ex\.: Cancelamentos até 7 dias/)
  assert.match(regulation, /Regras de disputa, pontuação, W\.O\. e conduta\. Opcional, mas recomendado\./)
  assert.match(regulation, /Texto exibido ao atleta\. O estorno de inscrição paga é decidido pela arena em cada cancelamento\./)
})
