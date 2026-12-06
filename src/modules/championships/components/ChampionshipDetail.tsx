'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Ellipsis, ExternalLink, Pencil, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { DashboardTabs } from '@/components/dashboard/DashboardTabs'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { championshipPath } from '@/modules/athlete-events/paths'
import { getChampionshipAction } from '../actions'
import { categoryLocked } from '../competition'
import type { ChampionshipCatalog } from '../catalog'
import { formatChampionshipDateTime, formatChampionshipPeriod } from '../datetime'
import { menuItems } from '../lifecycle'
import { REGISTRATION_STATE_LABEL, REGISTRATION_STATE_TONE, occupancyLabel } from '../labels'
import { CHAMPIONSHIP_TABS, CHAMPIONSHIP_TAB_LABEL, type ChampionshipTab } from '../tabs'
import type { Championship, ChampionshipCategory } from '../types'
import { activeCategories, CategoryManager } from './CategoryManager'
import { ChampionshipActionsMenu } from './ChampionshipActionsMenu'
import { ChampionshipSettings } from './ChampionshipSettings'
import { ChampionshipStatusBadge } from './ChampionshipStatusBadge'
import { PlatformBlockNotice } from './PlatformBlockNotice'
import { ChampionshipSummary } from './ChampionshipSummary'
import { CompetitionPanel } from './CompetitionPanel'
import { NewRegistrationDialog } from './RegistrationDialogs'
import { RegistrationsPanel } from './RegistrationsPanel'
import { SchedulePanel } from './SchedulePanel'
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
  const [tab, setTab] = useState<ChampionshipTab>(initialTab)
  const [creating, setCreating] = useState(false)
  const [competitionCategoryId, setCompetitionCategoryId] = useState<string | null>(null)
  const openCategories = activeCategories(championship).filter(category => !categoryLocked(category))
  const canRegister = championship.status === 'published' && openCategories.length > 0
  const headerActions = menuItems(championship, { includeManage: false })

  function selectTab(next: ChampionshipTab) {
    setTab(next)
    const url = next === 'visao-geral' ? `${base}/${championship.id}` : `${base}/${championship.id}?aba=${next}`
    window.history.replaceState(null, '', url)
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
    <div className="space-y-8">
      <div className="space-y-4">
        <Link href={base} className="inline-flex items-center gap-1.5 text-sm font-semibold text-arena-navy-800/60 hover:text-arena-navy-800">
          <ArrowLeft className="h-4 w-4" />
          Campeonatos
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-arena-navy-800">{championship.name}</h1>
              <ChampionshipStatusBadge status={championship.status} archivedAt={championship.archived_at} />
            </div>
            <p className="text-muted-foreground">{formatChampionshipPeriod(championship.starts_at, championship.ends_at)}</p>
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
                  <Link href={`${base}/novo?campeonato=${championship.id}`}>
                    <Pencil className="mr-1 h-4 w-4" /> Editar
                  </Link>
                </Button>
              ) : (
                <Button type="button" className={primaryButton} onClick={() => selectTab('configuracoes')}>
                  <Pencil className="mr-1 h-4 w-4" /> Editar
                </Button>
              ))}
            {canRegister && (
              <Button type="button" className={primaryButton} onClick={() => setCreating(true)}>
                <Plus className="mr-1 h-4 w-4" /> Nova inscrição
              </Button>
            )}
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
      </div>

      <DashboardTabs value={tab} onChange={selectTab} tabs={CHAMPIONSHIP_TABS.map(value => ({ value, label: CHAMPIONSHIP_TAB_LABEL[value] }))} />

      <Card className="rounded-lg border border-slate-100 bg-white px-6 py-7 shadow-sm">
        {tab === 'visao-geral' && <Overview championship={championship} onOpenRegistrations={() => selectTab('inscricoes')} />}
        {tab === 'categorias' && (
          <Section title="Categorias" description="Vagas ocupadas contam inscrições confirmadas e as que aguardam pagamento dentro do prazo.">
            <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={setChampionship} showOccupancy />
          </Section>
        )}
        {tab === 'inscricoes' && (
          <RegistrationsPanel
            arenaId={arenaId}
            championship={championship}
            paymentMethods={catalog.paymentMethods}
            onChanged={() => void reload()}
          />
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

      <NewRegistrationDialog
        open={creating}
        onOpenChange={setCreating}
        arenaId={arenaId}
        categories={openCategories}
        paymentMethods={catalog.paymentMethods}
        onDone={() => void reload()}
      />
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">{label}</p>
      <p className="mt-1 text-2xl font-bold text-arena-navy-800">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-arena-navy-800/60">{hint}</p>}
    </div>
  )
}

function Overview({ championship, onOpenRegistrations }: { championship: Championship; onOpenRegistrations: () => void }) {
  const confirmed = championship.registrations.filter(registration => registration.status === 'confirmed').length
  const pending = championship.registrations.filter(registration => registration.status === 'pending_payment').length
  const expired = championship.registrations.filter(registration => registration.status === 'expired').length
  const categories = activeCategories(championship)
  const paid = championship.participation_mode === 'paid'

  return (
    <div className="space-y-10">
      {championship.status === 'cancelled' && (
        <div className="rounded-lg border border-red-200 bg-red-50/60 p-5 text-sm text-red-800">
          <p className="font-semibold">Campeonato cancelado em {formatChampionshipDateTime(championship.cancelled_at)}.</p>
          {championship.cancel_reason && <p className="mt-1 whitespace-pre-line">{championship.cancel_reason}</p>}
        </div>
      )}
      {championship.status === 'draft' && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-5 text-sm text-amber-800">
          Rascunho: atletas ainda não veem este campeonato. Continue o cadastro para revisar e publicar.
        </div>
      )}

      <div className={cn('grid gap-4 sm:grid-cols-2', paid ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        <Stat label="Inscrições ativas" value={String(confirmed + pending)} hint={expired ? `${expired} com prazo vencido` : undefined} />
        <Stat label="Confirmadas" value={String(confirmed)} />
        <Stat label="Aguardando pagamento" value={String(pending)} />
        {paid && <Stat label="Valor arrecadado" value={formatCurrency(Number(championship.collected_amount))} hint="Caixa e Pix pagos, menos estornos" />}
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Section title="Resumo">
          {championship.description && <p className="whitespace-pre-line text-sm text-arena-navy-800/80">{championship.description}</p>}
          <ChampionshipSummary championship={championship} />
        </Section>
        <Section title="Vagas por categoria">
          {categories.length === 0 ? (
            <p className="text-sm text-arena-navy-800/60">Nenhuma categoria cadastrada.</p>
          ) : (
            <ul className="space-y-4">
              {categories.map(category => (
                <CategoryOccupancy key={category.id} category={category} />
              ))}
            </ul>
          )}
          {championship.registrations.length > 0 && (
            <button type="button" onClick={onOpenRegistrations} className="text-sm font-semibold text-arena-button hover:underline">
              Ver inscrições
            </button>
          )}
        </Section>
      </div>
    </div>
  )
}

function CategoryOccupancy({ category }: { category: ChampionshipCategory }) {
  const ratio = category.capacity ? Math.min(1, category.occupied / category.capacity) : 0
  return (
    <li className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold text-arena-navy-800">{category.name}</span>
          <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', REGISTRATION_STATE_TONE[category.registration_state])}>
            {REGISTRATION_STATE_LABEL[category.registration_state]}
          </span>
        </div>
        <span className="text-sm text-arena-navy-800/70">{occupancyLabel(category.occupied, category.capacity)}</span>
      </div>
      {category.capacity !== null && (
        <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={`Vagas ocupadas em ${category.name}`} aria-valuemin={0} aria-valuemax={category.capacity} aria-valuenow={category.occupied}>
          <div className={cn('h-full rounded-full', ratio >= 1 ? 'bg-red-500' : 'bg-emerald-500')} style={{ width: `${ratio * 100}%` }} />
        </div>
      )}
    </li>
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
