'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Archive, CalendarRange, Info, Layers, Lock, Pencil, Plus, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { arenaDataTable } from '@/lib/arena-data-table'
import { cn } from '@/lib/utils'
import { saveCircuitStageWeightAction } from '../circuit-actions'
import type { Circuit, CircuitStage } from '../circuit-types'
import {
  canCreateStage,
  circuitWritable,
  countedStagesTotal,
  finishedStagesCount,
  newStageBlockedReason,
  stageFinalEditable,
  stageFinalLockedReason,
  stageScoringNote,
  stageWeightEditable,
  weightLabel,
  weightOptions,
} from '../circuit-view'
import { formatChampionshipDateTime } from '../datetime'
import { reloadedFailureMessage } from '../errors'
import { finalEligibilityLabel, finalEligibilityOf } from '../final-eligibility'
import { STATUS_LABEL, STATUS_TONE } from '../labels'
import { badgeClass } from './ChampionshipStatusBadge'
import { PanelEmpty, SectionCard } from './panel-ui'
import { StageFinalDialog } from './StageFinalDialog'

const primaryButton = 'bg-arena-button hover:bg-arena-button-hover text-white font-semibold shadow-sm'

export function CircuitStagesPanel({
  arenaId,
  circuit,
  onChanged,
  onReload,
  onEdit,
}: {
  arenaId: string
  circuit: Circuit
  onChanged: (circuit: Circuit) => void
  onReload: () => void
  onEdit: () => void
}) {
  const base = `/dashboard/campeonatos/${arenaId}`
  const [savingStage, setSavingStage] = useState<string | null>(null)
  const [finalStageId, setFinalStageId] = useState<string | null>(null)
  const finalStage = circuit.stages.find(stage => stage.championship_id === finalStageId && stageFinalEditable(circuit, stage)) ?? null
  const writable = circuitWritable(circuit)

  async function saveWeight(stage: CircuitStage, weightPercent: number) {
    setSavingStage(stage.championship_id)
    const result = await saveCircuitStageWeightAction(arenaId, {
      circuitId: circuit.id,
      championshipId: stage.championship_id,
      expectedRevision: circuit.revision,
      weightPercent,
    })
    setSavingStage(null)
    if (!result.success) {
      toast.error(reloadedFailureMessage(result))
      if (result.code === 'stale') onReload()
      return
    }
    onChanged(result.data)
    toast.success(`Peso de ${stage.name} salvo: ${weightLabel(weightPercent)}.`)
  }

  if (circuit.categories.length === 0) {
    return (
      <SectionCard>
        <PanelEmpty
          icon={Layers}
          title="Cadastre as categorias do circuito"
          text="Sem categoria não dá para criar etapa. As categorias valem para todas as etapas, e cada uma tem um ranking próprio."
          action={
            writable ? (
              <Button type="button" className={primaryButton} onClick={onEdit}>
                Cadastrar categorias
              </Button>
            ) : undefined
          }
        />
      </SectionCard>
    )
  }

  const newStage = canCreateStage(circuit) ? (
    <Button asChild size="sm" className={primaryButton}>
      <Link href={`${base}/novo?circuito=${circuit.id}`}>
        <Plus className="mr-1 h-4 w-4" /> Nova etapa
      </Link>
    </Button>
  ) : undefined
  const blockedReason = newStageBlockedReason(circuit)

  if (circuit.stages.length === 0) {
    return (
      <SectionCard>
        <PanelEmpty
          icon={CalendarRange}
          title="Nenhuma etapa ainda"
          text="Cada etapa é um campeonato com inscrições, chaves e resultados próprios. Os pontos de cada etapa concluída entram no ranking."
          action={newStage}
        />
      </SectionCard>
    )
  }

  return (
    <SectionCard
      title="Etapas"
      description={`${finishedStagesCount(circuit)} de ${countedStagesTotal(circuit)} etapa(s) concluída(s). O peso multiplica os pontos da etapa.`}
      actions={newStage}
    >
      {blockedReason && (
        <p className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {blockedReason}
        </p>
      )}
      <div className="relative overflow-x-auto">
        <table className={arenaDataTable.table}>
          <thead>
            <tr className={arenaDataTable.theadRow}>
              <th className={arenaDataTable.th}>Etapa</th>
              <th className={arenaDataTable.th}>Data</th>
              <th className={arenaDataTable.th}>Situação</th>
              <th className={arenaDataTable.th}>Peso</th>
              <th className={arenaDataTable.th}>Grande final</th>
              <th className={arenaDataTable.th}>Categorias</th>
            </tr>
          </thead>
          <tbody>
            {circuit.stages.map(stage => {
              const editable = stageWeightEditable(circuit, stage)
              const href = stage.status === 'draft' ? `${base}/novo?campeonato=${stage.championship_id}` : `${base}/${stage.championship_id}`
              return (
                <tr key={stage.championship_id} className={cn(arenaDataTable.tbodyRow, stage.status === 'cancelled' && 'text-arena-navy-800/55')}>
                  <td className={arenaDataTable.td}>
                    <div className="min-w-[200px] leading-tight">
                      <Link href={href} className="font-bold text-arena-navy-800 hover:text-arena-button hover:underline">
                        {stage.name || 'Sem nome'}
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] text-arena-navy-800/50">{stage.code}</p>
                    </div>
                  </td>
                  <td className={cn(arenaDataTable.td, 'whitespace-nowrap')}>{formatChampionshipDateTime(stage.starts_at)}</td>
                  <td className={arenaDataTable.td}>
                    <span className="inline-flex flex-wrap items-center gap-1">
                      <span className={cn(badgeClass, STATUS_TONE[stage.status])}>{STATUS_LABEL[stage.status]}</span>
                      {stage.blocked_at && (
                        <span className={cn(badgeClass, 'gap-1 bg-red-600 text-white')}>
                          <Lock className="h-3 w-3" /> Bloqueada
                        </span>
                      )}
                      {stage.archived_at && (
                        <span className={cn(badgeClass, 'gap-1 bg-slate-200 text-slate-600')}>
                          <Archive className="h-3 w-3" /> Arquivada
                        </span>
                      )}
                    </span>
                  </td>
                  <td className={arenaDataTable.td}>
                    {editable ? (
                      <NativeSelect
                        aria-label={`Peso de ${stage.name}`}
                        className="h-9 w-24 rounded-md border border-arena-navy-800/15 bg-white px-2 text-sm disabled:opacity-60"
                        value={stage.weight_percent}
                        disabled={savingStage !== null}
                        onChange={event => void saveWeight(stage, Number(event.target.value))}
                      >
                        {weightOptions(stage.weight_percent).map(percent => (
                          <option key={percent} value={percent}>
                            {weightLabel(percent)}
                          </option>
                        ))}
                      </NativeSelect>
                    ) : (
                      <span className="whitespace-nowrap font-semibold">{weightLabel(stage.weight_percent)}</span>
                    )}
                  </td>
                  <td className={arenaDataTable.td}>
                    <StageFinalCell
                      stage={stage}
                      editable={stageFinalEditable(circuit, stage)}
                      lockedReason={stageFinalLockedReason(circuit, stage)}
                      disabled={savingStage !== null}
                      onEdit={() => setFinalStageId(stage.championship_id)}
                    />
                  </td>
                  <td className={arenaDataTable.td}>
                    <div className="flex min-w-[180px] flex-wrap gap-1">
                      {stage.categories.length === 0 && <span className="text-xs text-arena-navy-800/45">Sem categoria</span>}
                      {stage.categories.map(category => {
                        const note = stageScoringNote(stage, category)
                        return (
                          <span
                            key={category.id}
                            title={note ?? undefined}
                            className={cn(
                              badgeClass,
                              'font-semibold',
                              note ? 'bg-slate-100 text-arena-navy-800/45 line-through' : 'bg-arena-navy-800/5 text-arena-navy-800',
                            )}
                          >
                            {category.name}
                            {note && <span className="sr-only"> ({note})</span>}
                          </span>
                        )
                      })}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-arena-navy-800/50">
        Peso 1 é o normal; 1,5 vale 50% a mais. O peso muda até a etapa ser concluída ou cancelada. A grande final e o critério de inscrição mudam só com a etapa em
        rascunho. Categoria riscada não pontuou na etapa.
      </p>
      <StageFinalDialog
        arenaId={arenaId}
        circuit={circuit}
        stage={finalStage}
        onClose={() => setFinalStageId(null)}
        onChanged={onChanged}
        onReload={onReload}
      />
    </SectionCard>
  )
}

function StageFinalCell({
  stage,
  editable,
  lockedReason,
  disabled,
  onEdit,
}: {
  stage: CircuitStage
  editable: boolean
  lockedReason: string | null
  disabled: boolean
  onEdit: () => void
}) {
  const label = stage.is_final ? finalEligibilityLabel(finalEligibilityOf(stage)) : null
  return (
    <div className="flex min-w-[150px] flex-col items-start gap-1">
      {label ? (
        <span className={cn(badgeClass, 'gap-1 bg-amber-100 text-amber-800')}>
          <Trophy className="h-3 w-3" aria-hidden /> Grande final · {label}
        </span>
      ) : (
        <span className="text-xs text-arena-navy-800/45">Não</span>
      )}
      {editable ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs font-semibold text-arena-button"
          disabled={disabled}
          aria-label={`Alterar grande final de ${stage.name || stage.code}`}
          onClick={onEdit}
        >
          <Pencil className="mr-1 h-3 w-3" aria-hidden /> Alterar
        </Button>
      ) : (
        label &&
        lockedReason && (
          <span className="inline-flex items-center gap-1 text-[11px] text-arena-navy-800/45" title={lockedReason}>
            <Lock className="h-3 w-3" aria-hidden />
            Travada
            <span className="sr-only">: {lockedReason}</span>
          </span>
        )
      )}
    </div>
  )
}
