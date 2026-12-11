'use client'

import { Medal, RotateCcw, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { isSuperTiebreakSet } from '../bracket/score'
import { secondChanceByeNotice } from '../bracket/rules'
import {
  BRACKET_LABEL,
  bracketRoundLabel,
  directAdvanceCount,
  groupTitle,
  hasSecondChance,
  isDecided,
  knockoutRoundLabel,
  matchBracket,
  matchLegs,
  matchPhaseLabel,
  matchStatusLabel,
  maxKnockoutRound,
  NO_CHAMPION_NOTE,
  podiumPlaceLabel,
  podiumWithoutChampion,
  slotLabel,
  thirdPlaceMatchIds,
} from '../competition'
import { formatChampionshipDateTime } from '../datetime'
import type { CategoryCompetition, CompetitionEvent, CompetitionGroup, CompetitionMatch, MatchBracket, MatchSlot, MatchStatus } from '../types'

export const STATUS_TONE: Record<MatchStatus, string> = {
  waiting: 'bg-slate-100 text-slate-600',
  ready: 'bg-sky-50 text-sky-700',
  completed: 'bg-emerald-50 text-emerald-700',
  walkover: 'bg-amber-50 text-amber-700',
  bye: 'bg-slate-100 text-slate-500',
}

const EVENT_LABEL: Record<CompetitionEvent['action'], string> = {
  draw_persisted: 'Chave gerada',
  draw_discarded: 'Chave descartada',
  result_recorded: 'Resultado lançado',
  result_reopened: 'Resultado reaberto',
}

export interface MatchActions {
  canRecord: boolean
  onRecord: (match: CompetitionMatch) => void
  onReopen: (match: CompetitionMatch) => void
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value)
}

function SideRow({ competition, match, slot }: { competition: CategoryCompetition; match: CompetitionMatch; slot: MatchSlot }) {
  const label = slotLabel(match, slot, competition.matches)
  const known = slot === 'a' ? match.entry_a !== null : match.entry_b !== null
  const winner = match.winner_slot === slot
  const decided = match.status === 'completed' || match.status === 'walkover' || match.status === 'bye'
  const rules = competition.category.rules
  const sets = match.outcome === 'played' ? (match.score?.sets ?? []) : []
  return (
    <div className="flex items-center justify-between gap-3">
      <span
        className={cn(
          'min-w-0 truncate text-sm',
          known ? 'text-arena-navy-800' : 'italic text-arena-navy-800/50',
          winner && 'font-bold',
          decided && !winner && known && 'text-arena-navy-800/60',
        )}
      >
        {label}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {sets.map((set, index) => (
          <span
            key={index}
            className={cn(
              'w-6 text-center text-sm tabular-nums',
              set[slot === 'a' ? 0 : 1] > set[slot === 'a' ? 1 : 0] ? 'font-bold text-arena-navy-800' : 'text-arena-navy-800/60',
              rules && isSuperTiebreakSet(rules, index) && 'text-xs',
            )}
          >
            {set[slot === 'a' ? 0 : 1]}
          </span>
        ))}
        {match.outcome === 'walkover' && winner && <span className="text-xs font-semibold text-amber-700">W.O.</span>}
      </span>
    </div>
  )
}

export function MatchCard({
  competition,
  match,
  highlighted,
  actions,
  showPhase = false,
}: {
  competition: CategoryCompetition
  match: CompetitionMatch
  highlighted: boolean
  actions: MatchActions
  showPhase?: boolean
}) {
  const decided = isDecided(match)
  const statusLabel = matchStatusLabel(match)
  return (
    <div
      id={`match-${match.id}`}
      tabIndex={highlighted ? -1 : undefined}
      className={cn(
        'min-w-0 scroll-mt-24 rounded-lg border bg-white px-3 py-2.5 shadow-sm transition',
        highlighted ? 'border-amber-400 ring-2 ring-amber-300' : 'border-slate-200',
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-arena-navy-800/60">
          Jogo {match.number}
          {showPhase && ` · ${matchPhaseLabel(match, competition.matches)}`}
        </span>
        <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_TONE[match.status])}>{statusLabel}</span>
      </div>
      <div className="space-y-1">
        <SideRow competition={competition} match={match} slot="a" />
        <SideRow competition={competition} match={match} slot="b" />
      </div>
      {actions.canRecord && (match.status === 'ready' || decided) && (
        <div className="mt-2.5 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
          <Button type="button" size="sm" variant={decided ? 'outline' : 'default'} className={cn('h-8', !decided && 'bg-arena-button text-white hover:bg-arena-button-hover')} onClick={() => actions.onRecord(match)}>
            {decided ? 'Corrigir' : 'Lançar resultado'}
          </Button>
          {decided && (
            <Button type="button" size="sm" variant="ghost" className="h-8 text-arena-navy-800/70" onClick={() => actions.onReopen(match)}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Reabrir
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

export function StandingsTable({ group }: { group: CompetitionGroup }) {
  if (!group.standings.length) return <p className="text-sm text-arena-navy-800/60">Sem participantes.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">
            <th className="py-2 pr-2 font-semibold">#</th>
            <th className="py-2 pr-3 font-semibold">Participante</th>
            <th className="px-2 py-2 text-center font-semibold" title="Jogos">J</th>
            <th className="px-2 py-2 text-center font-semibold" title="Vitórias">V</th>
            <th className="px-2 py-2 text-center font-semibold" title="Derrotas">D</th>
            <th className="px-2 py-2 text-center font-semibold" title="Pontos">Pts</th>
            <th className="px-2 py-2 text-center font-semibold" title="Saldo de sets">Sets</th>
            <th className="px-2 py-2 text-center font-semibold" title="Saldo de games">Games</th>
          </tr>
        </thead>
        <tbody>
          {group.standings.map(row => (
            <tr key={row.entry.id} className="border-b border-slate-100 last:border-0">
              <td className="py-2 pr-2 font-semibold text-arena-navy-800/70">{row.rank}</td>
              <td className="max-w-[240px] truncate py-2 pr-3 font-medium text-arena-navy-800">{row.entry.label}</td>
              <td className="px-2 py-2 text-center tabular-nums">{row.played}</td>
              <td className="px-2 py-2 text-center tabular-nums">{row.wins}</td>
              <td className="px-2 py-2 text-center tabular-nums">{row.losses}</td>
              <td className="px-2 py-2 text-center font-bold tabular-nums text-arena-navy-800">{row.points}</td>
              <td className="px-2 py-2 text-center tabular-nums">{signed(row.sets_won - row.sets_lost)}</td>
              <td className="px-2 py-2 text-center tabular-nums">{signed(row.games_won - row.games_lost)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function GroupBlock({
  competition,
  group,
  highlightId,
  actions,
}: {
  competition: CategoryCompetition
  group: CompetitionGroup
  highlightId: string | null
  actions: MatchActions
}) {
  const matches = competition.matches.filter(match => match.group_id === group.id).sort((first, second) => first.number - second.number)
  const legs = matchLegs(competition.matches, match => match.group_id ?? '')
  const returnLeg = matches.filter(match => legs.get(match.id) === 'Returno')
  const sections = returnLeg.length > 0
    ? [{ title: 'Turno', matches: matches.filter(match => legs.get(match.id) !== 'Returno') }, { title: 'Returno', matches: returnLeg }]
    : [{ title: null, matches }]
  return (
    <section className="space-y-4 rounded-lg border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-bold text-arena-navy-800">{groupTitle(competition, group)}</h3>
        <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', group.complete ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}>
          {group.complete ? 'Encerrado' : 'Em andamento'}
        </span>
      </div>
      <StandingsTable group={group} />
      {sections.map(section => section.matches.length > 0 && (
        <div key={section.title ?? 'all'} className="space-y-3">
          {section.title && <h4 className="text-sm font-semibold text-arena-navy-800">{section.title}</h4>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {section.matches.map(match => (
              <MatchCard key={match.id} competition={competition} match={match} highlighted={highlightId === match.id} actions={actions} showPhase />
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}

export function KnockoutBracket({
  competition,
  highlightId,
  actions,
}: {
  competition: CategoryCompetition
  highlightId: string | null
  actions: MatchActions
}) {
  const knockout = competition.matches.filter(match => match.stage === 'knockout')
  if (!knockout.length) return null
  if (hasSecondChance(knockout)) return <SecondChanceBracket competition={competition} highlightId={highlightId} actions={actions} />
  const thirdPlace = thirdPlaceMatchIds(competition.matches)
  const maxRound = maxKnockoutRound(competition.matches)
  const rounds = Array.from({ length: maxRound }, (_, index) =>
    knockout.filter(match => match.round === index + 1 && !thirdPlace.has(match.id)).sort((first, second) => first.position - second.position),
  )
  const thirdMatches = knockout.filter(match => thirdPlace.has(match.id))
  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid min-w-max auto-cols-[minmax(240px,260px)] grid-flow-col gap-5">
        {rounds.map((matches, index) => (
          <div key={index} className="flex flex-col">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">{knockoutRoundLabel(index + 1, maxRound)}</p>
            <div className="flex flex-1 flex-col justify-around gap-4">
              {matches.map(match => (
                <MatchCard key={match.id} competition={competition} match={match} highlighted={highlightId === match.id} actions={actions} />
              ))}
              {index === maxRound - 1 &&
                thirdMatches.map(match => (
                  <div key={match.id} className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">Disputa de 3º lugar</p>
                    <MatchCard competition={competition} match={match} highlighted={highlightId === match.id} actions={actions} />
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const BRACKET_ORDER: MatchBracket[] = ['main', 'lower', 'final']

function SecondChanceBracket({
  competition,
  highlightId,
  actions,
}: {
  competition: CategoryCompetition
  highlightId: string | null
  actions: MatchActions
}) {
  const knockout = competition.matches.filter(match => match.stage === 'knockout')
  const notice = secondChanceByeNotice(competition.category.format, directAdvanceCount(knockout))
  return (
    <div className="space-y-6">
      {notice && (
        <p role="note" className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          {notice}
        </p>
      )}
      {BRACKET_ORDER.map(bracket => {
        const matches = knockout.filter(match => matchBracket(match) === bracket)
        if (!matches.length) return null
        const rounds = [...new Set(matches.map(match => match.round))].sort((first, second) => first - second)
        return (
          <section key={bracket} aria-label={BRACKET_LABEL[bracket]} className="space-y-3">
            <h4 className="text-sm font-semibold text-arena-navy-800">{BRACKET_LABEL[bracket]}</h4>
            <div className="overflow-x-auto pb-2">
              <div className="grid min-w-max auto-cols-[minmax(240px,260px)] grid-flow-col gap-5">
                {rounds.map(round => {
                  const column = matches.filter(match => match.round === round).sort((first, second) => first.position - second.position)
                  return (
                    <div key={round} className="flex flex-col">
                      {bracket !== 'final' && (
                        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">
                          {bracketRoundLabel(column[0], knockout)}
                        </p>
                      )}
                      <div className="flex flex-1 flex-col justify-around gap-4">
                        {column.map(match => (
                          <MatchCard key={match.id} competition={competition} match={match} highlighted={highlightId === match.id} actions={actions} />
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}

const PODIUM_TONE: Record<number, string> = {
  1: 'border-amber-300 bg-amber-50 text-amber-800',
  2: 'border-slate-300 bg-slate-50 text-slate-700',
  3: 'border-orange-200 bg-orange-50 text-orange-800',
}

export function Podium({ competition }: { competition: CategoryCompetition }) {
  if (!competition.podium?.length) {
    return (
      <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-arena-navy-800/60">
        O pódio aparece quando a última partida da categoria tiver resultado.
      </p>
    )
  }
  const withoutChampion = podiumWithoutChampion(competition.podium)
  return (
    <div className="space-y-3">
      {withoutChampion && <p className="text-sm font-medium text-arena-navy-800/70">{NO_CHAMPION_NOTE}</p>}
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {competition.podium.map(item => {
          const Icon = item.place === 1 ? Trophy : Medal
          return (
            <li key={`${item.place}:${item.entry.id}`} className={cn('flex items-center gap-3 rounded-lg border p-4', PODIUM_TONE[item.place] ?? PODIUM_TONE[3])}>
              <Icon className="h-7 w-7 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{podiumPlaceLabel(item.place, withoutChampion)}</p>
                <p className="truncate text-base font-bold">{item.entry.label}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function EventsList({ competition }: { competition: CategoryCompetition }) {
  const events = competition.events ?? []
  if (!events.length) return <p className="text-sm text-arena-navy-800/60">Nenhum registro ainda.</p>
  const numberOf = new Map(competition.matches.map(match => [match.id, match.number]))
  return (
    <ul className="divide-y divide-slate-100">
      {events.map(event => (
        <li key={event.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 text-sm">
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold text-arena-navy-800">
              {event.action === 'result_recorded' && event.reason ? 'Resultado corrigido' : EVENT_LABEL[event.action]}
              {event.match_id && numberOf.has(event.match_id) && <span className="font-normal text-arena-navy-800/60"> · Jogo {numberOf.get(event.match_id)}</span>}
            </p>
            {event.reason && <p className="whitespace-pre-line text-arena-navy-800/70">{event.reason}</p>}
          </div>
          <p className="shrink-0 text-xs text-arena-navy-800/60">
            {event.actor_name ? `${event.actor_name} · ` : ''}
            {formatChampionshipDateTime(event.created_at)}
          </p>
        </li>
      ))}
    </ul>
  )
}
