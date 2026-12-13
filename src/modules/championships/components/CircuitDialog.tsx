'use client'

import { useRef, useState } from 'react'
import { AlertTriangle, Check, CircleDot, Loader2, Lock, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { StandardModal } from '@/components/ui/standard-modal'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { deleteCircuitCategoryAction, getCircuitAction, saveCircuitAction, saveCircuitCategoryAction } from '../circuit-actions'
import {
  circuitCategoryConflict,
  circuitCategoryRowDirty,
  circuitCategoryRowFrom,
  circuitDraftFrom,
  circuitPayload,
  emptyCircuitDraft,
  mergeCircuitCategoryRows,
  newCircuitCategoryRow,
  pendingCircuitCategoryRows,
  settleCircuitCategoryConflict,
  validateCircuitCategoryRow,
  validateCircuitDraft,
  type CircuitCategoryConflict,
  type CircuitCategoryRow,
  type CircuitDraft,
} from '../circuit-payload'
import type { Circuit, CircuitComposition } from '../circuit-types'
import { COMPOSITION_CHOICE_LABEL, circuitSportLocked } from '../circuit-view'
import { reloadedFailureMessage } from '../errors'
import type { SportOption } from '../types'
import { Field, inputClass, selectClass, textareaClass } from './form'

type RowState = { kind: 'saving' } | { kind: 'deleting' } | { kind: 'saved' } | { kind: 'error'; message: string; settled?: boolean }

const STALE_ROW_REASON = 'A categoria foi alterada por outra pessoa. A linha agora mostra a versão atual; refaça a alteração se ainda precisar.'
const IN_USE_REASON = 'Uma etapa já usa esta categoria: a composição não muda e a categoria não pode ser excluída.'

function sameDraft(left: CircuitDraft, right: CircuitDraft): boolean {
  return JSON.stringify(circuitPayload(left)) === JSON.stringify(circuitPayload(right))
}

export function CircuitDialog({
  arenaId,
  sports,
  initial,
  onSaved,
  onClose,
}: {
  arenaId: string
  sports: SportOption[]
  initial: Circuit | null
  onSaved: (circuit: Circuit) => void
  onClose: (circuit: Circuit | null) => void
}) {
  const [circuit, setCircuit] = useState<Circuit | null>(initial)
  const [draft, setDraft] = useState<CircuitDraft>(() => (initial ? circuitDraftFrom(initial) : emptyCircuitDraft()))
  const [savingCircuit, setSavingCircuit] = useState(false)
  const [circuitError, setCircuitError] = useState<string | null>(null)
  const [rows, setRows] = useState<CircuitCategoryRow[]>(() => (initial?.categories ?? []).map(circuitCategoryRowFrom))
  const [rowStates, setRowStates] = useState<Record<string, RowState>>({})
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const nextKey = useRef(0)

  const creating = circuit === null
  const circuitDirty = creating || !sameDraft(draft, circuitDraftFrom(circuit))
  const pendingRows = pendingCircuitCategoryRows(rows)
  const failedRows = rows.filter(row => {
    const state = rowStates[row.key]
    return state?.kind === 'error' && !state.settled
  })
  const busyRows = rows.some(row => {
    const state = rowStates[row.key]?.kind
    return state === 'saving' || state === 'deleting'
  })
  const unsaved = (circuit && circuitDirty ? 1 : 0) + new Set([...pendingRows, ...failedRows].map(row => row.key)).size
  const sportLocked = circuitSportLocked(circuit)

  function adopt(next: Circuit) {
    setCircuit(next)
    onSaved(next)
  }

  function setRowState(key: string, state: RowState | null) {
    setRowStates(current => {
      const next = { ...current }
      if (state) next[key] = state
      else delete next[key]
      return next
    })
  }

  function update(changes: Partial<CircuitDraft>) {
    setDraft(current => ({ ...current, ...changes }))
    setCircuitError(null)
    setClosing(false)
  }

  async function refresh(id: string, conflict?: { key: string; kind: CircuitCategoryConflict }): Promise<boolean> {
    const result = await getCircuitAction(arenaId, id)
    if (!result.success) return false
    adopt(result.data)
    setRows(current =>
      conflict
        ? settleCircuitCategoryConflict(current, result.data, conflict.key, conflict.kind)
        : mergeCircuitCategoryRows(current, result.data, null),
    )
    return true
  }

  function rowFailed(row: CircuitCategoryRow, circuitId: string, failure: { error: string; code?: string }) {
    const conflict = circuitCategoryConflict(failure.code)
    setRowState(row.key, { kind: 'error', message: failure.error })
    if (!conflict) return
    void refresh(circuitId, { key: row.key, kind: conflict }).then(settled => {
      if (settled) setRowState(row.key, { kind: 'error', message: conflict === 'stale' ? STALE_ROW_REASON : failure.error, settled: true })
    })
  }

  async function saveCircuit() {
    const checked = validateCircuitDraft(draft)
    if (!checked.ok) {
      setCircuitError(checked.error)
      return
    }
    setSavingCircuit(true)
    const result = await saveCircuitAction(arenaId, {
      circuitId: circuit?.id ?? null,
      expectedRevision: circuit?.revision ?? null,
      payload: checked.payload,
    })
    setSavingCircuit(false)
    if (!result.success) {
      setCircuitError(reloadedFailureMessage(result))
      if (result.code === 'stale' && circuit) void refresh(circuit.id)
      return
    }
    adopt(result.data)
    setDraft(circuitDraftFrom(result.data))
    setCircuitError(null)
    toast.success(creating ? 'Circuito criado. Agora cadastre as categorias.' : 'Dados do circuito salvos.')
  }

  function addRow() {
    nextKey.current += 1
    setRows(current => [...current, newCircuitCategoryRow(`new-${nextKey.current}`)])
    setClosing(false)
  }

  function editRow(key: string, changes: Partial<Pick<CircuitCategoryRow, 'name' | 'composition'>>) {
    setRows(current => current.map(row => (row.key === key ? { ...row, ...changes } : row)))
    setRowState(key, null)
    setClosing(false)
  }

  async function saveRow(row: CircuitCategoryRow, position: number) {
    if (!circuit) return
    const checked = validateCircuitCategoryRow(row, position)
    if (!checked.ok) {
      setRowState(row.key, { kind: 'error', message: checked.error })
      return
    }
    setRowState(row.key, { kind: 'saving' })
    const result = await saveCircuitCategoryAction(arenaId, {
      circuitId: circuit.id,
      categoryId: row.id,
      expectedRevision: row.revision,
      payload: checked.payload,
    })
    if (!result.success) {
      rowFailed(row, circuit.id, result)
      return
    }
    adopt(result.data)
    setRows(current => mergeCircuitCategoryRows(current, result.data, row.key))
    setRowState(row.key, { kind: 'saved' })
  }

  async function deleteRow(row: CircuitCategoryRow) {
    setConfirmDelete(null)
    if (!row.id || row.revision === null) {
      setRows(current => current.filter(item => item.key !== row.key))
      setRowState(row.key, null)
      return
    }
    if (!circuit) return
    setRowState(row.key, { kind: 'deleting' })
    const result = await deleteCircuitCategoryAction(arenaId, { circuitId: circuit.id, categoryId: row.id, expectedRevision: row.revision })
    if (!result.success) {
      rowFailed(row, circuit.id, result)
      return
    }
    adopt(result.data)
    setRows(current => mergeCircuitCategoryRows(current.filter(item => item.key !== row.key), result.data, null))
    setRowState(row.key, null)
    toast.success('Categoria excluída.')
  }

  function requestClose() {
    if (savingCircuit || busyRows) return
    if (unsaved > 0 && !closing) {
      setClosing(true)
      return
    }
    onClose(circuit)
  }

  return (
    <StandardModal
      open
      onOpenChange={open => !open && requestClose()}
      size="wide"
      title={creating ? 'Criar circuito' : 'Editar circuito'}
      description="Os dados do circuito e cada categoria são salvos separadamente."
      footer={
        <div className="flex w-full flex-col gap-3">
          {closing && unsaved > 0 && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {unsaved === 1 ? 'Há 1 alteração não salva.' : `Há ${unsaved} alterações não salvas.`} Salve cada uma ou feche
                descartando o que não foi salvo.
              </span>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            {closing && unsaved > 0 ? (
              <>
                <Button type="button" variant="outline" className="h-11 px-5" onClick={() => setClosing(false)}>
                  Continuar editando
                </Button>
                <Button type="button" className="h-11 bg-red-600 px-5 font-semibold text-white hover:bg-red-700" onClick={() => onClose(circuit)}>
                  Fechar sem salvar
                </Button>
              </>
            ) : (
              <Button type="button" variant="outline" className="h-11 px-5" disabled={savingCircuit || busyRows} onClick={requestClose}>
                {creating ? 'Cancelar' : 'Concluir'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-8">
        <section className="space-y-4" aria-labelledby="circuit-data-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="circuit-data-title" className="font-heading text-base font-bold text-arena-navy-800">
              Dados do circuito
            </h3>
            {!creating && <SavedIndicator dirty={circuitDirty} saving={savingCircuit} />}
          </div>
          <Field label="Nome" htmlFor="circuit-name">
            <Input
              id="circuit-name"
              className={inputClass}
              value={draft.name}
              maxLength={120}
              disabled={savingCircuit}
              onChange={event => update({ name: event.target.value })}
              placeholder="Ex.: Circuito de Beach Tennis 2027"
            />
          </Field>
          <Field label="Descrição" htmlFor="circuit-description" hint="Opcional.">
            <Textarea
              id="circuit-description"
              className={textareaClass}
              value={draft.description}
              maxLength={5000}
              disabled={savingCircuit}
              onChange={event => update({ description: event.target.value })}
              placeholder="Ex.: Quatro etapas ao longo do ano. Os pontos de cada etapa somam no ranking, e os melhores colocados disputam a final."
            />
          </Field>
          <div className="grid gap-4 md:grid-cols-3">
            <Field
              label="Modalidade"
              htmlFor="circuit-sport"
              hint={sportLocked ? 'A modalidade não muda depois da primeira etapa.' : 'Vale para todas as etapas.'}
            >
              <NativeSelect
                id="circuit-sport"
                className={selectClass}
                value={draft.sportId}
                disabled={savingCircuit || sportLocked}
                onChange={event => update({ sportId: event.target.value })}
              >
                <option value="">Escolha a modalidade</option>
                {sports.map(sport => (
                  <option key={sport.id} value={sport.id}>
                    {sport.name}
                  </option>
                ))}
                {circuit && !sports.some(sport => sport.id === circuit.sport_id) && (
                  <option value={circuit.sport_id}>{circuit.sport_name ?? 'Modalidade atual'}</option>
                )}
              </NativeSelect>
            </Field>
            <Field label="Início da temporada" htmlFor="circuit-season-start">
              <Input
                id="circuit-season-start"
                type="date"
                className={inputClass}
                value={draft.seasonStartsOn}
                disabled={savingCircuit}
                onChange={event => update({ seasonStartsOn: event.target.value })}
              />
            </Field>
            <Field label="Fim da temporada" htmlFor="circuit-season-end">
              <Input
                id="circuit-season-end"
                type="date"
                className={inputClass}
                value={draft.seasonEndsOn}
                disabled={savingCircuit}
                onChange={event => update({ seasonEndsOn: event.target.value })}
              />
            </Field>
          </div>
          {circuitError && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {circuitError}
            </p>
          )}
          <div className="flex justify-end">
            <Button
              type="button"
              className="h-11 bg-arena-button px-5 font-semibold text-white hover:bg-arena-button-hover"
              disabled={savingCircuit || !circuitDirty}
              onClick={() => void saveCircuit()}
            >
              {savingCircuit && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {creating ? 'Criar circuito' : 'Salvar dados do circuito'}
            </Button>
          </div>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-6" aria-labelledby="circuit-categories-title">
          <div className="space-y-0.5">
            <h3 id="circuit-categories-title" className="font-heading text-base font-bold text-arena-navy-800">
              Categorias do ranking
            </h3>
            <p className="text-sm text-arena-navy-800/55">
              Cada categoria tem um ranking próprio e vale para todas as etapas. Cada linha é salva separadamente.
            </p>
          </div>
          {creating ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-arena-navy-800/55">
              Crie o circuito para cadastrar as categorias.
            </p>
          ) : (
            <>
              {rows.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-arena-navy-800/55">
                  Nenhuma categoria ainda. Sem categoria não dá para criar etapa.
                </p>
              )}
              <ul className="space-y-3">
                {rows.map((row, index) => (
                  <CategoryRowEditor
                    key={row.key}
                    row={row}
                    index={index}
                    state={rowStates[row.key] ?? null}
                    confirmingDelete={confirmDelete === row.key}
                    onEdit={changes => editRow(row.key, changes)}
                    onSave={() => void saveRow(row, index)}
                    onAskDelete={() => (row.id ? setConfirmDelete(row.key) : void deleteRow(row))}
                    onCancelDelete={() => setConfirmDelete(null)}
                    onDelete={() => void deleteRow(row)}
                  />
                ))}
              </ul>
              <Button type="button" variant="outline" className="h-10" onClick={addRow}>
                <Plus className="mr-1 h-4 w-4" /> Adicionar categoria
              </Button>
            </>
          )}
        </section>
      </div>
    </StandardModal>
  )
}

function SavedIndicator({ dirty, saving }: { dirty: boolean; saving: boolean }) {
  if (saving) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-arena-navy-800/60">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Salvando
      </span>
    )
  }
  if (dirty) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
        <CircleDot className="h-3.5 w-3.5" /> Não salvo
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
      <Check className="h-3.5 w-3.5" /> Salvo
    </span>
  )
}

function CategoryRowEditor({
  row,
  index,
  state,
  confirmingDelete,
  onEdit,
  onSave,
  onAskDelete,
  onCancelDelete,
  onDelete,
}: {
  row: CircuitCategoryRow
  index: number
  state: RowState | null
  confirmingDelete: boolean
  onEdit: (changes: Partial<Pick<CircuitCategoryRow, 'name' | 'composition'>>) => void
  onSave: () => void
  onAskDelete: () => void
  onCancelDelete: () => void
  onDelete: () => void
}) {
  const busy = state?.kind === 'saving' || state?.kind === 'deleting'
  const dirty = circuitCategoryRowDirty(row)
  const nameId = `circuit-category-name-${row.key}`
  const compositionId = `circuit-category-composition-${row.key}`
  return (
    <li className={cn('rounded-lg border px-4 py-3', state?.kind === 'error' ? 'border-red-200 bg-red-50/40' : 'border-slate-200')}>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={`Categoria ${index + 1}`} htmlFor={nameId} className="min-w-[180px] flex-1">
          <Input
            id={nameId}
            className={inputClass}
            value={row.name}
            maxLength={80}
            placeholder="Ex.: Masculino B"
            disabled={busy}
            onChange={event => onEdit({ name: event.target.value })}
          />
        </Field>
        <Field label="Composição" htmlFor={compositionId} className="w-full sm:w-40">
          <NativeSelect
            id={compositionId}
            className={selectClass}
            value={row.composition}
            disabled={busy || row.inUse}
            title={row.inUse ? IN_USE_REASON : undefined}
            onChange={event => onEdit({ composition: event.target.value as CircuitComposition })}
          >
            {(Object.keys(COMPOSITION_CHOICE_LABEL) as CircuitComposition[]).map(value => (
              <option key={value} value={value}>
                {COMPOSITION_CHOICE_LABEL[value]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <div className="flex items-center gap-2 pb-0.5">
          <RowStatus row={row} state={state} dirty={dirty} />
          <Button
            type="button"
            size="sm"
            className="h-10 bg-arena-button px-4 font-semibold text-white hover:bg-arena-button-hover"
            disabled={busy || !dirty}
            onClick={onSave}
          >
            {state?.kind === 'saving' && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            {row.id ? 'Salvar' : 'Criar'}
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-10 w-10"
            disabled={busy || row.inUse}
            title={row.inUse ? IN_USE_REASON : 'Excluir categoria'}
            aria-label={`Excluir ${row.name || `categoria ${index + 1}`}`}
            onClick={onAskDelete}
          >
            {state?.kind === 'deleting' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          </Button>
        </div>
      </div>
      {row.inUse && (
        <p className="mt-2 flex items-center gap-1 text-xs text-arena-navy-800/60">
          <Lock className="h-3.5 w-3.5" /> {IN_USE_REASON}
        </p>
      )}
      {confirmingDelete && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          <span className="flex-1">Excluir a categoria {row.savedName}?</span>
          <Button type="button" size="sm" variant="outline" className="h-8" onClick={onCancelDelete}>
            Voltar
          </Button>
          <Button type="button" size="sm" className="h-8 bg-red-600 text-white hover:bg-red-700" onClick={onDelete}>
            Excluir
          </Button>
        </div>
      )}
      {state?.kind === 'error' && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-600">
          {state.message}
        </p>
      )}
    </li>
  )
}

function RowStatus({ row, state, dirty }: { row: CircuitCategoryRow; state: RowState | null; dirty: boolean }) {
  if (state?.kind === 'saving' || state?.kind === 'deleting') {
    return <span className="text-xs font-semibold text-arena-navy-800/60">{state.kind === 'saving' ? 'Salvando' : 'Excluindo'}</span>
  }
  if (state?.kind === 'error') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
        <AlertTriangle className="h-3.5 w-3.5" /> Não salva
      </span>
    )
  }
  if (dirty) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
        <CircleDot className="h-3.5 w-3.5" /> {row.id ? 'Alterada' : 'Nova'}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
      <Check className="h-3.5 w-3.5" /> Salva
    </span>
  )
}
