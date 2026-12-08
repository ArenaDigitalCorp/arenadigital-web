'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { AlertTriangle, CalendarDays, List, Loader2, Shuffle } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { arenaDataTable } from '@/lib/arena-data-table'
import { cn } from '@/lib/utils'
import { getCategoryCompetitionAction, getChampionshipScheduleAction } from '../actions'
import { isDecided, MATCH_STATUS_LABEL } from '../competition'
import {
  dayStartMinutes,
  distributionCandidates,
  eventDays,
  formatClock,
  formatDayShort,
  gridColumns,
  gridRows,
  initialScheduleDay,
  localDay,
  localMinutes,
  matchCode,
  matchesOnDay,
  scheduleConflicts,
  scheduleEditable,
  schedulePhaseLabel,
  sideLabel,
  sortForList,
} from '../schedule'
import type { ActionFailure, CategoryCompetition, Championship, ChampionshipSchedule, CompetitionMatch, ScheduleMatch } from '../types'
import { MatchResultDialog } from './CompetitionDialogs'
import { STATUS_TONE } from './CompetitionViews'
import { Section } from './form'
import { DistributeDialog, ScheduleMatchDialog, type ScheduleContext } from './ScheduleDialogs'
import { CourtWindowsSection, ScheduleRulesSection } from './ScheduleSettings'

type Loaded = { schedule: ChampionshipSchedule | null; error: string | null }
type View = 'calendario' | 'lista'
type Recording = { competition: CategoryCompetition; match: CompetitionMatch }

const RESULT_STATUSES = new Set(['published', 'in_progress'])

export function SchedulePanel({ arenaId, championship, onChampionshipChanged }: { arenaId: string; championship: Championship; onChampionshipChanged: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const requestRef = useRef(0)

  function fetchSchedule() {
    const request = ++requestRef.current
    void getChampionshipScheduleAction(arenaId, championship.id).then(result => {
      if (request !== requestRef.current) return
      setLoaded(result.success ? { schedule: result.data, error: null } : { schedule: null, error: result.error })
    })
  }

  useEffect(() => {
    const request = ++requestRef.current
    void getChampionshipScheduleAction(arenaId, championship.id).then(result => {
      if (request !== requestRef.current) return
      setLoaded(result.success ? { schedule: result.data, error: null } : { schedule: null, error: result.error })
    })
  }, [arenaId, championship])

  function apply(schedule: ChampionshipSchedule) {
    requestRef.current++
    setLoaded({ schedule, error: null })
  }

  function handleFailure(failure: ActionFailure): boolean {
    if (failure.code === 'stale') {
      toast.error('A programação mudou desde que você abriu a tela. Os dados foram atualizados; confira e tente de novo.')
      fetchSchedule()
      return true
    }
    toast.error(failure.error)
    return false
  }

  if (!loaded) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-arena-navy-800/60">
        <Loader2 className="size-4 animate-spin" />
        Carregando programação…
      </div>
    )
  }
  if (!loaded.schedule) {
    return (
      <div className="space-y-3 rounded-lg border border-dashed border-slate-200 p-6 text-sm text-arena-navy-800/70">
        <p>{loaded.error ?? 'Não foi possível carregar a programação.'}</p>
        <Button type="button" variant="outline" size="sm" onClick={fetchSchedule}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  return (
    <ScheduleBoard
      key={loaded.schedule.championship.id}
      arenaId={arenaId}
      schedule={loaded.schedule}
      onApply={apply}
      onRefetch={fetchSchedule}
      onFailed={handleFailure}
      onChampionshipChanged={onChampionshipChanged}
    />
  )
}

function ScheduleBoard({
  arenaId,
  schedule,
  onApply,
  onRefetch,
  onFailed,
  onChampionshipChanged,
}: {
  arenaId: string
  schedule: ChampionshipSchedule
  onApply: (schedule: ChampionshipSchedule) => void
  onRefetch: () => void
  onFailed: (failure: ActionFailure) => boolean
  onChampionshipChanged: () => void
}) {
  const { championship } = schedule
  const days = eventDays(championship.starts_at, championship.ends_at)
  const [view, setView] = useState<View>('calendario')
  const [selectedDay, setSelectedDay] = useState<string | null>(() => initialScheduleDay(schedule, days))
  const [scheduling, setScheduling] = useState<ScheduleMatch | null>(null)
  const [distributing, setDistributing] = useState(false)
  const [recording, setRecording] = useState<Recording | null>(null)
  const [openingId, setOpeningId] = useState<string | null>(null)
  const editable = scheduleEditable(championship.status)
  const atArena = championship.location_kind === 'arena'
  const courtNames = new Map(schedule.courts.map(court => [court.id, court.name]))
  const courtName = (courtId: string) => courtNames.get(courtId) ?? 'Quadra removida'
  const matches = schedule.matches.filter(match => match.status !== 'bye')
  const conflicts = scheduleConflicts(matches, { matchMinutes: championship.match_minutes, courtName, windows: atArena ? schedule.windows : null })
  const unscheduled = matches.filter(match => !match.scheduled_at && !isDecided(match))
  const day = selectedDay && days.includes(selectedDay) ? selectedDay : (days[0] ?? null)
  const canDistribute = editable && distributionCandidates(matches, false).length > 0

  const context: ScheduleContext = {
    arenaId,
    schedule,
    matches,
    days,
    atArena,
    courtName,
    onSaved: onApply,
    onFailed,
  }

  function canRecord(match: ScheduleMatch): boolean {
    return RESULT_STATUSES.has(championship.status) && Boolean(match.entry_a && match.entry_b) && (match.status === 'ready' || isDecided(match))
  }

  function canSchedule(match: ScheduleMatch): boolean {
    return editable && !isDecided(match)
  }

  async function openResult(match: ScheduleMatch) {
    setOpeningId(match.id)
    const result = await getCategoryCompetitionAction(arenaId, match.category_id)
    setOpeningId(null)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    const target = result.data.matches.find(item => item.id === match.id)
    if (!target) {
      toast.error('Esta partida não existe mais. A programação foi atualizada.')
      onRefetch()
      return
    }
    setRecording({ competition: result.data, match: target })
  }

  function openMatch(match: ScheduleMatch) {
    if (canRecord(match)) void openResult(match)
    else if (canSchedule(match)) setScheduling(match)
  }

  function resultFailed(failure: ActionFailure): boolean {
    if (failure.code === 'stale') {
      toast.error('Esta partida mudou desde que você abriu a tela. Os dados foram atualizados; confira e tente de novo.')
      onRefetch()
      return true
    }
    toast.error(failure.error)
    return false
  }

  if (!days.length) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 p-6 text-sm text-arena-navy-800/70">
        <p className="font-semibold text-arena-navy-800">Defina a data do campeonato.</p>
        <p className="mt-1">A programação usa os dias do campeonato. Informe a data e o horário em “Continuar cadastro” ou na edição do campeonato.</p>
      </div>
    )
  }

  return (
    <div className="space-y-10">
      {!editable && (
        <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-arena-navy-800/70">
          Campeonato {championship.status === 'cancelled' ? 'cancelado' : 'encerrado'}: a programação fica disponível só para consulta.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-slate-200 p-1">
          <Button
            type="button"
            size="sm"
            variant={view === 'calendario' ? 'default' : 'ghost'}
            aria-pressed={view === 'calendario'}
            className={cn(view === 'calendario' && 'bg-arena-navy-800 text-white hover:bg-arena-navy-800/90')}
            onClick={() => setView('calendario')}
          >
            <CalendarDays className="size-4" /> Calendário
          </Button>
          <Button
            type="button"
            size="sm"
            variant={view === 'lista' ? 'default' : 'ghost'}
            aria-pressed={view === 'lista'}
            className={cn(view === 'lista' && 'bg-arena-navy-800 text-white hover:bg-arena-navy-800/90')}
            onClick={() => setView('lista')}
          >
            <List className="size-4" /> Lista
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {conflicts.size > 0 && (
            <Badge variant="outline" className="gap-1 border-red-200 bg-red-50 text-red-700">
              <AlertTriangle className="size-3.5" /> {conflicts.size} partida(s) em conflito
            </Badge>
          )}
          {unscheduled.length > 0 && (
            <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">
              {unscheduled.length} sem horário
            </Badge>
          )}
          {editable && (
            <Button type="button" className="bg-arena-button text-white hover:bg-arena-button-hover" disabled={!canDistribute} onClick={() => setDistributing(true)}>
              <Shuffle className="size-4" /> Distribuir automaticamente
            </Button>
          )}
        </div>
      </div>

      {view === 'calendario' && day ? (
        <Section
          title="Grade por quadra"
          description={`Partidas de ${championship.match_minutes} min + ${championship.interval_minutes} min de intervalo.${RESULT_STATUSES.has(championship.status) ? ' Clique para lançar o resultado.' : ''}`}
        >
          <div className="flex flex-wrap gap-2">
            {days.map(item => (
              <button
                key={item}
                type="button"
                aria-pressed={item === day}
                onClick={() => setSelectedDay(item)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-semibold',
                  item === day ? 'border-arena-navy-800 bg-arena-navy-800 text-white' : 'border-slate-200 text-arena-navy-800/60 hover:bg-slate-50',
                )}
              >
                {formatDayShort(item)} <span className="ml-1 opacity-70">{matchesOnDay(matches, item).length}</span>
              </button>
            ))}
          </div>
          <CalendarGrid
            schedule={schedule}
            matches={matches}
            day={day}
            conflicts={conflicts}
            openingId={openingId}
            isClickable={match => canRecord(match) || canSchedule(match)}
            onOpen={openMatch}
            atArena={atArena}
          />
        </Section>
      ) : (
        <Section title="Programação das partidas">
          <ScheduleList schedule={schedule} matches={matches} conflicts={conflicts} courtName={courtName} canSchedule={canSchedule} onSchedule={setScheduling} />
        </Section>
      )}

      {atArena && <CourtWindowsSection arenaId={arenaId} schedule={schedule} days={days} editable={editable} onApply={onApply} onFailed={onFailed} />}
      <ScheduleRulesSection
        key={championship.revision}
        arenaId={arenaId}
        schedule={schedule}
        editable={editable}
        onApply={next => {
          onApply(next)
          onChampionshipChanged()
        }}
        onFailed={onFailed}
      />

      <ScheduleMatchDialog context={context} match={scheduling} onClose={() => setScheduling(null)} />
      <DistributeDialog context={context} open={distributing} initialDay={day} onClose={() => setDistributing(false)} />
      {recording && (
        <MatchResultDialog
          arenaId={arenaId}
          competition={recording.competition}
          match={recording.match}
          onOpenChange={open => !open && setRecording(null)}
          onSaved={() => onChampionshipChanged()}
          onFailed={resultFailed}
        />
      )}
    </div>
  )
}

function CalendarGrid({
  schedule,
  matches,
  day,
  conflicts,
  openingId,
  isClickable,
  onOpen,
  atArena,
}: {
  schedule: ChampionshipSchedule
  matches: ScheduleMatch[]
  day: string
  conflicts: Map<string, string>
  openingId: string | null
  isClickable: (match: ScheduleMatch) => boolean
  onOpen: (match: ScheduleMatch) => void
  atArena: boolean
}) {
  const { match_minutes: matchMinutes, interval_minutes: intervalMinutes } = schedule.championship
  const dayMatches = matchesOnDay(matches, day)
  if (dayMatches.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-arena-navy-800/60">
        <p className="font-semibold text-arena-navy-800">Nenhuma partida neste dia</p>
        <p className="mt-1">Use “Distribuir automaticamente” ou defina quadra e horário na lista.</p>
        {atArena && !schedule.windows.some(window => window.active && localDay(window.starts_at) === day) && (
          <p className="mt-1">Para usar as quadras da arena, reserve antes uma janela em “Janelas de quadra”.</p>
        )}
      </div>
    )
  }
  const columns = gridColumns(schedule, day, dayMatches)
  const rows = gridRows(
    dayStartMinutes(schedule, day),
    dayMatches.map(match => localMinutes(match.scheduled_at as string)),
    matchMinutes,
    intervalMinutes,
  )
  const step = Math.max(1, matchMinutes + intervalMinutes)
  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid gap-2" style={{ gridTemplateColumns: `64px repeat(${columns.length}, 220px)` }}>
        <div />
        {columns.map(column => (
          <p key={column.id ?? 'sem-quadra'} className="truncate text-xs font-semibold uppercase tracking-wide text-arena-navy-800/60">
            {column.name}
          </p>
        ))}
        {rows.map(row => (
          <Fragment key={row}>
            <p className="pt-2 font-mono text-xs text-arena-navy-800/50">{formatClock(row)}</p>
            {columns.map(column => {
              const cell = dayMatches.filter(match => {
                const minutes = localMinutes(match.scheduled_at as string)
                return (match.court_id ?? null) === column.id && minutes >= row && minutes < row + step
              })
              return (
                <div key={column.id ?? 'sem-quadra'} className="min-h-16 space-y-2 rounded-lg border border-dashed border-slate-100 p-1">
                  {cell.map(match => (
                    <ScheduleCard
                      key={match.id}
                      match={match}
                      phase={schedulePhaseLabel(match, schedule)}
                      conflict={conflicts.get(match.id)}
                      loading={openingId === match.id}
                      clickable={isClickable(match)}
                      onClick={() => onOpen(match)}
                    />
                  ))}
                </div>
              )
            })}
          </Fragment>
        ))}
      </div>
    </div>
  )
}

function ScheduleCard({
  match,
  phase,
  conflict,
  loading,
  clickable,
  onClick,
}: {
  match: ScheduleMatch
  phase: string
  conflict: string | undefined
  loading: boolean
  clickable: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      title={conflict}
      disabled={!clickable || loading}
      onClick={onClick}
      className={cn(
        'w-full rounded-lg border bg-white px-3 py-2 text-left shadow-sm transition disabled:cursor-default',
        clickable && 'hover:border-arena-navy-800/30 hover:shadow',
        conflict ? 'border-red-300 ring-2 ring-red-400' : 'border-slate-200',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs font-semibold text-arena-navy-800/60">{matchCode(match)}</span>
        {loading ? (
          <Loader2 className="size-3.5 animate-spin text-arena-navy-800/60" />
        ) : (
          <span className="font-mono text-[11px] text-arena-navy-800/60">{formatClock(localMinutes(match.scheduled_at as string))}</span>
        )}
      </div>
      <p className="truncate text-[11px] text-arena-navy-800/50">{phase}</p>
      <p className="mt-1 truncate text-sm font-semibold text-arena-navy-800">{sideLabel(match, 'a')}</p>
      <p className="truncate text-sm font-semibold text-arena-navy-800">{sideLabel(match, 'b')}</p>
      <span className={cn('mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_TONE[match.status])}>{MATCH_STATUS_LABEL[match.status]}</span>
    </button>
  )
}

function ScheduleList({
  schedule,
  matches,
  conflicts,
  courtName,
  canSchedule,
  onSchedule,
}: {
  schedule: ChampionshipSchedule
  matches: ScheduleMatch[]
  conflicts: Map<string, string>
  courtName: (courtId: string) => string
  canSchedule: (match: ScheduleMatch) => boolean
  onSchedule: (match: ScheduleMatch) => void
}) {
  return (
    <div className="overflow-x-auto">
      <table className={arenaDataTable.table}>
        <thead>
          <tr className={arenaDataTable.theadRow}>
            <th className={arenaDataTable.th}>Partida</th>
            <th className={arenaDataTable.th}>Confronto</th>
            <th className={arenaDataTable.th}>Data</th>
            <th className={arenaDataTable.th}>Horário</th>
            <th className={arenaDataTable.th}>Quadra</th>
            <th className={arenaDataTable.thRight}>Ação</th>
          </tr>
        </thead>
        <tbody>
          {matches.length === 0 && (
            <tr>
              <td colSpan={6} className={arenaDataTable.emptyCell}>
                Nenhuma partida ainda. Gere as chaves das categorias para montar a programação.
              </td>
            </tr>
          )}
          {sortForList(matches).map(match => {
            const conflict = conflicts.get(match.id)
            return (
              <tr key={match.id} className={cn(arenaDataTable.tbodyRow, conflict && 'bg-red-50/60')}>
                <td className={arenaDataTable.td}>
                  <p className="font-semibold">{matchCode(match)}</p>
                  <p className="text-xs text-arena-navy-800/60">{schedulePhaseLabel(match, schedule)}</p>
                </td>
                <td className={cn(arenaDataTable.td, 'text-xs')}>
                  {sideLabel(match, 'a')} <span className="text-arena-navy-800/40">x</span> {sideLabel(match, 'b')}
                  {conflict && <p className="mt-1 text-red-600">{conflict}</p>}
                </td>
                <td className={cn(arenaDataTable.td, 'whitespace-nowrap text-xs')}>{match.scheduled_at ? formatDayShort(localDay(match.scheduled_at)) : '—'}</td>
                <td className={cn(arenaDataTable.td, 'font-mono text-xs')}>{match.scheduled_at ? formatClock(localMinutes(match.scheduled_at)) : '—'}</td>
                <td className={cn(arenaDataTable.td, 'text-xs')}>{match.court_id ? courtName(match.court_id) : '—'}</td>
                <td className={arenaDataTable.tdRight}>
                  <Button type="button" size="sm" variant="outline" disabled={!canSchedule(match)} onClick={() => onSchedule(match)}>
                    Agendar
                  </Button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
