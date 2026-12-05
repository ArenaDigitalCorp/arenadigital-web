import type { Championship } from './types'

export interface ReadinessItem {
  key: string
  label: string
  ok: boolean
  blocking: boolean
}

export function publishChecklist(championship: Championship): ReadinessItem[] {
  const categories = championship.categories.filter(category => !category.archived_at)
  const items: ReadinessItem[] = [
    ...(championship.blocked_at
      ? [{ key: 'platform', label: 'Publicação liberada pela plataforma', ok: false, blocking: true }]
      : []),
    { key: 'start', label: 'Data de início definida', ok: Boolean(championship.starts_at), blocking: true },
    {
      key: 'location',
      label: championship.location_kind === 'other' ? 'Endereço do local informado' : 'Local definido',
      ok: championship.location_kind !== 'other' || Boolean(championship.location_details?.trim()),
      blocking: true,
    },
    { key: 'categories', label: 'Ao menos uma categoria cadastrada', ok: categories.length > 0, blocking: true },
  ]
  if (championship.participation_mode === 'paid') {
    items.push({
      key: 'fee',
      label: 'Valor de inscrição em ao menos uma categoria',
      ok: categories.some(category => Number(category.fee) > 0),
      blocking: true,
    })
  }
  items.push(
    { key: 'banner', label: 'Imagem de capa', ok: Boolean(championship.banner_url), blocking: false },
    { key: 'regulation', label: 'Regulamento', ok: Boolean(championship.regulation?.trim()), blocking: false },
  )
  return items
}

export function canPublish(championship: Championship): boolean {
  return championship.status === 'draft' && publishChecklist(championship).every(item => item.ok || !item.blocking)
}
