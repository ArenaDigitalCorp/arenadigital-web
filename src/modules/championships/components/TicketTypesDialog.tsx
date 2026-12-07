'use client'

import { useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { StandardModal } from '@/components/ui/standard-modal'
import { saveChampionshipTicketingAction } from '../ticketing-actions'
import { eventLastDay, publishTicketingIssues, ticketingDraftFrom, ticketingIssues, ticketingPayloadFrom, type TicketingDraft } from '../ticketing-draft'
import type { Championship } from '../types'
import { TicketingEditor } from './TicketingEditor'

export function TicketTypesDialog({
  open,
  onOpenChange,
  arenaId,
  championship,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  arenaId: string
  championship: Championship
  onSaved: (championship: Championship) => void
}) {
  const [saving, setSaving] = useState(false)

  function changeOpen(next: boolean) {
    if (!next && saving) return
    onOpenChange(next)
  }

  return (
    <StandardModal
      open={open}
      onOpenChange={changeOpen}
      size="wide"
      title="Ingressos e lotes"
      description="Quantidades, preços e prazos novos valem na hora para a página pública e para o balcão. Ingresso com vendas não sai da lista: desative para parar de vender."
    >
      {open && (
        <TicketTypesForm
          key={`${championship.id}:${championship.revision}`}
          arenaId={arenaId}
          championship={championship}
          saving={saving}
          onSaving={setSaving}
          onCancel={() => changeOpen(false)}
          onSaved={next => {
            onSaved(next)
            onOpenChange(false)
          }}
        />
      )}
    </StandardModal>
  )
}

function TicketTypesForm({
  arenaId,
  championship,
  saving,
  onSaving,
  onCancel,
  onSaved,
}: {
  arenaId: string
  championship: Championship
  saving: boolean
  onSaving: (saving: boolean) => void
  onCancel: () => void
  onSaved: (championship: Championship) => void
}) {
  const [draft, setDraft] = useState<TicketingDraft>(() => ticketingDraftFrom(championship))
  const [attempted, setAttempted] = useState(false)
  const lastDay = eventLastDay(championship.starts_at, championship.ends_at)

  async function save() {
    if (saving) return
    setAttempted(true)
    const issues = championship.status === 'draft' ? ticketingIssues(draft, lastDay) : publishTicketingIssues(draft, lastDay)
    if (issues.length > 0) {
      toast.error(issues[0].message)
      return
    }
    onSaving(true)
    const result = await saveChampionshipTicketingAction(arenaId, {
      championshipId: championship.id,
      expectedRevision: championship.revision,
      enabled: draft.enabled,
      forRegistrants: draft.forRegistrants,
      types: ticketingPayloadFrom(draft).types,
    }).catch(() => null)
    onSaving(false)
    if (!result) {
      toast.error('Não foi possível falar com o servidor. Tente novamente.')
      return
    }
    if (!result.success) {
      toast.error(result.error)
      return
    }
    toast.success('Ingressos atualizados.')
    onSaved(result.data)
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void save()
      }}
    >
      <TicketingEditor
        value={draft}
        onChange={setDraft}
        fee={championship.ticketing?.fee ?? null}
        lastEventDay={lastDay}
        onlinePayment={Boolean(championship.ticketing?.online_payment)}
        showIssues={attempted}
        disabled={saving}
      />
      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
        <Button type="button" variant="outline" className="h-11 px-5" disabled={saving} onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving} className="h-11 bg-arena-button px-5 font-semibold text-white hover:bg-arena-button-hover">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Salvar ingressos
        </Button>
      </div>
    </form>
  )
}
