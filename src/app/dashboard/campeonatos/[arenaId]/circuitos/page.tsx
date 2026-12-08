import { redirect } from 'next/navigation'
import { assertArenaResourceAccess } from '@/lib/server-auth'
import { getChampionshipCatalogAction } from '@/modules/championships/catalog'
import { listCircuitsAction } from '@/modules/championships/circuit-actions'
import { ChampionshipLoadError } from '@/modules/championships/components/ChampionshipLoadError'
import { CircuitsPageClient } from '@/modules/championships/components/CircuitsPageClient'

export default async function CircuitosPage({ params }: { params: Promise<{ arenaId: string }> }) {
  const { arenaId } = await params

  try {
    await assertArenaResourceAccess(arenaId, 'championships')
  } catch {
    redirect('/dashboard/settings/arenas')
  }

  const retryHref = `/dashboard/campeonatos/${arenaId}/circuitos`
  const [circuits, catalog] = await Promise.all([listCircuitsAction(arenaId), getChampionshipCatalogAction(arenaId)])
  if (!circuits.success) {
    return <ChampionshipLoadError title="Não foi possível carregar os circuitos." message={circuits.error} retryHref={retryHref} />
  }
  if (!catalog.success) {
    return <ChampionshipLoadError title="Não foi possível carregar os circuitos." message={catalog.error} retryHref={retryHref} />
  }

  return <CircuitsPageClient key={arenaId} arenaId={arenaId} circuits={circuits.data} sports={catalog.data.sports} />
}
