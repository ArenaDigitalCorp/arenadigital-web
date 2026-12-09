'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { StandardModal } from '@/components/ui/standard-modal'
import { cn } from '@/lib/utils'
import { scheduleMatchesAction } from '../actions'
import {
  activeWindowsOnDay,
  dayStartMinutes,
  DEFAULT_START_MINUTES,
  distributeMatches,
  formatClock,
  formatDayShort,
  localDay,
  localMinutes,
  matchCode,
  parseClock,
  SCHEDULE_BATCH_LIMIT,
  scheduleConflicts,
  scheduleDraftError,
  scheduleDraftInstant,
  schedulePhaseLabel,
  sideLabel,
} from '../schedule'
import type { ActionFailure, ChampionshipSchedule, ScheduleItem, ScheduleMatch } from '../types'
import { Field, inputClass, selectClass } from './form'

export interface ScheduleContext {
  arenaId: string
  schedule: ChampionshipSchedule
  matches: ScheduleMatch[]
  days: string[]
  atArena: boolean
  courtName: (courtId: string) => string
  onSaved: (schedule: ChampionshipSchedule) => void
  onFailed: (failure: ActionFailure) => boolean
}

const DEFAULT_SIMULTANEOUS = 2
const MAX_SIMULTANEOUS = 50

async function saveItems(context: ScheduleContext, items: ScheduleItem[]): Promise<boolean> {
  const result = await scheduleMatchesAction(context.arenaId, { championshipId: context.schedule.championship.id, items })
  if (!result.success) return context.onFailed(result)
  context.onSaved(result.data)
  return true
}

function courtsWithWindow(context: ScheduleContext, day: string): string[] {
  const withWindow = new Set(activeWindowsOnDay(context.schedule.windows, day).map(window => window.court_id))
  return context.schedule.courts.filter(court => withWindow.has(court.id)).map(court => court.id)
}

export function ScheduleMatchDialog({ context, match, onClose }: { context: ScheduleContext; match: ScheduleMatch | null; onClose: () => void }) {
  return (
    <StandardModal
      open={match !== null}
      onOpenChange={open => !open && onClose()}
      title={match ? `Agendar ${matchCode(match)}` : 'Agendar'}
      description={match ? `${sideLabel(match, 'a')} x ${sideLabel(match, 'b')} · ${schedulePhaseLabel(match, context.schedule)}` : undefined}
    >
      {match && <ScheduleMatchForm key={`${match.id}:${match.scheduled_at ?? ''}:${match.court_id ?? ''}`} context={context} match={match} onClose={onClose} />}
    </StandardModal>
  )
}

function initialDay(context: ScheduleContext, match: ScheduleMatch): string {
  if (match.scheduled_at) return localDay(match.scheduled_at)
  return context.days[0] ?? ''
}

function ScheduleMatchForm({ context, match, onClose }: { context: ScheduleContext; match: ScheduleMatch; onClose: () => void }) {
  const { schedule, atArena, courtName, days } = context
  const [day, setDay] = useState(() => initialDay(context, match))
  const [clock, setClock] = useState(() =>
    formatClock(match.scheduled_at ? localMinutes(match.scheduled_at) : day ? dayStartMinutes(schedule, day) : DEFAULT_START_MINUTES),
  )
  const [courtId, setCourtId] = useState(() => (atArena ? (match.court_id ?? (day ? courtsWithWindow(context, day)[0] : undefined) ?? '') : ''))
  const [pending, setPending] = useState(false)
  const matchMinutes = schedule.championship.match_minutes
  const selectableCourts = schedule.courts.filter(court => court.active || court.id === match.court_id)
  const draftError = scheduleDraftError({
    days,
    day,
    clock,
    courtId: courtId || null,
    windows: atArena ? schedule.windows : null,
    matchMinutes,
    courtName,
  })
  const instant = scheduleDraftInstant({ day, clock })
  const conflict =
    !draftError && instant
      ? scheduleConflicts(
          context.matches.map(item => (item.id === match.id ? { ...item, court_id: courtId || null, scheduled_at: instant } : item)),
          { matchMinutes, courtName },
        ).get(match.id)
      : undefined

  async function submit(items: ScheduleItem[], message: string) {
    setPending(true)
    const saved = await saveItems(context, items)
    setPending(false)
    if (!saved) return
    toast.success(message)
    onClose()
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        if (draftError || !instant) {
          toast.error(draftError ?? 'Informe o horário da partida.')
          return
        }
        void submit([{ match_id: match.id, court_id: courtId || null, scheduled_at: instant }], `${matchCode(match)} agendada.`)
      }}
    >
      <div className={cn('grid gap-4', atArena ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        <Field label="Data" htmlFor="schedule-match-day">
          <Input
            id="schedule-match-day"
            type="date"
            value={day}
            min={days[0]}
            max={days.at(-1)}
            disabled={pending}
            onChange={event => setDay(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Horário" htmlFor="schedule-match-clock">
          <Input id="schedule-match-clock" type="time" value={clock} disabled={pending} onChange={event => setClock(event.target.value)} className={cn(inputClass, 'font-mono')} />
        </Field>
        {atArena && (
          <Field label="Quadra" htmlFor="schedule-match-court">
            <select id="schedule-match-court" value={courtId} disabled={pending} onChange={event => setCourtId(event.target.value)} className={selectClass}>
              <option value="">Sem quadra</option>
              {selectableCourts.map(court => (
                <option key={court.id} value={court.id}>
                  {court.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      {!atArena && <p className="text-xs text-arena-navy-800/60">Fora da arena, as partidas ficam só com data e horário.</p>}
      {draftError ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {draftError}
        </p>
      ) : conflict ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {conflict}
        </p>
      ) : (
        <p className="flex items-center gap-2 text-sm text-emerald-700">
          <CheckCircle2 className="size-4 shrink-0" />
          Sem conflito de quadra ou de participante.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        <div>
          {match.scheduled_at && (
            <Button
              type="button"
              variant="ghost"
              className="h-11 px-4 text-red-600 hover:bg-red-50 hover:text-red-700"
              disabled={pending}
              onClick={() => void submit([{ match_id: match.id, court_id: null, scheduled_at: null }], `Horário de ${matchCode(match)} removido.`)}
            >
              Remover horário
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" className="h-11 px-5" disabled={pending} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" className="h-11 bg-arena-button px-5 text-white hover:bg-arena-button-hover" disabled={pending || Boolean(draftError)}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            Salvar
          </Button>
        </div>
      </div>
    </form>
  )
}

export function DistributeDialog({ context, open, initialDay, onClose }: { context: ScheduleContext; open: boolean; initialDay: string | null; onClose: () => void }) {
  return (
    <StandardModal
      open={open}
      onOpenChange={next => !next && onClose()}
      title="Distribuir partidas"
      description="Organiza as partidas em sequência pelas quadras, sem sobrepor quadra nem participante, respeitando a ordem das rodadas."
    >
      {open && <DistributeForm context={context} initialDay={initialDay ?? context.days[0] ?? ''} onClose={onClose} />}
    </StandardModal>
  )
}

function DistributeForm({ context, initialDay, onClose }: { context: ScheduleContext; initialDay: string; onClose: () => void }) {
  const { schedule, atArena, days } = context
  const [day, setDay] = useState(initialDay)
  const [clock, setClock] = useState(() => formatClock(dayStartMinutes(schedule, initialDay)))
  const [courtIds, setCourtIds] = useState(() => courtsWithWindow(context, initialDay))
  const [simultaneous, setSimultaneous] = useState(String(DEFAULT_SIMULTANEOUS))
  const [onlyUnscheduled, setOnlyUnscheduled] = useState(true)
  const [pending, setPending] = useState(false)
  const availableCourts = courtsWithWindow(context, day)
  const startMinutes = parseClock(clock)
  const count = Number(simultaneous)
  const validCount = Number.isInteger(count) && count >= 1 && count <= MAX_SIMULTANEOUS

  const plan = useMemo(
    () =>
      distributeMatches({
        matches: context.matches,
        day,
        startMinutes: startMinutes ?? 0,
        matchMinutes: schedule.championship.match_minutes,
        intervalMinutes: schedule.championship.interval_minutes,
        onlyUnscheduled,
        target: atArena ? { kind: 'courts', courtIds, windows: schedule.windows } : { kind: 'simultaneous', count: validCount ? count : 0 },
      }),
    [context.matches, day, startMinutes, schedule, onlyUnscheduled, atArena, courtIds, validCount, count],
  )

  function changeDay(next: string) {
    setDay(next)
    setClock(formatClock(dayStartMinutes(schedule, next)))
    setCourtIds(courtsWithWindow(context, next))
  }

  function toggleCourt(courtId: string, checked: boolean) {
    setCourtIds(current => (checked ? [...current, courtId] : current.filter(id => id !== courtId)))
  }

  async function submit() {
    if (startMinutes === null) {
      toast.error('Informe a partir de que horário distribuir.')
      return
    }
    if (plan.placed === 0) return
    if (plan.items.length > SCHEDULE_BATCH_LIMIT) {
      toast.error(`Distribua no máximo ${SCHEDULE_BATCH_LIMIT} partidas por vez.`)
      return
    }
    setPending(true)
    const saved = await saveItems(context, plan.items)
    setPending(false)
    if (!saved) return
    toast.success(
      atArena
        ? `${plan.placed} partida(s) distribuídas em ${courtIds.length} quadra(s).`
        : `${plan.placed} partida(s) distribuídas com até ${count} simultânea(s).`,
    )
    onClose()
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Dia" htmlFor="distribute-day">
          <select id="distribute-day" value={day} disabled={pending} onChange={event => changeDay(event.target.value)} className={selectClass}>
            {days.map(item => (
              <option key={item} value={item}>
                {formatDayShort(item)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="A partir de" htmlFor="distribute-clock">
          <Input id="distribute-clock" type="time" value={clock} disabled={pending} onChange={event => setClock(event.target.value)} className={cn(inputClass, 'font-mono')} />
        </Field>
      </div>
      {atArena ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-arena-navy-800">Quadras disponíveis</legend>
          {availableCourts.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-4 text-sm text-arena-navy-800/70">
              Nenhuma quadra tem janela reservada neste dia. Reserve uma janela em “Janelas de quadra” antes de distribuir.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {availableCourts.map(courtId => (
                <label key={courtId} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm text-arena-navy-800">
                  <Checkbox
                    checked={courtIds.includes(courtId)}
                    disabled={pending}
                    onCheckedChange={value => toggleCourt(courtId, value === true)}
                    aria-label={context.courtName(courtId)}
                  />
                  {context.courtName(courtId)}
                </label>
              ))}
            </div>
          )}
          <p className="text-xs text-arena-navy-800/60">Só entram quadras com janela reservada no dia. As partidas precisam caber dentro da janela.</p>
        </fieldset>
      ) : (
        <Field label="Partidas simultâneas" htmlFor="distribute-simultaneous" hint={
            validCount
              ? 'Fora da arena não há quadras cadastradas: defina quantas partidas podem acontecer ao mesmo tempo.'
              : `Informe de 1 a ${MAX_SIMULTANEOUS} partidas simultâneas.`
          }
        >
          <Input
            id="distribute-simultaneous"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_SIMULTANEOUS}
            value={simultaneous}
            disabled={pending}
            onChange={event => setSimultaneous(event.target.value)}
            className={inputClass}
          />
        </Field>
      )}
      <label className="flex items-center gap-3 text-sm text-arena-navy-800">
        <Checkbox checked={onlyUnscheduled} disabled={pending} onCheckedChange={value => setOnlyUnscheduled(value === true)} aria-label="Só partidas sem horário" />
        Só partidas sem horário (manter as já agendadas)
      </label>
      {plan.eligible > 0 && plan.unplaced > 0 && (atArena || validCount) && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            {plan.placed} de {plan.eligible} partida(s) cabem neste dia. As outras {plan.unplaced} ficam sem horário
            {plan.cleared > 0 ? `, e ${plan.cleared} delas perde(m) o horário atual` : ''}.
          </span>
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
        <Button type="button" variant="outline" className="h-11 px-5" disabled={pending} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" className="h-11 bg-arena-button px-5 text-white hover:bg-arena-button-hover" disabled={pending || plan.placed === 0}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          Distribuir {plan.placed} partida(s)
        </Button>
      </div>
    </form>
  )
}
