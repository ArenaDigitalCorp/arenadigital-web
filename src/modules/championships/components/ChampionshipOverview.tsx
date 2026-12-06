'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, CalendarClock, Circle, CircleX, Coins, Flag, Swords, Trophy, Users } from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { getChampionshipScheduleAction } from '../actions'
import { MATCH_STATUS_LABEL } from '../competition'
import { championshipSituation, SITUATION_LABEL } from '../labels'
import {
  categoryFill,
  championshipRegistrationState,
  hasMatches,
  nextSteps,
  overviewMetrics,
  upcomingMatches,
  type NextStepTarget,
} from '../overview'
import { formatClock, formatDayShort, localDay, localMinutes, schedulePhaseLabel, sideLabel } from '../schedule'
import type { ChampionshipTab } from '../tabs'
import type { CategoryRegistrationState, Championship, ChampionshipSchedule, ScheduleMatch } from '../types'
import { KpiCard, SectionCard, SectionLink } from './panel-ui'

const STATE_SHORT: Record<CategoryRegistrationState, string> = {
  open: 'Abertas',
  soon: 'Em breve',
  closed: 'Encerradas',
  sold_out: 'Esgotadas',
  archived: 'Encerradas',
}

const LIVE_STATUSES = new Set(['published', 'in_progress'])

type Upcoming = { schedule: ChampionshipSchedule; matches: ScheduleMatch[] }

export function ChampionshipOverview({
  arenaId,
  championship,
  visibleTabs,
  onNavigate,
}: {
  arenaId: string
  championship: Championship
  visibleTabs: ReadonlySet<ChampionshipTab>
  onNavigate: (target: NextStepTarget) => void
}) {
  const metrics = overviewMetrics(championship)
  const registrationState = championshipRegistrationState(championship)
  const situation = championshipSituation({ ...championship, registration_state: registrationState })
  const statusLabel = SITUATION_LABEL[situation]
  const paid = championship.participation_mode === 'paid'
  const categories = championship.categories.filter(category => !category.archived_at)
  const upcoming = useUpcoming(arenaId, championship)
  const days = metrics.daysToStart

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Status"
          value={<span className="text-lg">{statusLabel}</span>}
          detail={
            LIVE_STATUSES.has(championship.status) && !statusLabel.startsWith('Inscrições')
              ? `Inscrições ${STATE_SHORT[registrationState].toLowerCase()}`
              : undefined
          }
          icon={Flag}
        />
        {days !== null && (
          <KpiCard
            label={days >= 0 ? 'Dias restantes' : 'Dias desde o início'}
            value={Math.abs(days)}
            detail={days === 0 ? 'É hoje!' : undefined}
            icon={CalendarClock}
          />
        )}
        <KpiCard label="Inscrições confirmadas" value={metrics.confirmed} detail={`${metrics.pending} pendente(s)`} icon={Users} />
        {metrics.capacity !== null && (
          <KpiCard
            label="Vagas disponíveis"
            value={`${metrics.available}/${metrics.capacity}`}
            detail={`Ocupação de ${metrics.occupancy ?? 0}% de ${metrics.capacity}`}
            icon={Users}
          />
        )}
        {paid && (
          <KpiCard
            label="Receita da arena"
            value={formatCurrency(metrics.revenue)}
            detail={metrics.pendingRevenue > 0 ? `${formatCurrency(metrics.pendingRevenue)} pendente` : 'Sem pendências'}
            icon={Coins}
          />
        )}
        <KpiCard
          label="Cancelamentos"
          value={metrics.cancelled}
          detail={metrics.refunded > 0 ? `${formatCurrency(metrics.refunded)} reembolsado` : undefined}
          icon={CircleX}
        />
        <KpiCard label="Categorias" value={metrics.categories} detail={`${metrics.athletes} atleta(s) inscritos`} icon={Trophy} />
        <KpiCard
          label="Partidas"
          value={`${metrics.matchesCompleted}/${metrics.matchesTotal}`}
          detail={`${metrics.matchesScheduled} programadas · ${metrics.matchesPending} pendentes`}
          icon={Swords}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          {categories.length > 0 && (
            <SectionCard
              title="Categorias"
              description="Ocupação e situação de cada disputa."
              actions={
                <SectionLink onClick={() => onNavigate('categorias')} className="text-slate-600 hover:text-slate-800">
                  Ver todas
                </SectionLink>
              }
            >
              <ul className="space-y-3">
                {categories.map(category => {
                  const fill = categoryFill(category)
                  return (
                    <li key={category.id} className="grid items-center gap-2 sm:grid-cols-[180px_minmax(0,1fr)_150px]">
                      <span className="truncate text-sm font-bold text-arena-navy-800">{category.name}</span>
                      <div>
                        <div
                          className="h-2 rounded-full bg-slate-100"
                          role="progressbar"
                          aria-label={`Inscrições em ${category.name}`}
                          aria-valuemin={0}
                          aria-valuemax={category.capacity ?? undefined}
                          aria-valuenow={category.occupied}
                        >
                          <div
                            className={cn('h-2 rounded-full', fill !== null && fill >= 100 ? 'bg-arena-button' : 'bg-[#20B2AA]')}
                            style={{ width: `${fill ?? 30}%` }}
                          />
                        </div>
                        <p className="mt-0.5 text-[11px] text-arena-navy-800/50">
                          {category.occupied}
                          {category.capacity !== null ? ` / ${category.capacity}` : ''} inscrições · {STATE_SHORT[category.registration_state]}
                        </p>
                      </div>
                      <span className="truncate text-right text-xs font-semibold text-arena-navy-800/60">
                        {category.champion ? `Campeão: ${category.champion.label}` : ''}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </SectionCard>
          )}
          {upcoming && upcoming.matches.length > 0 && (
            <SectionCard
              title="Próximos confrontos"
              actions={visibleTabs.has('resultados') ? <SectionLink onClick={() => onNavigate('resultados')}>Lançar resultados</SectionLink> : undefined}
            >
              <div className="grid gap-3 md:grid-cols-2">
                {upcoming.matches.map(match => (
                  <div key={match.id}>
                    <p className="mb-1 text-[11px] font-semibold text-arena-navy-800/50">
                      {match.category_name} · {schedulePhaseLabel(match, upcoming.schedule.matches)}
                    </p>
                    <UpcomingMatchCard match={match} courtName={upcoming.schedule.courts.find(court => court.id === match.court_id)?.name} />
                  </div>
                ))}
              </div>
            </SectionCard>
          )}
        </div>
        <SectionCard title="Próximos passos" description="Roteiro sugerido para este tipo.">
          <ol className="space-y-1">
            {nextSteps(championship).map(step => {
              const enabled = step.target === 'review' || visibleTabs.has(step.target)
              return (
                <li key={step.text}>
                  <button
                    type="button"
                    disabled={!enabled}
                    onClick={() => onNavigate(step.target)}
                    className="group flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-50 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
                  >
                    <Circle className="h-4 w-4 shrink-0 text-arena-navy-800/25" />
                    <span className="flex-1 font-normal text-arena-navy-800">{step.text}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-arena-navy-800/20 group-hover:text-arena-button" />
                  </button>
                </li>
              )
            })}
          </ol>
        </SectionCard>
      </div>
    </div>
  )
}

function useUpcoming(arenaId: string, championship: Championship): Upcoming | null {
  const [loaded, setLoaded] = useState<{ key: string; value: Upcoming | null } | null>(null)
  const enabled = hasMatches(championship)
  const key = `${championship.id}:${championship.revision}:${championship.pending_matches ?? ''}`

  useEffect(() => {
    if (!enabled) return
    let active = true
    void getChampionshipScheduleAction(arenaId, championship.id).then(result => {
      if (!active) return
      setLoaded({ key, value: result.success ? { schedule: result.data, matches: upcomingMatches(result.data.matches) } : null })
    })
    return () => {
      active = false
    }
  }, [arenaId, championship.id, enabled, key])

  return enabled && loaded?.key === key ? loaded.value : null
}

function UpcomingMatchCard({ match, courtName }: { match: ScheduleMatch; courtName: string | undefined }) {
  return (
    <div className="block w-full overflow-hidden rounded-lg border border-slate-200 bg-white text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-2.5 py-1 text-[10px] font-semibold text-arena-navy-800/50">
        <span className="truncate">Jogo {match.number}</span>
        <span className="truncate">
          {match.scheduled_at
            ? `${formatDayShort(localDay(match.scheduled_at))} ${formatClock(localMinutes(match.scheduled_at))}${courtName ? ` · ${courtName}` : ''}`
            : MATCH_STATUS_LABEL[match.status]}
        </span>
      </div>
      <UpcomingSide label={match.entry_a ? sideLabel(match, 'a') : null} />
      <div className="h-px bg-slate-100" />
      <UpcomingSide label={match.entry_b ? sideLabel(match, 'b') : null} />
    </div>
  )
}

function UpcomingSide({ label }: { label: string | null }) {
  return (
    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
      <span className={cn('min-w-0 truncate text-[12px] font-medium', label ? 'text-arena-navy-800' : 'italic text-arena-navy-800/35')}>
        {label ?? 'A definir'}
      </span>
    </div>
  )
}
