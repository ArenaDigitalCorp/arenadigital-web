'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { arenaDataTable } from '@/lib/arena-data-table'
import { cn } from '@/lib/utils'
import { releaseCourtWindowAction, reserveCourtWindowAction, saveScheduleSettingsAction } from '../actions'
import { localInputIssue, localInputToInstant, splitLocalInput } from '../datetime'
import { dayStartMinutes, formatClock, formatDayShort, localDay, localMinutes, matchesInWindow, windowState } from '../schedule'
import type { ActionFailure, ChampionshipSchedule, ScheduleWindow } from '../types'
import { DateTimeFields, Field, inputClass, Section, selectClass } from './form'

const DEFAULT_WINDOW_MINUTES = 240
const MAX_WINDOW_MS = 24 * 60 * 60_000
const LAST_MINUTE = 23 * 60 + 59

function defaultWindow(schedule: ChampionshipSchedule, day: string | undefined): { startsAt: string; endsAt: string } {
  if (!day) return { startsAt: '', endsAt: '' }
  const start = dayStartMinutes(schedule, day)
  return { startsAt: `${day}T${formatClock(start)}`, endsAt: `${day}T${formatClock(Math.min(LAST_MINUTE, start + DEFAULT_WINDOW_MINUTES))}` }
}

function windowRangeError(startsAt: string, endsAt: string): string | null {
  const issue = localInputIssue(startsAt, 'de início da janela') ?? localInputIssue(endsAt, 'de fim da janela')
  if (issue) return issue
  const start = localInputToInstant(startsAt)
  const end = localInputToInstant(endsAt)
  if (!start) return 'Informe o início da janela.'
  if (!end) return 'Informe o fim da janela.'
  const span = Date.parse(end) - Date.parse(start)
  if (span <= 0) return 'O fim da janela precisa ser depois do início.'
  if (span > MAX_WINDOW_MS) return 'Uma janela pode ter no máximo 24 horas.'
  if (Date.parse(end) <= Date.now()) return 'A janela precisa terminar no futuro.'
  return null
}

function windowRange(window: ScheduleWindow): string {
  const sameDay = localDay(window.starts_at) === localDay(window.ends_at)
  const end = formatClock(localMinutes(window.ends_at))
  return `${formatClock(localMinutes(window.starts_at))} – ${sameDay ? end : `${formatDayShort(localDay(window.ends_at))} ${end}`}`
}

export function CourtWindowsSection({
  arenaId,
  schedule,
  days,
  editable,
  onApply,
  onFailed,
}: {
  arenaId: string
  schedule: ChampionshipSchedule
  days: string[]
  editable: boolean
  onApply: (schedule: ChampionshipSchedule) => void
  onFailed: (failure: ActionFailure) => boolean
}) {
  const activeCourts = schedule.courts.filter(court => court.active)
  const [courtId, setCourtId] = useState(activeCourts[0]?.id ?? '')
  const [range, setRange] = useState(() => defaultWindow(schedule, days[0]))
  const [pending, setPending] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [releasingId, setReleasingId] = useState<string | null>(null)
  const courtNames = new Map(schedule.courts.map(court => [court.id, court.name]))
  const windows = schedule.windows.filter(window => window.active).sort((first, second) => Date.parse(first.starts_at) - Date.parse(second.starts_at))
  const released = schedule.windows.length - windows.length
  const firstDay = days[0]
  const lastDay = days.at(-1)

  async function reserve() {
    if (!courtId) {
      toast.error('Escolha a quadra.')
      return
    }
    const error = windowRangeError(range.startsAt, range.endsAt)
    if (error) {
      toast.error(error)
      return
    }
    setPending(true)
    const result = await reserveCourtWindowAction(arenaId, {
      championshipId: schedule.championship.id,
      courtId,
      startsAt: range.startsAt,
      endsAt: range.endsAt,
    })
    setPending(false)
    if (!result.success) {
      onFailed(result)
      return
    }
    toast.success('Janela reservada na agenda da arena.')
    onApply(result.data)
  }

  async function release(window: ScheduleWindow) {
    setReleasingId(window.id)
    const result = await releaseCourtWindowAction(arenaId, { championshipId: schedule.championship.id, windowId: window.id })
    setReleasingId(null)
    setConfirmingId(null)
    if (!result.success) {
      onFailed(result)
      return
    }
    toast.success('Janela liberada. O horário voltou para a agenda da arena.')
    onApply(result.data)
  }

  return (
    <Section
      title="Janelas de quadra"
      description="Horários reservados na agenda da arena para o campeonato. Partidas com quadra precisam caber em uma dessas janelas, e nenhuma reserva comum pode ocupar o mesmo horário."
    >
      {editable && (
        <form
          className="grid gap-4 sm:grid-cols-2 lg:max-w-3xl"
          onSubmit={event => {
            event.preventDefault()
            void reserve()
          }}
        >
          <Field label="Quadra" htmlFor="window-court" className="sm:col-span-2 sm:max-w-xs">
            <select id="window-court" value={courtId} disabled={pending || activeCourts.length === 0} onChange={event => setCourtId(event.target.value)} className={selectClass}>
              {activeCourts.length === 0 && <option value="">Nenhuma quadra ativa</option>}
              {activeCourts.map(court => (
                <option key={court.id} value={court.id}>
                  {court.name}
                </option>
              ))}
            </select>
          </Field>
          <DateTimeFields
            id="window-start"
            value={range.startsAt}
            onChange={startsAt => setRange(current => ({ ...current, startsAt }))}
            dateLabel="Data de início"
            timeLabel="Horário de início"
            minDate={firstDay}
            maxDate={lastDay}
            disabled={pending}
          />
          <DateTimeFields
            id="window-end"
            value={range.endsAt}
            onChange={endsAt => setRange(current => ({ ...current, endsAt }))}
            dateLabel="Data de fim"
            timeLabel="Horário de fim"
            minDate={splitLocalInput(range.startsAt).date || firstDay}
            disabled={pending}
          />
          <div className="sm:col-span-2">
            <Button type="submit" className="h-11 bg-arena-button px-5 text-white hover:bg-arena-button-hover" disabled={pending || activeCourts.length === 0}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              Reservar janela
            </Button>
          </div>
        </form>
      )}
      <div className="overflow-x-auto">
        <table className={arenaDataTable.table}>
          <thead>
            <tr className={arenaDataTable.theadRow}>
              <th className={arenaDataTable.th}>Dia</th>
              <th className={arenaDataTable.th}>Quadra</th>
              <th className={arenaDataTable.th}>Horário</th>
              <th className={arenaDataTable.th}>Partidas</th>
              <th className={arenaDataTable.th}>Situação</th>
              {editable && <th className={arenaDataTable.thRight}>Ação</th>}
            </tr>
          </thead>
          <tbody>
            {windows.length === 0 && (
              <tr>
                <td colSpan={editable ? 6 : 5} className={arenaDataTable.emptyCell}>
                  Nenhuma janela reservada.
                </td>
              </tr>
            )}
            {windows.map(window => {
              const state = windowState(window)
              const scheduled = matchesInWindow(window, schedule.matches)
              return (
                <tr key={window.id} className={cn(arenaDataTable.tbodyRow, state === 'finished' && 'text-arena-navy-800/50')}>
                  <td className={cn(arenaDataTable.td, 'whitespace-nowrap text-xs')}>{formatDayShort(localDay(window.starts_at))}</td>
                  <td className={cn(arenaDataTable.td, 'text-xs')}>{courtNames.get(window.court_id) ?? 'Quadra removida'}</td>
                  <td className={cn(arenaDataTable.td, 'whitespace-nowrap font-mono text-xs')}>{windowRange(window)}</td>
                  <td className={cn(arenaDataTable.td, 'text-xs')}>{scheduled}</td>
                  <td className={cn(arenaDataTable.td, 'text-xs')}>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        state === 'reserved' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500',
                      )}
                    >
                      {state === 'reserved' ? 'Reservada' : 'Encerrada'}
                    </span>
                  </td>
                  {editable && (
                    <td className={arenaDataTable.tdRight}>
                      {state === 'reserved' &&
                        (confirmingId === window.id ? (
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button type="button" size="sm" variant="ghost" disabled={releasingId === window.id} onClick={() => setConfirmingId(null)}>
                              Voltar
                            </Button>
                            <Button type="button" size="sm" variant="destructive" disabled={releasingId === window.id} onClick={() => void release(window)}>
                              {releasingId === window.id && <Loader2 className="size-4 animate-spin" />}
                              Confirmar liberação
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={scheduled > 0 || releasingId !== null}
                            title={scheduled > 0 ? 'Mova ou remova o horário das partidas desta janela antes de liberar.' : undefined}
                            onClick={() => setConfirmingId(window.id)}
                          >
                            Liberar
                          </Button>
                        ))}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {released > 0 && <p className="text-xs text-arena-navy-800/50">{released} janela(s) liberada(s) não aparecem na lista.</p>}
    </Section>
  )
}

type RulesDraft = { matchMinutes: string; intervalMinutes: string; toleranceMinutes: string }

const RULE_LIMITS: Record<keyof RulesDraft, { label: string; min: number; max: number }> = {
  matchMinutes: { label: 'A duração da partida', min: 5, max: 600 },
  intervalMinutes: { label: 'O intervalo entre partidas', min: 0, max: 240 },
  toleranceMinutes: { label: 'A tolerância de atraso', min: 0, max: 240 },
}

function rulesError(draft: RulesDraft): string | null {
  for (const key of Object.keys(RULE_LIMITS) as (keyof RulesDraft)[]) {
    const { label, min, max } = RULE_LIMITS[key]
    const value = Number(draft[key])
    if (draft[key].trim() === '' || !Number.isInteger(value) || value < min || value > max) return `${label} deve ser um número inteiro entre ${min} e ${max} minutos.`
  }
  return null
}

export function ScheduleRulesSection({
  arenaId,
  schedule,
  editable,
  onApply,
  onFailed,
}: {
  arenaId: string
  schedule: ChampionshipSchedule
  editable: boolean
  onApply: (schedule: ChampionshipSchedule) => void
  onFailed: (failure: ActionFailure) => boolean
}) {
  const { championship } = schedule
  const initial: RulesDraft = {
    matchMinutes: String(championship.match_minutes),
    intervalMinutes: String(championship.interval_minutes),
    toleranceMinutes: String(championship.tolerance_minutes),
  }
  const [draft, setDraft] = useState(initial)
  const [pending, setPending] = useState(false)
  const changed = (Object.keys(initial) as (keyof RulesDraft)[]).some(key => draft[key].trim() !== initial[key])

  async function save() {
    const error = rulesError(draft)
    if (error) {
      toast.error(error)
      return
    }
    setPending(true)
    const result = await saveScheduleSettingsAction(arenaId, {
      championshipId: championship.id,
      expectedRevision: championship.revision,
      matchMinutes: Number(draft.matchMinutes),
      intervalMinutes: Number(draft.intervalMinutes),
      toleranceMinutes: Number(draft.toleranceMinutes),
    })
    setPending(false)
    if (!result.success) {
      onFailed(result)
      return
    }
    toast.success('Regras da programação salvas.')
    onApply(result.data)
  }

  return (
    <Section title="Regras da programação" description="Valem para a grade, para a distribuição automática e para a checagem de conflitos.">
      <form
        className="space-y-5"
        onSubmit={event => {
          event.preventDefault()
          void save()
        }}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Duração da partida (min)" htmlFor="rules-match">
            <Input
              id="rules-match"
              type="number"
              inputMode="numeric"
              min={5}
              max={600}
              value={draft.matchMinutes}
              disabled={!editable || pending}
              onChange={event => setDraft(current => ({ ...current, matchMinutes: event.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label="Intervalo entre partidas (min)" htmlFor="rules-interval">
            <Input
              id="rules-interval"
              type="number"
              inputMode="numeric"
              min={0}
              max={240}
              value={draft.intervalMinutes}
              disabled={!editable || pending}
              onChange={event => setDraft(current => ({ ...current, intervalMinutes: event.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label="Tolerância de atraso (min)" htmlFor="rules-tolerance" hint="Informativa: tempo de espera antes de o organizador aplicar W.O.">
            <Input
              id="rules-tolerance"
              type="number"
              inputMode="numeric"
              min={0}
              max={240}
              value={draft.toleranceMinutes}
              disabled={!editable || pending}
              onChange={event => setDraft(current => ({ ...current, toleranceMinutes: event.target.value }))}
              className={inputClass}
            />
          </Field>
        </div>
        {editable && (
          <div className="flex justify-end">
            <Button type="submit" className="h-11 bg-arena-button px-5 text-white hover:bg-arena-button-hover" disabled={pending || !changed}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              Salvar regras
            </Button>
          </div>
        )}
      </form>
    </Section>
  )
}
