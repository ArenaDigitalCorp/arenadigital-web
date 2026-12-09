'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { DashboardTabs } from '@/components/dashboard/DashboardTabs'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { changeCircuitLifecycleAction, getCircuitAction, getCircuitRankingAction } from '../circuit-actions'
import type { CircuitLifecycleAction } from '../circuit-payload'
import type { Circuit, CircuitRanking } from '../circuit-types'
import {
  CIRCUIT_LIFECYCLE_LABEL,
  CIRCUIT_SITUATION_LABEL,
  CIRCUIT_SITUATION_TONE,
  CIRCUIT_TABS,
  circuitConfirmCopy,
  circuitLifecycleActions,
  circuitLifecycleBlock,
  circuitReadOnlyReason,
  circuitSituation,
  circuitTabLabel,
  circuitWritable,
  seasonLabel,
  type CircuitTab,
} from '../circuit-view'
import { reloadedFailureMessage } from '../errors'
import type { SportOption } from '../types'
import { badgeClass } from './ChampionshipStatusBadge'
import { CircuitDialog } from './CircuitDialog'
import { CircuitRankingPanel } from './CircuitRankingPanel'
import { CircuitScoringPanel } from './CircuitScoringPanel'
import { CircuitStagesPanel } from './CircuitStagesPanel'
import { ConfirmDialog } from './ConfirmDialog'

const primaryButton = 'bg-arena-button hover:bg-arena-button-hover text-white font-semibold shadow-sm'

export function CircuitDetail({
  arenaId,
  sports,
  initial,
  initialRanking,
  rankingError,
  initialTab,
}: {
  arenaId: string
  sports: SportOption[]
  initial: Circuit
  initialRanking: CircuitRanking | null
  rankingError: string | null
  initialTab: CircuitTab
}) {
  const base = `/dashboard/campeonatos/${arenaId}`
  const [circuit, setCircuit] = useState(initial)
  const [ranking, setRanking] = useState<CircuitRanking | null>(initialRanking)
  const [rankingFailure, setRankingFailure] = useState<string | null>(rankingError)
  const [rankingLoading, setRankingLoading] = useState(false)
  const [tab, setTab] = useState<CircuitTab>(initialTab)
  const [editing, setEditing] = useState(false)
  const [pending, setPending] = useState<CircuitLifecycleAction | null>(null)
  const [busy, setBusy] = useState(false)
  const situation = circuitSituation(circuit)
  const writable = circuitWritable(circuit)
  const readOnlyReason = circuitReadOnlyReason(circuit)

  function selectTab(next: CircuitTab) {
    setTab(next)
    const url = new URL(window.location.href)
    if (next === 'etapas') url.searchParams.delete('aba')
    else url.searchParams.set('aba', next)
    window.history.replaceState(null, '', url)
  }

  async function reloadRanking() {
    setRankingLoading(true)
    const result = await getCircuitRankingAction(arenaId, circuit.id)
    setRankingLoading(false)
    if (!result.success) {
      setRankingFailure(result.error)
      return
    }
    setRanking(result.data)
    setRankingFailure(null)
  }

  async function reloadCircuit() {
    const result = await getCircuitAction(arenaId, circuit.id)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    setCircuit(result.data)
  }

  function changed(next: Circuit, rankingChanged: boolean) {
    setCircuit(next)
    if (rankingChanged) void reloadRanking()
  }

  async function confirmLifecycle() {
    if (!pending) return
    const copy = circuitConfirmCopy(pending)
    setBusy(true)
    const result = await changeCircuitLifecycleAction(arenaId, { circuitId: circuit.id, expectedRevision: circuit.revision, action: pending })
    setBusy(false)
    if (!result.success) {
      toast.error(reloadedFailureMessage(result))
      if (result.code === 'stale') void reloadCircuit()
      return
    }
    setPending(null)
    setCircuit(result.data)
    toast.success(copy.success)
  }

  const actions = circuitLifecycleActions(circuit)
  const blockedNotes = [...new Set(actions.flatMap(action => circuitLifecycleBlock(action, circuit) ?? []))]

  return (
    <div className="space-y-6">
      <Link href={`${base}/circuitos`} className="mb-2 inline-flex items-center gap-2 text-xs text-slate-500 hover:text-arena-navy-800">
        <ArrowLeft className="h-4 w-4" />
        Circuitos
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4 px-4 py-2">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading font-bold leading-tight text-arena-navy-800" style={{ fontSize: '30px' }}>
              {circuit.name}
            </h1>
            <span className={cn(badgeClass, CIRCUIT_SITUATION_TONE[situation])}>{CIRCUIT_SITUATION_LABEL[situation]}</span>
          </div>
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-[14px] text-slate-500">
            <span className="font-mono text-[13px]">{circuit.code}</span>
            <span>{circuit.sport_name ?? 'Modalidade não informada'}</span>
            <span>Temporada: {seasonLabel(circuit)}</span>
          </p>
          {readOnlyReason && <p className="text-sm text-arena-navy-800/60">{readOnlyReason}</p>}
          {blockedNotes.map(note => (
            <p key={note} className="text-sm text-arena-navy-800/60">
              {note}
            </p>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {writable && (
            <Button type="button" className={cn(primaryButton, 'h-10')} onClick={() => setEditing(true)}>
              <Pencil className="mr-1 h-4 w-4" /> Editar
            </Button>
          )}
          {actions.map(action => {
            const blocked = circuitLifecycleBlock(action, circuit)
            return (
              <Button
                key={action}
                type="button"
                variant="outline"
                className="h-10"
                disabled={busy || blocked !== null}
                onClick={() => setPending(action)}
              >
                {CIRCUIT_LIFECYCLE_LABEL[action]}
              </Button>
            )
          })}
        </div>
      </div>

      <div className="overflow-x-auto">
        <DashboardTabs
          className="min-w-max"
          value={tab}
          onChange={selectTab}
          tabs={CIRCUIT_TABS.map(value => ({ value, label: circuitTabLabel(value, circuit) }))}
        />
      </div>

      {tab === 'etapas' && (
        <CircuitStagesPanel arenaId={arenaId} circuit={circuit} onChanged={next => changed(next, true)} onReload={() => void reloadCircuit()} onEdit={() => setEditing(true)} />
      )}
      <div hidden={tab !== 'pontuacao'}>
        <CircuitScoringPanel arenaId={arenaId} circuit={circuit} onChanged={next => changed(next, true)} onReload={() => void reloadCircuit()} />
      </div>
      {tab === 'ranking' && (
        <CircuitRankingPanel
          circuit={circuit}
          ranking={ranking}
          error={rankingFailure}
          loading={rankingLoading}
          onRetry={() => void reloadRanking()}
        />
      )}

      {editing && (
        <CircuitDialog
          arenaId={arenaId}
          sports={sports}
          initial={circuit}
          onSaved={next => changed(next, false)}
          onClose={() => {
            setEditing(false)
            void reloadRanking()
          }}
        />
      )}
      <ConfirmDialog
        copy={pending ? circuitConfirmCopy(pending) : null}
        busy={busy}
        onConfirm={() => void confirmLifecycle()}
        onClose={() => setPending(null)}
      />
    </div>
  )
}
