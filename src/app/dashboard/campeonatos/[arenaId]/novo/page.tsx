import { notFound, redirect } from 'next/navigation'
import { assertArenaResourceAccess } from '@/lib/server-auth'
import { getChampionshipAction } from '@/modules/championships/actions'
import { getChampionshipCatalogAction } from '@/modules/championships/catalog'
import { ChampionshipLoadError } from '@/modules/championships/components/ChampionshipLoadError'
import { ChampionshipWizard } from '@/modules/championships/components/ChampionshipWizard'
import type { WizardStepId } from '@/modules/championships/wizard-steps'

const NOT_FOUND = 'Campeonato não encontrado.'
const START_STEPS = new Map<string, WizardStepId>([
  ['revisao', 'review'],
  ['participacao', 'participation'],
])

export default async function NovoCampeonatoPage({
  params,
  searchParams,
}: {
  params: Promise<{ arenaId: string }>
  searchParams: Promise<{ campeonato?: string | string[]; passo?: string | string[] }>
}) {
  const { arenaId } = await params
  const { campeonato, passo } = await searchParams
  const championshipId = typeof campeonato === 'string' && campeonato ? campeonato : null

  try {
    await assertArenaResourceAccess(arenaId, 'championships')
  } catch {
    redirect('/dashboard/settings/arenas')
  }

  const retryHref = `/dashboard/campeonatos/${arenaId}/novo${championshipId ? `?campeonato=${championshipId}` : ''}`
  const catalog = await getChampionshipCatalogAction(arenaId)
  if (!catalog.success) {
    return <ChampionshipLoadError title="Não foi possível abrir o cadastro." message={catalog.error} retryHref={retryHref} />
  }

  if (!championshipId) {
    return <ChampionshipWizard arenaId={arenaId} catalog={catalog.data} initial={null} />
  }

  const championship = await getChampionshipAction(arenaId, championshipId)
  if (!championship.success) {
    if (championship.error === NOT_FOUND) notFound()
    return <ChampionshipLoadError title="Não foi possível carregar o rascunho." message={championship.error} retryHref={retryHref} />
  }
  if (championship.data.status !== 'draft') {
    redirect(`/dashboard/campeonatos/${arenaId}/${championship.data.id}?aba=configuracoes`)
  }

  return (
    <ChampionshipWizard
      key={championship.data.id}
      arenaId={arenaId}
      catalog={catalog.data}
      initial={championship.data}
      startStep={typeof passo === 'string' ? (START_STEPS.get(passo) ?? null) : null}
    />
  )
}
