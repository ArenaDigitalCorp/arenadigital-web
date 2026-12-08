import { notFound, redirect } from 'next/navigation'
import { assertArenaResourceAccess } from '@/lib/server-auth'
import { getChampionshipAction } from '@/modules/championships/actions'
import { getChampionshipCatalogAction } from '@/modules/championships/catalog'
import { getCircuitAction } from '@/modules/championships/circuit-actions'
import { canCreateStage } from '@/modules/championships/circuit-view'
import { ChampionshipLoadError } from '@/modules/championships/components/ChampionshipLoadError'
import { ChampionshipWizard } from '@/modules/championships/components/ChampionshipWizard'
import type { WizardStepId } from '@/modules/championships/wizard-steps'

const NOT_FOUND = 'Campeonato não encontrado.'
const CIRCUIT_NOT_FOUND = 'Circuito não encontrado.'
const START_STEPS = new Map<string, WizardStepId>([
  ['revisao', 'review'],
  ['participacao', 'participation'],
])

export default async function NovoCampeonatoPage({
  params,
  searchParams,
}: {
  params: Promise<{ arenaId: string }>
  searchParams: Promise<{ campeonato?: string | string[]; passo?: string | string[]; circuito?: string | string[] }>
}) {
  const { arenaId } = await params
  const { campeonato, passo, circuito } = await searchParams
  const championshipId = typeof campeonato === 'string' && campeonato ? campeonato : null
  const circuitId = typeof circuito === 'string' && circuito ? circuito : null

  try {
    await assertArenaResourceAccess(arenaId, 'championships')
  } catch {
    redirect('/dashboard/settings/arenas')
  }

  const query = championshipId ? `?campeonato=${championshipId}` : circuitId ? `?circuito=${circuitId}` : ''
  const retryHref = `/dashboard/campeonatos/${arenaId}/novo${query}`
  const catalog = await getChampionshipCatalogAction(arenaId)
  if (!catalog.success) {
    return <ChampionshipLoadError title="Não foi possível abrir o cadastro." message={catalog.error} retryHref={retryHref} />
  }

  if (!championshipId && circuitId) {
    const circuit = await getCircuitAction(arenaId, circuitId)
    if (!circuit.success) {
      if (circuit.error === CIRCUIT_NOT_FOUND) notFound()
      return <ChampionshipLoadError title="Não foi possível abrir o cadastro da etapa." message={circuit.error} retryHref={retryHref} />
    }
    if (!canCreateStage(circuit.data)) redirect(`/dashboard/campeonatos/${arenaId}/circuitos/${circuit.data.id}`)
    return <ChampionshipWizard key={circuit.data.id} arenaId={arenaId} catalog={catalog.data} initial={null} stageOf={circuit.data} />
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
