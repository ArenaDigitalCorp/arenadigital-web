import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadTypescriptModule } from './helpers/load-typescript-module.mjs'

const form = loadTypescriptModule('src/modules/championships/components/form.tsx', {
  '@/components/ui/button': { Button: 'button' },
  '@/components/ui/input': { Input: 'input' },
  '@/components/ui/label': { Label: 'label' },
  '@/lib/utils': { cn: (...names) => names.filter(Boolean).join(' ') },
  'lucide-react': { Loader2: 'svg' },
})

const render = props =>
  renderToStaticMarkup(createElement(form.DateTimeFields, { onChange: () => {}, dateLabel: 'Data', timeLabel: 'Horário', ...props }))

test('the date and time hint is announced with both inputs', () => {
  const html = render({ id: 'starts', value: '2027-02-10T09:00', hint: 'Horário de Brasília.' })
  assert.match(html, /<p id="starts-hint"[^>]*>Horário de Brasília\.<\/p>/)
  assert.match(html, /<input[^>]*id="starts-date"[^>]*aria-describedby="starts-hint"/)
  assert.match(html, /<input[^>]*id="starts-time"[^>]*aria-describedby="starts-hint"/)

  const bare = render({ id: 'ends', value: '' })
  assert.doesNotMatch(bare, /aria-describedby|ends-hint/)
})
