'use client'

import { useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { StandardModal } from '@/components/ui/standard-modal'
import { saveCircuitStageFinalAction } from '../circuit-actions'
import { sameStageFinal, stageFinalDraftFrom, stageFinalFrom, validateStageFinalDraft, type CircuitStageFinal } from '../circuit-payload'
import type { Circuit, CircuitStage } from '../circuit-types'
import { reloadedFailureMessage } from '../errors'
import { finalEligibilityLabel } from '../final-eligibility'
import { StageFinalFields } from './StageFinalFields'

const primaryButton = 'bg-arena-button hover:bg-arena-button-hover text-white font-semibold shadow-sm'

function savedMessage(stage: CircuitStage, final: CircuitStageFinal): string {
  const name = stage.name || stage.code
  if (!final.isFinal) return `${name} deixou de ser a grande final.`
  return `${name} é a grande final. Inscrição: ${finalEligibilityLabel(final.eligibility)}.`
}

export function StageFinalDialog({
  arenaId,
  circuit,
  stage,
  onClose,
  onChanged,
  onReload,
}: {
  arenaId: string
  circuit: Circuit
  stage: CircuitStage | null
  onClose: () => void
  onChanged: (circuit: Circuit) => void
  onReload: () => void
}) {
  const [saving, setSaving] = useState(false)

  return (
    <StandardModal
      open={stage !== null}
      onOpenChange={open => {
        if (!open && !saving) onClose()
      }}
      title="Grande final"
      description="A grande final é a última etapa da temporada e pode limitar a inscrição pelo ranking do circuito. Muda só com a etapa em rascunho."
    >
      {stage && (
        <StageFinalForm
          key={`${stage.championship_id}:${circuit.revision}`}
          arenaId={arenaId}
          circuit={circuit}
          stage={stage}
          saving={saving}
          onSaving={setSaving}
          onCancel={onClose}
          onSaved={next => {
            onChanged(next)
            onClose()
          }}
          onReload={onReload}
        />
      )}
    </StandardModal>
  )
}

function StageFinalForm({
  arenaId,
  circuit,
  stage,
  saving,
  onSaving,
  onCancel,
  onSaved,
  onReload,
}: {
  arenaId: string
  circuit: Circuit
  stage: CircuitStage
  saving: boolean
  onSaving: (saving: boolean) => void
  onCancel: () => void
  onSaved: (circuit: Circuit) => void
  onReload: () => void
}) {
  const current = stageFinalFrom(stage)
  const [draft, setDraft] = useState(() => stageFinalDraftFrom(current))
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const validation = validateStageFinalDraft(draft)
    if (!validation.ok) {
      setError(validation.error)
      return
    }
    if (sameStageFinal(validation.payload, current)) {
      onCancel()
      return
    }
    onSaving(true)
    const result = await saveCircuitStageFinalAction(arenaId, {
      circuitId: circuit.id,
      championshipId: stage.championship_id,
      expectedRevision: circuit.revision,
      final: validation.payload,
    })
    onSaving(false)
    if (!result.success) {
      setError(reloadedFailureMessage(result))
      toast.error(reloadedFailureMessage(result))
      if (result.code === 'stale') onReload()
      return
    }
    toast.success(savedMessage(stage, validation.payload))
    onSaved(result.data)
  }

  return (
    <div className="space-y-6">
      <p className="text-sm font-semibold text-arena-navy-800">
        {stage.name || 'Sem nome'} <span className="font-mono text-xs font-normal text-arena-navy-800/50">{stage.code}</span>
      </p>
      <StageFinalFields
        id="stage-final-dialog"
        draft={draft}
        onChange={next => {
          setDraft(next)
          setError(null)
        }}
        disabled={saving}
      />
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="button" className={primaryButton} disabled={saving} onClick={() => void save()}>
          {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
          Salvar
        </Button>
      </div>
    </div>
  )
}
