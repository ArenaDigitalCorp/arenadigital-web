import { notFound, redirect } from 'next/navigation'
import { assertArenaResourceAccess } from '@/lib/server-auth'
import { getChampionshipCatalogAction } from '@/modules/championships/catalog'
import { getCircuitAction, getCircuitRankingAction } from '@/modules/championships/circuit-actions'
import { circuitTabFrom } from '@/modules/championships/circuit-view'
import { ChampionshipLoadError } from '@/modules/championships/components/ChampionshipLoadError'
import { CircuitDetail } from '@/modules/championships/components/CircuitDetail'

const NOT_FOUND = 'Circuito não encontrado.'

export default async function CircuitoPage({
  params,
  searchParams,
}: {
  params: Promise<{ arenaId: string; circuitId: string }>
  searchParams: Promise<{ aba?: string | string[] }>
}) {
  const { arenaId, circuitId } = await params
  const { aba } = await searchParams

  try {
    await assertArenaResourceAccess(arenaId, 'championships')
  } catch {
    redirect('/dashboard/settings/arenas')
  }

  const retryHref = `/dashboard/campeonatos/${arenaId}/circuitos/${circuitId}`
  const circuit = await getCircuitAction(arenaId, circuitId)
  if (!circuit.success) {
    if (circuit.error === NOT_FOUND) notFound()
    return <ChampionshipLoadError title="Não foi possível carregar o circuito." message={circuit.error} retryHref={retryHref} />
  }

  const [catalog, ranking] = await Promise.all([getChampionshipCatalogAction(arenaId), getCircuitRankingAction(arenaId, circuitId)])
  if (!catalog.success) {
    return <ChampionshipLoadError title="Não foi possível carregar o circuito." message={catalog.error} retryHref={retryHref} />
  }

  return (
    <CircuitDetail
      key={circuit.data.id}
      arenaId={arenaId}
      sports={catalog.data.sports}
      initial={circuit.data}
      initialRanking={ranking.success ? ranking.data : null}
      rankingError={ranking.success ? null : ranking.error}
      initialTab={circuitTabFrom(aba)}
    />
  )
}
