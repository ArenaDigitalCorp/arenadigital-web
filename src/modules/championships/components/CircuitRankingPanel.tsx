'use client'

import { useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, BarChart3, Flag, Loader2, Minus, RefreshCw, Sparkles, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { arenaDataTable } from '@/lib/arena-data-table'
import { cn } from '@/lib/utils'
import type { Circuit, CircuitRanking, CircuitRankingCategory, CircuitRankingRow, CircuitRankingStage } from '../circuit-types'
import {
  COMPOSITION_CHOICE_LABEL,
  categoryPoints,
  countedStagesTotal,
  rankingCell,
  rankingTrend,
  rankingTrendLabel,
  tiebreakSummary,
  weightLabel,
  type RankingTrend,
} from '../circuit-view'
import { finalEligibilityNotes, finalEligibilityRule, finalForecast, finalForecastHeadline, type FinalForecast } from '../final-eligibility'
import { KpiCard, PanelEmpty, SectionCard } from './panel-ui'

const pointsFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

function points(value: number): string {
  return pointsFormat.format(value)
}

function athleteName(row: Pick<CircuitRankingRow, 'name'>): string {
  return row.name?.trim() || 'Atleta sem nome'
}

export function CircuitRankingPanel({
  circuit,
  ranking,
  error,
  loading,
  onRetry,
}: {
  circuit: Circuit
  ranking: CircuitRanking | null
  error: string | null
  loading: boolean
  onRetry: () => void
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  if (!ranking) {
    return (
      <SectionCard>
        <PanelEmpty
          icon={AlertTriangle}
          title="Não foi possível carregar o ranking"
          text={error ?? 'Tente de novo em instantes.'}
          action={
            <Button type="button" variant="outline" disabled={loading} onClick={onRetry}>
              {loading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />}
              Tentar de novo
            </Button>
          }
        />
      </SectionCard>
    )
  }

  if (ranking.categories.length === 0) {
    return (
      <SectionCard>
        <PanelEmpty icon={BarChart3} title="Sem categorias no circuito" text="Cada categoria do circuito tem um ranking próprio." />
      </SectionCard>
    )
  }

  const category = ranking.categories.find(item => item.id === selectedId) ?? ranking.categories[0]
  const final = circuit.status === 'finished'
  const forecast = finalForecast(circuit.stages)

  return (
    <div className="space-y-6">
      {(error || loading) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {loading ? (
            <span className="inline-flex items-center gap-1 text-arena-navy-800/60">
              <Loader2 className="h-4 w-4 animate-spin" /> Atualizando o ranking
            </span>
          ) : (
            <>
              <span role="alert" className="text-red-600">
                O ranking pode estar desatualizado: {error}
              </span>
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>
                <RefreshCw className="mr-1 h-4 w-4" /> Atualizar
              </Button>
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Categorias do ranking">
        {ranking.categories.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === category.id}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors',
              item.id === category.id
                ? 'border-arena-navy-800 bg-arena-navy-800 text-white'
                : 'border-slate-200 bg-white text-arena-navy-800 hover:border-arena-navy-800/40',
            )}
            onClick={() => setSelectedId(item.id)}
          >
            {item.name}
          </button>
        ))}
      </div>

      <RankingKpis circuit={circuit} ranking={ranking} category={category} />

      {forecast && <FinalForecastCard forecast={forecast} category={category} />}

      <SectionCard
        title={`${final ? 'Ranking final' : 'Ranking parcial'} · ${category.name}`}
        description={
          final
            ? `Classificação final da temporada, ${COMPOSITION_CHOICE_LABEL[category.composition].toLowerCase()}.`
            : `Soma dos pontos das etapas concluídas até agora, ${COMPOSITION_CHOICE_LABEL[category.composition].toLowerCase()}. Muda a cada etapa concluída.`
        }
      >
        {category.rows.length === 0 ? (
          <PanelEmpty
            icon={Trophy}
            title="Ninguém pontuou ainda"
            text="O ranking aparece quando uma etapa com esta categoria é concluída com a chave finalizada."
          />
        ) : (
          <RankingTable ranking={ranking} category={category} />
        )}
        <div className="mt-4 space-y-1 text-xs text-arena-navy-800/55">
          {ranking.scoring.best_results !== null && (
            <p>
              {ranking.scoring.best_results === 1
                ? 'Vale o melhor resultado de cada atleta; riscados são descartes.'
                : `Valem os ${ranking.scoring.best_results} melhores resultados de cada atleta; riscados são descartes.`}
            </p>
          )}
          <p>Desempate: {tiebreakSummary(ranking.scoring.tiebreakers)}.</p>
        </div>
      </SectionCard>
    </div>
  )
}

function RankingKpis({ circuit, ranking, category }: { circuit: Circuit; ranking: CircuitRanking; category: CircuitRankingCategory }) {
  const leaders = category.rows.filter(row => row.position === 1)
  const leaderValue = leaders.length === 0 ? '—' : leaders.length === 1 ? athleteName(leaders[0]) : `Empate entre ${leaders.length}`
  const leaderDetail = leaders.length === 0 ? undefined : leaders.length === 1 ? `${points(leaders[0].total)} pontos` : leaders.map(athleteName).join(', ')
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Etapas pontuadas" value={ranking.stages.length} detail={`de ${countedStagesTotal(circuit)} etapa(s) no circuito`} />
      <KpiCard label="No ranking" value={category.rows.length} detail={category.rows.length === 1 ? 'atleta' : 'atletas'} />
      <KpiCard label="Líder" value={<span className="line-clamp-1 text-lg">{leaderValue}</span>} detail={leaderDetail} />
      <KpiCard label="Pontuação acumulada" value={points(categoryPoints(category))} detail="soma de todos os atletas" />
    </div>
  )
}

function FinalForecastCard({ forecast, category }: { forecast: FinalForecast; category: CircuitRankingCategory }) {
  return (
    <section
      aria-label="Previsão da grande final"
      className="rounded-xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <Flag className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden />
        <div className="min-w-0 space-y-1">
          <p className="font-heading text-lg font-bold text-arena-navy-800">
            {finalForecastHeadline(forecast.eligibility, category.rows)} para a grande final em {category.name}
          </p>
          <p className="text-sm text-arena-navy-800/70">
            Critério de {forecast.stage.name}: {finalEligibilityRule(forecast.eligibility)}. A conta usa o ranking de hoje e muda a cada etapa concluída.
          </p>
          <ul className="list-disc space-y-0.5 pl-4 text-xs text-arena-navy-800/60">
            {finalEligibilityNotes(forecast.eligibility, category.composition).map(note => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function TrendMark({ trend, label }: { trend: RankingTrend; label: string }) {
  if (trend === 'none') return null
  const Icon = trend === 'up' ? ArrowUp : trend === 'down' ? ArrowDown : trend === 'new' ? Sparkles : Minus
  const tone = trend === 'up' ? 'text-emerald-600' : trend === 'down' ? 'text-red-600' : trend === 'new' ? 'text-amber-600' : 'text-arena-navy-800/35'
  return (
    <span title={label} className={cn('inline-flex', tone)}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  )
}

function StageHeader({ stage }: { stage: CircuitRankingStage }) {
  return (
    <th className={cn(arenaDataTable.th, 'text-center')} title={stage.name}>
      <span className="block max-w-[110px] truncate">{stage.name}</span>
      <span className="block text-[10px] font-medium normal-case tracking-normal text-arena-navy-800/45">
        {stage.is_final ? 'Grande final · ' : ''}peso {weightLabel(stage.weight_percent)}
      </span>
    </th>
  )
}

function RankingTable({ ranking, category }: { ranking: CircuitRanking; category: CircuitRankingCategory }) {
  return (
    <div className="relative overflow-x-auto">
      <table className={arenaDataTable.table}>
        <thead>
          <tr className={arenaDataTable.theadRow}>
            <th className={arenaDataTable.th}>Pos.</th>
            <th className={arenaDataTable.th}>Atleta</th>
            {ranking.stages.map(stage => (
              <StageHeader key={stage.championship_id} stage={stage} />
            ))}
            <th className={cn(arenaDataTable.th, 'text-right')}>Total</th>
          </tr>
        </thead>
        <tbody>
          {category.rows.map(row => {
            const trend = rankingTrend(category, row)
            const results = new Map(row.results.map(result => [result.championship_id, result]))
            return (
              <tr key={row.athlete_id} className={arenaDataTable.tbodyRow}>
                <td className={cn(arenaDataTable.td, 'whitespace-nowrap')}>
                  <span className="inline-flex items-center gap-1.5 font-bold text-arena-navy-800">
                    {row.position}º
                    <TrendMark trend={trend} label={rankingTrendLabel(trend, row)} />
                  </span>
                </td>
                <td className={arenaDataTable.td}>
                  <span className="line-clamp-1 min-w-[160px] font-semibold text-arena-navy-800">{athleteName(row)}</span>
                </td>
                {ranking.stages.map(stage => {
                  const cell = rankingCell(results.get(stage.championship_id))
                  if (cell.kind === 'absent') {
                    return (
                      <td key={stage.championship_id} className={cn(arenaDataTable.td, 'text-center text-arena-navy-800/30')} title={cell.title}>
                        —
                      </td>
                    )
                  }
                  const discarded = cell.kind === 'discarded'
                  return (
                    <td
                      key={stage.championship_id}
                      className={cn(arenaDataTable.td, 'text-center tabular-nums', discarded && 'text-arena-navy-800/40 line-through')}
                      title={cell.title}
                    >
                      {points(cell.points)}
                      {discarded && <span className="sr-only"> (descartado)</span>}
                    </td>
                  )
                })}
                <td className={cn(arenaDataTable.td, 'text-right font-bold tabular-nums text-arena-navy-800')}>{points(row.total)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
