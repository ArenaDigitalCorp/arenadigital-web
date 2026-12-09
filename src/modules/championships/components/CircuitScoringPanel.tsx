'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Loader2, Lock, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { saveCircuitScoringAction } from '../circuit-actions'
import { CIRCUIT_TIEBREAKERS, scoringDraftFrom, validateScoringDraft, type ScoringDraft } from '../circuit-payload'
import type { Circuit, CircuitTiebreaker } from '../circuit-types'
import { TIEBREAKER_LABEL, bestResultsOptions, circuitReadOnlyReason, countedStagesTotal, scoringLocked } from '../circuit-view'
import { reloadedFailureMessage } from '../errors'
import { Field, selectClass } from './form'
import { SectionCard } from './panel-ui'

const primaryButton = 'bg-arena-button hover:bg-arena-button-hover text-white font-semibold shadow-sm'
const MAX_PLACEMENTS = 64
const LOCKED_REASON = 'A pontuação trava depois da primeira etapa concluída, para o ranking não mudar retroativamente.'

function sameScoring(left: ScoringDraft, right: ScoringDraft): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

export function CircuitScoringPanel({
  arenaId,
  circuit,
  onChanged,
  onReload,
}: {
  arenaId: string
  circuit: Circuit
  onChanged: (circuit: Circuit) => void
  onReload: () => void
}) {
  const [draft, setDraft] = useState<ScoringDraft>(() => scoringDraftFrom(circuit.scoring))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const readOnlyReason = circuitReadOnlyReason(circuit) ?? (scoringLocked(circuit) ? LOCKED_REASON : null)
  const disabled = saving || readOnlyReason !== null
  const dirty = !sameScoring(draft, scoringDraftFrom(circuit.scoring))
  const unusedTiebreakers = CIRCUIT_TIEBREAKERS.filter(item => !draft.tiebreakers.includes(item))

  function update(changes: Partial<ScoringDraft>) {
    setDraft(current => ({ ...current, ...changes }))
    setError(null)
  }

  function setPoints(index: number, value: string) {
    update({ table: draft.table.map((item, position) => (position === index ? value : item)) })
  }

  function addPlacement() {
    const last = draft.table[draft.table.length - 1] ?? '0'
    update({ table: [...draft.table, last] })
  }

  function moveTiebreaker(index: number, offset: number) {
    const next = [...draft.tiebreakers]
    const [item] = next.splice(index, 1)
    next.splice(index + offset, 0, item)
    update({ tiebreakers: next })
  }

  async function save() {
    const checked = validateScoringDraft(draft)
    if (!checked.ok) {
      setError(checked.error)
      return
    }
    setSaving(true)
    const result = await saveCircuitScoringAction(arenaId, { circuitId: circuit.id, expectedRevision: circuit.revision, scoring: checked.payload })
    setSaving(false)
    if (!result.success) {
      setError(reloadedFailureMessage(result))
      if (result.code === 'stale') onReload()
      return
    }
    setDraft(scoringDraftFrom(result.data.scoring))
    onChanged(result.data)
    toast.success('Pontuação salva.')
  }

  return (
    <div className="space-y-6">
      {readOnlyReason && (
        <p className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-arena-navy-800/70">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          {readOnlyReason}
        </p>
      )}

      <SectionCard title="Pontos por colocação" description="Quanto cada colocação vale em cada categoria da etapa, antes do peso da etapa.">
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {draft.table.map((value, index) => (
            <li key={index} className="flex items-center gap-2">
              <label htmlFor={`circuit-points-${index}`} className="w-16 shrink-0 text-sm font-semibold text-arena-navy-800">
                {index + 1}º lugar
              </label>
              <Input
                id={`circuit-points-${index}`}
                inputMode="numeric"
                className="h-10"
                value={value}
                disabled={disabled}
                onChange={event => setPoints(index, event.target.value)}
              />
            </li>
          ))}
        </ol>
        {!readOnlyReason && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={disabled || draft.table.length >= MAX_PLACEMENTS} onClick={addPlacement}>
              <Plus className="mr-1 h-4 w-4" /> Adicionar colocação
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || draft.table.length <= 1}
              onClick={() => update({ table: draft.table.slice(0, -1) })}
            >
              <Trash2 className="mr-1 h-4 w-4" /> Remover {draft.table.length}º lugar
            </Button>
          </div>
        )}
        <p className="mt-3 text-xs text-arena-navy-800/50">
          De 1 a {MAX_PLACEMENTS} colocações. Uma colocação pior não vale mais que a anterior. Quem fica abaixo da tabela recebe só a participação.
        </p>
      </SectionCard>

      <SectionCard title="Participação e resultados válidos">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Switch
                id="circuit-participation-enabled"
                checked={draft.participationEnabled}
                disabled={disabled}
                onCheckedChange={checked => update({ participationEnabled: checked })}
              />
              <label htmlFor="circuit-participation-enabled" className="text-sm font-semibold text-arena-navy-800">
                Pontos por participação
              </label>
            </div>
            {draft.participationEnabled && (
              <Field label="Pontos" htmlFor="circuit-participation" hint="Para quem disputou a etapa e ficou fora da tabela.">
                <Input
                  id="circuit-participation"
                  inputMode="numeric"
                  className="h-10 w-32"
                  value={draft.participation}
                  disabled={disabled}
                  onChange={event => update({ participation: event.target.value })}
                />
              </Field>
            )}
          </div>
          <Field label="Resultados que contam" htmlFor="circuit-best-results" hint="Com um limite, valem os melhores resultados de cada atleta e o resto é descarte.">
            <NativeSelect
              id="circuit-best-results"
              className={selectClass}
              value={draft.bestResults}
              disabled={disabled}
              onChange={event => update({ bestResults: event.target.value })}
            >
              <option value="">Todos os resultados</option>
              {bestResultsOptions(draft.bestResults, countedStagesTotal(circuit)).map(count => (
                <option key={count} value={String(count)}>
                  {count === 1 ? 'O melhor resultado' : `Os ${count} melhores resultados`}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
      </SectionCard>

      <SectionCard title="Desempate" description="Com o mesmo total de pontos, os critérios valem na ordem abaixo. Persistindo o empate, as posições ficam iguais.">
        <ol className="space-y-2">
          <li className="flex items-center gap-3 rounded-md bg-slate-50 px-3 py-2 text-sm text-arena-navy-800/70">
            <span className="w-5 text-center font-semibold">—</span>
            Total de pontos
          </li>
          {draft.tiebreakers.map((item, index) => (
            <li key={item} className="flex items-center gap-3 rounded-md border border-slate-200 px-3 py-2 text-sm">
              <span className="w-5 text-center font-semibold text-arena-navy-800/60">{index + 1}</span>
              <span className="flex-1 font-semibold text-arena-navy-800">{TIEBREAKER_LABEL[item]}</span>
              {!readOnlyReason && (
                <span className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    aria-label={`Subir ${TIEBREAKER_LABEL[item]}`}
                    disabled={disabled || index === 0}
                    onClick={() => moveTiebreaker(index, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    aria-label={`Descer ${TIEBREAKER_LABEL[item]}`}
                    disabled={disabled || index === draft.tiebreakers.length - 1}
                    onClick={() => moveTiebreaker(index, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    aria-label={`Remover ${TIEBREAKER_LABEL[item]}`}
                    disabled={disabled}
                    onClick={() => update({ tiebreakers: draft.tiebreakers.filter(value => value !== item) })}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ol>
        {!readOnlyReason && unusedTiebreakers.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {unusedTiebreakers.map((item: CircuitTiebreaker) => (
              <Button
                key={item}
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => update({ tiebreakers: [...draft.tiebreakers, item] })}
              >
                <Plus className="mr-1 h-4 w-4" /> {TIEBREAKER_LABEL[item]}
              </Button>
            ))}
          </div>
        )}
      </SectionCard>

      {!readOnlyReason && (
        <div className="flex flex-col items-end gap-2">
          {error && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            {dirty && (
              <Button type="button" variant="outline" className="h-11 px-5" disabled={saving} onClick={() => update(scoringDraftFrom(circuit.scoring))}>
                Desfazer alterações
              </Button>
            )}
            <Button type="button" className={`${primaryButton} h-11 px-5`} disabled={saving || !dirty} onClick={() => void save()}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar pontuação
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
