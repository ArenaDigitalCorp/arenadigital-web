'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Ellipsis, ExternalLink, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { DashboardTabs } from '@/components/dashboard/DashboardTabs'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { championshipPath } from '@/modules/athlete-events/paths'
import { getChampionshipAction } from '../actions'
import type { ChampionshipCatalog } from '../catalog'
import { formatChampionshipDateTime, formatChampionshipPeriod } from '../datetime'
import { menuItems } from '../lifecycle'
import type { NextStepTarget } from '../overview'
import { championshipTabs, tabStripScrollLeft, visibleTab, type ChampionshipTab } from '../tabs'
import type { Championship } from '../types'
import { CategoryManager } from './CategoryManager'
import { ChampionshipActionsMenu } from './ChampionshipActionsMenu'
import { ChampionshipOverview } from './ChampionshipOverview'
import { ChampionshipSettings } from './ChampionshipSettings'
import { CircuitStageBadge } from './CircuitStageBadge'
import { CompetitionPanel } from './CompetitionPanel'
import { ParticipantsPanel } from './ParticipantsPanel'
import { PlatformBlockNotice } from './PlatformBlockNotice'
import { RegistrationsPanel } from './RegistrationsPanel'
import { ReportsPanel } from './ReportsPanel'
import { SchedulePanel } from './SchedulePanel'
import { EntryPanel } from './EntryPanel'
import { TicketingPanel } from './TicketingPanel'
import { Section } from './form'

const primaryButton = 'h-10 bg-arena-button font-semibold text-white shadow-sm hover:bg-arena-button-hover'

export function ChampionshipDetail({
  arenaId,
  catalog,
  initial,
  initialTab,
}: {
  arenaId: string
  catalog: ChampionshipCatalog
  initial: Championship
  initialTab: ChampionshipTab
}) {
  const router = useRouter()
  const base = `/dashboard/campeonatos/${arenaId}`
  const [championship, setChampionship] = useState(initial)
  const [requestedTab, setRequestedTab] = useState<ChampionshipTab>(initialTab)
  const [competitionCategoryId, setCompetitionCategoryId] = useState<string | null>(null)
  const tabs = useMemo(() => championshipTabs(championship), [championship])
  const visibleTabs = useMemo(() => new Set(tabs.map(item => item.value)), [tabs])
  const tab = visibleTab(requestedTab, championship)
  const tabStripRef = useRef<HTMLDivElement>(null)
  const tabStripPlaced = useRef(false)
  const headerActions = menuItems(championship, { includeManage: false })
  const wizardHref = `${base}/novo?campeonato=${championship.id}`

  useEffect(() => {
    const strip = tabStripRef.current
    const active = strip?.querySelector<HTMLElement>('[data-active]')
    const animate = tabStripPlaced.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    tabStripPlaced.current = true
    if (!strip || !active) return
    const left = tabStripScrollLeft({ scrollLeft: strip.scrollLeft, width: strip.clientWidth }, { left: active.offsetLeft, width: active.offsetWidth })
    if (left !== strip.scrollLeft) strip.scrollTo({ left, behavior: animate ? 'smooth' : 'auto' })
  }, [tab, tabs])

  function selectTab(next: ChampionshipTab) {
    setRequestedTab(next)
    const url = next === 'visao-geral' ? `${base}/${championship.id}` : `${base}/${championship.id}?aba=${next}`
    window.history.replaceState(null, '', url)
  }

  function navigate(target: NextStepTarget) {
    if (target === 'review') {
      router.push(`${wizardHref}&passo=revisao`)
      return
    }
    selectTab(target)
  }

  async function reload() {
    const result = await getChampionshipAction(arenaId, championship.id)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    setChampionship(result.data)
  }

  return (
    <div className="space-y-6">
      <Link href={base} className="mb-2 inline-flex items-center gap-2 text-xs text-slate-500 hover:text-arena-navy-800">
        <ArrowLeft className="h-4 w-4" />
        Voltar
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4 px-4 py-2">
        <div className="min-w-0 space-y-1.5">
          <h1 className="font-heading font-bold leading-tight text-arena-navy-800" style={{ fontSize: '30px' }}>
            {championship.name}
          </h1>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-left text-[14px] font-normal text-slate-500">
            <span>Período: {formatChampionshipPeriod(championship.starts_at, championship.ends_at)}</span>
          </p>
          {championship.circuit_stage && <CircuitStageBadge arenaId={arenaId} stage={championship.circuit_stage} />}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {headerActions.publicPage && (
            <Button asChild variant="outline" className="h-10">
              <a href={championshipPath(championship.id)} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-1 h-4 w-4" /> Página pública
              </a>
            </Button>
          )}
          {headerActions.edit &&
            (championship.status === 'draft' ? (
              <Button asChild className={primaryButton}>
                <Link href={wizardHref}>
                  <Pencil className="mr-1 h-4 w-4" /> Editar
                </Link>
              </Button>
            ) : (
              <Button type="button" className={primaryButton} onClick={() => selectTab('configuracoes')}>
                <Pencil className="mr-1 h-4 w-4" /> Editar
              </Button>
            ))}
          <ChampionshipActionsMenu
            arenaId={arenaId}
            item={championship}
            includeManage={false}
            trigger={
              <Button type="button" variant="outline" size="icon" className="h-10 w-10" aria-label="Mais ações">
                <Ellipsis className="h-4 w-4" />
              </Button>
            }
            onOpenTab={selectTab}
            onChanged={next => (next ? setChampionship(next) : void reload())}
            onDeleted={() => router.push(base)}
          />
        </div>
      </div>
      {championship.blocked_at && <PlatformBlockNotice blockedAt={championship.blocked_at} reason={championship.blocked_reason} />}
      {championship.status === 'cancelled' && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-bold">Cancelado em {formatChampionshipDateTime(championship.cancelled_at)}</p>
          {championship.cancel_reason && <p className="whitespace-pre-line">{championship.cancel_reason}</p>}
        </div>
      )}

      <div ref={tabStripRef} className="relative overflow-x-auto">
        <DashboardTabs className="min-w-max" value={tab} onChange={selectTab} tabs={tabs} />
      </div>

      {tab === 'visao-geral' && (
        <ChampionshipOverview arenaId={arenaId} championship={championship} visibleTabs={visibleTabs} onNavigate={navigate} />
      )}
      {tab === 'inscricoes' && (
        <RegistrationsPanel
          arenaId={arenaId}
          championship={championship}
          paymentMethods={catalog.paymentMethods}
          onChanged={() => void reload()}
        />
      )}
      {tab === 'participantes' && (
        <ParticipantsPanel arenaId={arenaId} championship={championship} onChange={setChampionship} onReload={() => void reload()} />
      )}
      {tab === 'bilheteria' && (
        <TicketingPanel
          arenaId={arenaId}
          championship={championship}
          paymentMethods={catalog.paymentMethods}
          wizardHref={wizardHref}
          onChange={setChampionship}
          onChanged={() => void reload()}
        />
      )}
      {tab === 'entrada' && <EntryPanel arenaId={arenaId} championship={championship} />}
      {tab === 'relatorios' && <ReportsPanel championship={championship} />}
      {!['visao-geral', 'inscricoes', 'participantes', 'bilheteria', 'entrada', 'relatorios'].includes(tab) && (
        <Card className="rounded-lg border border-slate-100 bg-white px-6 py-7 shadow-sm">
          {tab === 'categorias' && (
            <Section title="Categorias" description="Vagas ocupadas contam inscrições confirmadas e as que aguardam pagamento dentro do prazo.">
              <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={setChampionship} showOccupancy />
            </Section>
          )}
          {(tab === 'chaves' || tab === 'resultados' || tab === 'resultado-geral') && (
            <CompetitionPanel
              arenaId={arenaId}
              championship={championship}
              view={tab}
              categoryId={competitionCategoryId}
              onCategoryChange={setCompetitionCategoryId}
              onChampionshipChanged={() => void reload()}
            />
          )}
          {tab === 'programacao' && <SchedulePanel arenaId={arenaId} championship={championship} onChampionshipChanged={() => void reload()} />}
          {tab === 'regulamento' && <Regulation championship={championship} onEdit={() => selectTab('configuracoes')} />}
          {tab === 'configuracoes' && <ChampionshipSettings arenaId={arenaId} championship={championship} onChange={setChampionship} />}
        </Card>
      )}
    </div>
  )
}

function Regulation({ championship, onEdit }: { championship: Championship; onEdit: () => void }) {
  const editable = championship.status === 'published' || championship.status === 'in_progress'
  return (
    <div className="space-y-8">
      <Section title="Regulamento">
        {championship.regulation?.trim() ? (
          <p className="whitespace-pre-line text-sm leading-relaxed text-arena-navy-800">{championship.regulation}</p>
        ) : (
          <p className="text-sm text-arena-navy-800/60">Nenhum regulamento cadastrado.</p>
        )}
      </Section>
      {championship.cancellation_policy?.trim() && (
        <Section title="Política de cancelamento">
          <p className="whitespace-pre-line text-sm leading-relaxed text-arena-navy-800">{championship.cancellation_policy}</p>
        </Section>
      )}
      {editable && (
        <button type="button" onClick={onEdit} className="text-sm font-semibold text-arena-button hover:underline">
          Editar em Configurações
        </button>
      )}
    </div>
  )
}
