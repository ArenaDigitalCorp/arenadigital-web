'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { StandardModal } from '@/components/ui/standard-modal'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { recordResultAction } from '../actions'
import { describeScoring } from '../bracket/rules'
import { INVALID_SCORE_MESSAGE, isSuperTiebreakSet, maxSets, validateScore, type SetScore } from '../bracket/score'
import { isDecided, matchPhaseLabel, slotLabel } from '../competition'
import type { ActionFailure, CategoryCompetition, CompetitionMatch, CompetitionWriteResult, MatchOutcome, MatchSlot } from '../types'
import { ChoiceCards, DialogActions, Field, textareaClass, type ChoiceOption } from './form'

const OUTCOME_OPTIONS: ChoiceOption<MatchOutcome>[] = [
  { value: 'played', label: 'Partida jogada', description: 'Informe o placar de cada set.' },
  { value: 'walkover', label: 'W.O.', description: 'Um lado não compareceu. Conta como vitória pelo placar mínimo.' },
  { value: 'double_walkover', label: 'W.O. duplo', description: 'Nenhum lado compareceu. Ninguém avança.' },
]

type SetDraft = [string, string]

function initialSets(competition: CategoryCompetition, match: CompetitionMatch): SetDraft[] {
  const rules = competition.category.rules
  const count = rules ? maxSets(rules) : 1
  const existing = match.outcome === 'played' ? (match.score?.sets ?? []) : []
  return Array.from({ length: count }, (_, index) => {
    const set = existing[index]
    return set ? [String(set[0]), String(set[1])] : ['', '']
  })
}

function parsedSets(drafts: SetDraft[]): SetScore[] | null {
  let last = -1
  drafts.forEach((draft, index) => {
    if (draft[0].trim() || draft[1].trim()) last = index
  })
  const rows = drafts.slice(0, last + 1)
  if (!rows.length) return []
  if (rows.some(row => !row[0].trim() || !row[1].trim())) return null
  const sets = rows.map(row => [Number(row[0]), Number(row[1])] as SetScore)
  return sets.every(set => set.every(value => Number.isInteger(value) && value >= 0 && value <= 99)) ? sets : null
}

export function MatchResultDialog({
  arenaId,
  competition,
  match,
  onOpenChange,
  onSaved,
  onFailed,
}: {
  arenaId: string
  competition: CategoryCompetition
  match: CompetitionMatch | null
  onOpenChange: (open: boolean) => void
  onSaved: (data: CompetitionWriteResult) => void
  onFailed: (failure: ActionFailure) => boolean
}) {
  const correction = match ? isDecided(match) : false
  return (
    <StandardModal
      open={match !== null}
      onOpenChange={onOpenChange}
      title={correction ? 'Corrigir resultado' : 'Lançar resultado'}
      description={match ? `Jogo ${match.number} · ${matchPhaseLabel(match, competition.matches)}` : undefined}
    >
      {match && (
        <MatchResultForm
          key={`${match.id}:${match.revision}`}
          arenaId={arenaId}
          competition={competition}
          match={match}
          onClose={() => onOpenChange(false)}
          onSaved={onSaved}
          onFailed={onFailed}
        />
      )}
    </StandardModal>
  )
}

function MatchResultForm({
  arenaId,
  competition,
  match,
  onClose,
  onSaved,
  onFailed,
}: {
  arenaId: string
  competition: CategoryCompetition
  match: CompetitionMatch
  onClose: () => void
  onSaved: (data: CompetitionWriteResult) => void
  onFailed: (failure: ActionFailure) => boolean
}) {
  const rules = competition.category.rules
  const correction = isDecided(match)
  const [outcome, setOutcome] = useState<MatchOutcome>(match.outcome ?? 'played')
  const [sets, setSets] = useState<SetDraft[]>(() => initialSets(competition, match))
  const [winner, setWinner] = useState<MatchSlot | null>(match.outcome === 'walkover' ? match.winner_slot : null)
  const [reason, setReason] = useState('')
  const [operationId, setOperationId] = useState(() => crypto.randomUUID())
  const [pending, setPending] = useState(false)
  const sideA = slotLabel(match, 'a', competition.matches)
  const sideB = slotLabel(match, 'b', competition.matches)
  const parsed = parsedSets(sets)
  const preview = outcome === 'played' && rules && parsed && parsed.length ? validateScore(rules, parsed) : null

  function touched() {
    setOperationId(crypto.randomUUID())
  }

  function changeSet(index: number, side: 0 | 1, value: string) {
    touched()
    setSets(current => current.map((set, position) => (position === index ? (side === 0 ? [value, set[1]] : [set[0], value]) : set)))
  }

  async function submit() {
    if (outcome === 'played' && (!parsed || !parsed.length || (preview && !preview.ok))) {
      toast.error(preview && !preview.ok ? preview.error : parsed && !parsed.length ? 'Informe o placar dos sets.' : INVALID_SCORE_MESSAGE)
      return
    }
    if (outcome === 'walkover' && !winner) {
      toast.error('Escolha quem venceu por W.O.')
      return
    }
    if (correction && !reason.trim()) {
      toast.error('Informe o motivo da correção.')
      return
    }
    setPending(true)
    const result = await recordResultAction(arenaId, {
      categoryId: competition.category.id,
      matchId: match.id,
      expectedRevision: match.revision,
      operationId,
      outcome,
      winner: outcome === 'walkover' ? winner : null,
      sets: outcome === 'played' ? (parsed ?? []) : [],
      reason: reason.trim() || null,
    })
    setPending(false)
    if (!result.success) {
      if (onFailed(result)) onClose()
      return
    }
    toast.success(correction ? 'Resultado corrigido.' : 'Resultado lançado.')
    onSaved(result.data)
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
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm font-semibold text-arena-navy-800">
        <span className="truncate">{sideA}</span>
        <span className="text-xs font-medium text-arena-navy-800/50">x</span>
        <span className="truncate text-right">{sideB}</span>
      </div>

      <ChoiceCards
        name="Resultado"
        value={outcome}
        options={OUTCOME_OPTIONS}
        disabled={pending}
        onChange={value => {
          touched()
          setOutcome(value)
        }}
      />

      {outcome === 'played' && (
        <div className="space-y-3">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">
                <th className="pb-2 font-semibold">Set</th>
                <th className="pb-2 text-center font-semibold">{sideA}</th>
                <th className="pb-2 text-center font-semibold">{sideB}</th>
              </tr>
            </thead>
            <tbody>
              {sets.map((set, index) => (
                <tr key={index}>
                  <td className="py-1.5 pr-3 text-arena-navy-800/70">{rules && isSuperTiebreakSet(rules, index) ? 'Super tie-break' : `${index + 1}º set`}</td>
                  {([0, 1] as const).map(side => (
                    <td key={side} className="px-2 py-1.5">
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={99}
                        aria-label={`${index + 1}º set, ${side === 0 ? sideA : sideB}`}
                        value={set[side]}
                        disabled={pending}
                        onChange={event => changeSet(index, side, event.target.value)}
                        className="mx-auto h-10 w-20 rounded-lg border-arena-navy-800/15 text-center"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rules && <p className="text-xs text-arena-navy-800/60">{describeScoring(rules)}.</p>}
          {preview && (
            <p className={cn('text-sm font-semibold', preview.ok ? 'text-emerald-700' : 'text-red-700')}>
              {preview.ok ? `Vencedor: ${preview.score.winner_slot === 'a' ? sideA : sideB}` : preview.error}
            </p>
          )}
        </div>
      )}

      {outcome === 'walkover' && (
        <Field label="Quem venceu por W.O.?" htmlFor="match-walkover-winner">
          <ChoiceCards
            name="Vencedor por W.O."
            value={winner ?? ('' as MatchSlot)}
            columns={2}
            disabled={pending}
            options={[
              { value: 'a', label: sideA },
              { value: 'b', label: sideB },
            ]}
            onChange={value => {
              touched()
              setWinner(value)
            }}
          />
        </Field>
      )}

      {correction && (
        <Field label="Motivo da correção" htmlFor="match-correction-reason" hint="Fica registrado no histórico da categoria.">
          <Textarea
            id="match-correction-reason"
            className={textareaClass}
            value={reason}
            maxLength={500}
            disabled={pending}
            placeholder="Ex.: placar lançado invertido"
            onChange={event => {
              touched()
              setReason(event.target.value)
            }}
          />
        </Field>
      )}

      <DialogActions pending={pending} onCancel={onClose} label={correction ? 'Salvar correção' : 'Salvar resultado'} />
    </form>
  )
}

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  reasonLabel,
  placeholder,
  reasonMode,
  confirmLabel,
  destructive = false,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  reasonLabel?: string
  placeholder?: string
  reasonMode: 'required' | 'optional' | 'none'
  confirmLabel: string
  destructive?: boolean
  onConfirm: (reason: string | null) => Promise<boolean>
}) {
  return (
    <StandardModal open={open} onOpenChange={onOpenChange} title={title} description={description}>
      {open && (
        <ReasonForm
          reasonLabel={reasonLabel}
          placeholder={placeholder}
          reasonMode={reasonMode}
          confirmLabel={confirmLabel}
          destructive={destructive}
          onClose={() => onOpenChange(false)}
          onConfirm={onConfirm}
        />
      )}
    </StandardModal>
  )
}

function ReasonForm({
  reasonLabel,
  placeholder,
  reasonMode,
  confirmLabel,
  destructive,
  onClose,
  onConfirm,
}: {
  reasonLabel?: string
  placeholder?: string
  reasonMode: 'required' | 'optional' | 'none'
  confirmLabel: string
  destructive: boolean
  onClose: () => void
  onConfirm: (reason: string | null) => Promise<boolean>
}) {
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)

  async function submit() {
    if (reasonMode === 'required' && !reason.trim()) {
      toast.error('Informe o motivo.')
      return
    }
    setPending(true)
    const close = await onConfirm(reason.trim() || null)
    setPending(false)
    if (close) onClose()
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      {reasonMode !== 'none' && (
        <Field label={reasonLabel ?? 'Motivo'} htmlFor="competition-reason" hint={reasonMode === 'optional' ? 'Opcional. Fica registrado no histórico da categoria.' : 'Fica registrado no histórico da categoria.'}>
          <Textarea
            id="competition-reason"
            className={textareaClass}
            value={reason}
            maxLength={500}
            disabled={pending}
            placeholder={placeholder}
            onChange={event => setReason(event.target.value)}
          />
        </Field>
      )}
      <DialogActions pending={pending} onCancel={onClose} label={confirmLabel} destructive={destructive} />
    </form>
  )
}
