import { redirect } from 'next/navigation'
import { assertArenaResourceAccess } from '@/lib/server-auth'
import { listChampionshipsAction } from '@/modules/championships/actions'
import { ChampionshipsPageClient } from '@/modules/championships/components/ChampionshipsPageClient'
import { ChampionshipLoadError } from '@/modules/championships/components/ChampionshipLoadError'

async function loadChampionships(arenaId: string) {
  const loadedAt = Date.now()
  const result = await listChampionshipsAction(arenaId)
  return { result, loadedAt }
}

export default async function CampeonatosPage({ params }: { params: Promise<{ arenaId: string }> }) {
  const { arenaId } = await params

  try {
    await assertArenaResourceAccess(arenaId, 'championships')
  } catch {
    redirect('/dashboard/settings/arenas')
  }

  const { result: res, loadedAt } = await loadChampionships(arenaId)

  if (!res.success) {
    return <ChampionshipLoadError title="Não foi possível carregar os campeonatos." message={res.error} retryHref={`/dashboard/campeonatos/${arenaId}`} />
  }

  return <ChampionshipsPageClient key={arenaId} arenaId={arenaId} championships={res.data} now={loadedAt} />
}
