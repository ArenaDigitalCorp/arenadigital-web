import type { Metadata } from 'next'
import type { ChampionshipStatus } from '@/modules/championships/types'

const SITE_SUFFIX = ' | Arena Digital'
const NOT_INDEXED: Metadata['robots'] = { index: false }

type MetadataSource = { name: string; description: string | null; status: ChampionshipStatus }

export function championshipMetadata(championship: MetadataSource | null): Metadata {
  if (!championship) return {}
  const description = championship.description?.slice(0, 160) ?? undefined
  if (championship.status === 'cancelled') {
    return { title: `${championship.name} (Cancelado)${SITE_SUFFIX}`, description, robots: NOT_INDEXED }
  }
  return { title: `${championship.name}${SITE_SUFFIX}`, description }
}

export function bracketMetadata(championship: Pick<MetadataSource, 'status'> | null): Metadata {
  if (championship?.status === 'cancelled') return { title: `Chave (Cancelado)${SITE_SUFFIX}`, robots: NOT_INDEXED }
  return { title: `Chave${SITE_SUFFIX}` }
}
