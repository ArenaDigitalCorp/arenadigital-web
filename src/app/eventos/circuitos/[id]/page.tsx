import type { Metadata } from 'next'
import { cache } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, ChevronRight, MapPin, Medal, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  COMPOSITION_CHOICE_LABEL,
  bestResultsNote,
  formatPoints,
  rankingCell,
  rankingDescription,
  rankingTrend,
  rankingTrendLabel,
  seasonLabel,
  tiebreakSummary,
  weightLabel,
  type RankingTrend,
} from '@/modules/championships/circuit-view'
import { formatChampionshipPeriod } from '@/modules/championships/datetime'
import { ChampionshipStatusBadge } from '@/modules/championships/components/ChampionshipStatusBadge'
import {
  TREND_GLYPH,
  athletesInRankingLabel,
  circuitTabLabel,
  columnDetail,
  columnHref,
  columnLabel,
  lastStageLabel,
  participationLabel,
  resultsByStage,
  scoringTableLabel,
  selectRankingCategory,
  stageFinalLabel,
  standingLabel,
} from '@/modules/athlete-events/circuit-showcase'
import { cardClass, mutedText, wideContainer } from '@/modules/athlete-events/components/styles'
import { cityLabel } from '@/modules/athlete-events/format'
import { EVENTS_HOME, PUBLIC_CIRCUIT_TABS, championshipPath, circuitPath, isUuid, publicCircuitTabFrom, singleParam } from '@/modules/athlete-events/paths'
import { getPublicCircuit } from '@/modules/athlete-events/server'
import type { PublicCircuit, PublicCircuitCategory, PublicCircuitColumn, PublicCircuitResult, PublicCircuitRow } from '@/modules/athlete-events/types'

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const loadCircuit = cache(async (id: string) => (isUuid(id) ? getPublicCircuit(id) : null))

const TREND_TONE: Record<Exclude<RankingTrend, 'none'>, string> = {
  up: 'text-emerald-600',
  down: 'text-red-600',
  same: 'text-arena-navy-800/35',
  new: 'text-amber-500',
}

const RANKING_TABLE = cn(
  'w-full border-collapse text-sm text-arena-navy-800',
  '[&_th]:px-3 [&_th]:py-3 [&_th]:text-center [&_th]:align-bottom [&_th]:text-xs [&_th]:font-semibold [&_th]:text-[#007793]',
  '[&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:z-10 [&_th:first-child]:bg-white [&_th:first-child]:text-left [&_th:nth-child(2)]:text-right',
  '[&_td]:border-t [&_td]:border-slate-100 [&_td]:px-3 [&_td]:py-2.5 [&_td]:text-center [&_td]:tabular-nums',
  '[&_td:first-child]:sticky [&_td:first-child]:left-0 [&_td:first-child]:bg-white [&_td:first-child]:text-left',
  '[&_td:nth-child(2)]:text-right [&_td:nth-child(2)]:font-bold',
)

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const circuit = await loadCircuit((await params).id).catch(() => null)
  return circuit ? { title: `${circuit.name} | Arena Digital`, description: circuit.description?.slice(0, 160) ?? undefined } : {}
}

export default async function CircuitPage({ params, searchParams }: PageProps) {
  const { id } = await params
  const circuit = await loadCircuit(id)
  if (!circuit) notFound()
  const query = await searchParams
  const tab = publicCircuitTabFrom(query.aba)
  const finished = circuit.status === 'finished'
  const place = [circuit.arena.name, cityLabel(circuit.arena)].filter(Boolean).join(' · ')

  return (
    <div className={cn(wideContainer, 'space-y-6 py-8')}>
      <nav aria-label="Trilha" className="flex flex-wrap items-center gap-1 text-xs text-arena-navy-800/55">
        <Link href={EVENTS_HOME} className="hover:text-arena-navy-800">
          Eventos
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span aria-current="page" className="truncate font-semibold text-arena-navy-800">
          {circuit.name}
        </span>
      </nav>

      <header className="rounded-3xl bg-arena-navy-800 p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-arena-navy-800">
            <Trophy className="h-3.5 w-3.5" />
            Circuito
          </span>
          {finished && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">Temporada encerrada</span>}
        </div>
        <h1 className="mt-3 max-w-3xl font-heading text-3xl font-black leading-tight sm:text-4xl">{circuit.name}</h1>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-white/85">
          {circuit.sport_name && (
            <span className="flex items-center gap-1.5">
              <Medal className="h-4 w-4" />
              {circuit.sport_name}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4" />
            Temporada de {seasonLabel(circuit)}
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4" />
            {place}
          </span>
        </div>
        {circuit.description?.trim() && <p className="mt-4 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-white/80">{circuit.description}</p>}
      </header>

      <nav aria-label="Seções do circuito" className="flex gap-1 overflow-x-auto border-b border-arena-navy-800/10">
        {PUBLIC_CIRCUIT_TABS.map(item => (
          <Link
            key={item}
            href={circuitPath(circuit.id, item)}
            aria-current={item === tab ? 'page' : undefined}
            className={cn(
              '-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold transition',
              item === tab ? 'border-arena-button text-arena-navy-800' : 'border-transparent text-arena-navy-800/55 hover:text-arena-navy-800',
            )}
          >
            {circuitTabLabel(item, circuit)}
          </Link>
        ))}
      </nav>

      {tab === 'etapas' && <StagesTab circuit={circuit} />}
      {tab === 'ranking' && <RankingTab circuit={circuit} requestedCategory={singleParam(query.categoria)} />}
      {tab === 'categorias' && <CategoriesTab circuit={circuit} />}
    </div>
  )
}

function EmptyState({ children }: { children: string }) {
  return <p className={cn(cardClass, 'p-8 text-center', mutedText)}>{children}</p>
}

function StandingNote({ category }: { category: Pick<PublicCircuitCategory, 'me'> }) {
  if (!category.me) return null
  return <p className="w-fit rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-900">{standingLabel(category.me)}</p>
}

function StagesTab({ circuit }: { circuit: PublicCircuit }) {
  if (circuit.stages.length === 0) return <EmptyState>As etapas aparecem aqui quando a organização publicar a primeira.</EmptyState>
  return (
    <ol className="space-y-3">
      {circuit.stages.map((stage, index) => {
        const finalLabel = stageFinalLabel(stage)
        return (
          <li key={stage.championship_id}>
            <Link
              href={championshipPath(stage.championship_id)}
              className={cn(cardClass, 'flex items-center gap-4 p-4 transition hover:border-arena-navy-800/25')}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-arena-navy-800/5 font-bold text-arena-navy-800">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-arena-navy-800">{stage.name}</span>
                  <ChampionshipStatusBadge status={stage.status} startsAt={stage.starts_at} />
                </div>
                <p className={mutedText}>
                  {formatChampionshipPeriod(stage.starts_at, stage.ends_at)} · peso {weightLabel(stage.weight_percent)}
                </p>
                {finalLabel && (
                  <p className="flex items-center gap-1 text-xs font-semibold text-amber-800">
                    <Trophy className="h-3.5 w-3.5" />
                    {finalLabel}
                  </p>
                )}
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-arena-navy-800/40" />
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

function CategoriesTab({ circuit }: { circuit: PublicCircuit }) {
  const { categories } = circuit.ranking
  if (categories.length === 0) return <EmptyState>Este circuito ainda não tem categorias.</EmptyState>
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {categories.map(category => (
        <li key={category.id} className={cn(cardClass, 'space-y-3 p-4')}>
          <div>
            <p className="font-semibold text-arena-navy-800">{category.name}</p>
            <p className={mutedText}>
              {COMPOSITION_CHOICE_LABEL[category.composition]} · {athletesInRankingLabel(category)}
            </p>
          </div>
          <StandingNote category={category} />
          <Link
            href={circuitPath(circuit.id, 'ranking', category.id)}
            className="inline-flex items-center gap-0.5 text-sm font-semibold text-arena-button underline-offset-2 hover:underline"
          >
            Ver o ranking
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function RankingTab({ circuit, requestedCategory }: { circuit: PublicCircuit; requestedCategory: string | null }) {
  const { categories, stages: columns } = circuit.ranking
  const category = selectRankingCategory(categories, requestedCategory)
  if (!category) return <EmptyState>Este circuito ainda não tem categorias no ranking.</EmptyState>
  const finished = circuit.status === 'finished'
  const lastStage = lastStageLabel(category, columns)

  return (
    <div className="space-y-4">
      {categories.length > 1 && (
        <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Categorias">
          {categories.map(item => (
            <Link
              key={item.id}
              href={circuitPath(circuit.id, 'ranking', item.id)}
              aria-current={item.id === category.id ? 'page' : undefined}
              className={cn(
                'shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition',
                item.id === category.id ? 'bg-arena-navy-800 text-white' : 'bg-white text-arena-navy-800 ring-1 ring-arena-navy-800/15 hover:bg-arena-navy-800/5',
              )}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      )}

      <section className={cn(cardClass, 'space-y-4 p-4 sm:p-6')}>
        <div className="space-y-1">
          <h2 className="font-heading text-lg font-bold text-arena-navy-800">
            {finished ? 'Classificação final' : 'Ranking parcial'} · {category.name}
          </h2>
          <p className={mutedText}>{rankingDescription(finished, category.composition)}</p>
          <p className="text-xs text-arena-navy-800/55">{[athletesInRankingLabel(category), lastStage].filter(Boolean).join(' · ')}</p>
        </div>
        <StandingNote category={category} />
        {category.rows.length === 0 ? (
          <p className={cn('py-8 text-center', mutedText)}>Ninguém pontuou ainda. O ranking aparece quando uma etapa com esta categoria é concluída.</p>
        ) : (
          <RankingTable category={category} columns={columns} />
        )}
      </section>

      <ScoringNotes scoring={circuit.scoring} />
    </div>
  )
}

function ScoringNotes({ scoring }: { scoring: PublicCircuit['scoring'] }) {
  const lines = [
    scoring.table.length > 0 ? `Pontos por colocação: ${scoringTableLabel(scoring.table)}.` : null,
    participationLabel(scoring.participation),
    'O peso de cada etapa multiplica os pontos dela.',
    bestResultsNote(scoring.best_results),
    `Desempate: ${tiebreakSummary(scoring.tiebreakers)}.`,
  ].filter((line): line is string => Boolean(line))
  return (
    <section className="space-y-1 px-1 text-xs text-arena-navy-800/55">
      <h2 className="font-semibold text-arena-navy-800/70">Como a pontuação funciona</h2>
      {lines.map(line => (
        <p key={line}>{line}</p>
      ))}
    </section>
  )
}

function StageColumnHeader({ column }: { column: PublicCircuitColumn }) {
  const href = columnHref(column)
  const label = columnLabel(column)
  const detail = columnDetail(column)
  return (
    <th scope="col" className="min-w-24">
      {href ? (
        <Link href={href} className="line-clamp-2 underline-offset-2 hover:underline">
          {label}
        </Link>
      ) : (
        <span className={cn('line-clamp-2', column.state === 'blocked' && 'text-arena-navy-800/45')}>{label}</span>
      )}
      {detail && <span className="block text-[10px] font-medium text-arena-navy-800/45">{detail}</span>}
    </th>
  )
}

function RankingTable({ category, columns }: { category: PublicCircuitCategory; columns: PublicCircuitColumn[] }) {
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className={RANKING_TABLE}>
        <thead>
          <tr>
            <th scope="col">Atleta</th>
            <th scope="col">Total</th>
            {columns.map(column => (
              <StageColumnHeader key={column.key} column={column} />
            ))}
          </tr>
        </thead>
        <tbody>
          {category.rows.map((row, index) => (
            <RankingRow key={index} category={category} row={row} columns={columns} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function RankingRow({ category, row, columns }: { category: PublicCircuitCategory; row: PublicCircuitRow; columns: PublicCircuitColumn[] }) {
  const trend = rankingTrend(category, row)
  const results = resultsByStage(row)
  return (
    <tr>
      <td>
        <div className="flex max-w-44 items-center gap-1.5 sm:max-w-64">
          <span className="w-8 shrink-0 font-bold">{row.position}º</span>
          {trend !== 'none' && (
            <span className={cn('w-3 shrink-0 text-[10px]', TREND_TONE[trend])}>
              <span aria-hidden>{TREND_GLYPH[trend]}</span>
              <span className="sr-only">{rankingTrendLabel(trend, row)}</span>
            </span>
          )}
          <span className="truncate font-semibold">{row.name}</span>
        </div>
      </td>
      <td>{formatPoints(row.total)}</td>
      {columns.map(column => (
        <ResultCell key={column.key} result={results.get(column.key)} />
      ))}
    </tr>
  )
}

function ResultCell({ result }: { result: PublicCircuitResult | undefined }) {
  const cell = rankingCell(result)
  if (cell.kind === 'absent') return <td className="text-arena-navy-800/30">—</td>
  if (cell.kind === 'counted') return <td>{formatPoints(cell.points)}</td>
  return (
    <td className="text-arena-navy-800/40 line-through">
      {formatPoints(cell.points)}
      <span className="sr-only"> (descartado)</span>
    </td>
  )
}
