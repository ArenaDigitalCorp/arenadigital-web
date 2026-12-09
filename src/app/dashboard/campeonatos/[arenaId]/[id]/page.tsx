import { notFound, redirect } from 'next/navigation'
import { assertArenaResourceAccess } from '@/lib/server-auth'
import { getChampionshipAction } from '@/modules/championships/actions'
import { getChampionshipCatalogAction } from '@/modules/championships/catalog'
import { ChampionshipDetail } from '@/modules/championships/components/ChampionshipDetail'
import { ChampionshipLoadError } from '@/modules/championships/components/ChampionshipLoadError'
import { championshipTabFrom } from '@/modules/championships/tabs'

const NOT_FOUND = 'Campeonato não encontrado.'

export default async function CampeonatoPage({
  params,
  searchParams,
}: {
  params: Promise<{ arenaId: string; id: string }>
  searchParams: Promise<{ aba?: string | string[] }>
}) {
  const { arenaId, id } = await params
  const { aba } = await searchParams

  try {
    await assertArenaResourceAccess(arenaId, 'championships')
  } catch {
    redirect('/dashboard/settings/arenas')
  }

  const retryHref = `/dashboard/campeonatos/${arenaId}/${id}`
  const championship = await getChampionshipAction(arenaId, id)
  if (!championship.success) {
    if (championship.error === NOT_FOUND) notFound()
    return <ChampionshipLoadError title="Não foi possível carregar o campeonato." message={championship.error} retryHref={retryHref} />
  }

  const catalog = await getChampionshipCatalogAction(arenaId)
  if (!catalog.success) {
    return <ChampionshipLoadError title="Não foi possível carregar o campeonato." message={catalog.error} retryHref={retryHref} />
  }

  return (
    <ChampionshipDetail
      key={championship.data.id}
      arenaId={arenaId}
      catalog={catalog.data}
      initial={championship.data}
      initialTab={championshipTabFrom(aba)}
    />
  )
}
