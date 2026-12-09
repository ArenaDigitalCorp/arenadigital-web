'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { StandardModal } from '@/components/ui/standard-modal'
import { Textarea } from '@/components/ui/textarea'
import { formatCurrency } from '@/lib/format'
import { cancelChampionshipAction, saveChampionshipAction } from '../actions'
import { uploadChampionshipBanner } from '../banner-upload'
import { formatChampionshipDateTime } from '../datetime'
import { participationChoiceOf } from '../labels'
import { championshipDraftFrom, championshipPayload, validateChampionshipDraft, type ChampionshipDraft } from '../payload'
import { isPaidOnline, refundableAmount } from '../payments'
import type { Championship } from '../types'
import { BasicFields, ParticipationFields, RegulationFields, ScheduleFields } from './ChampionshipFields'
import { Field, Section, textareaClass } from './form'

const EDITABLE = new Set(['published', 'in_progress'])
const CANCELLABLE = new Set(['draft', 'published', 'in_progress'])

export function ChampionshipSettings({
  arenaId,
  championship,
  onChange,
}: {
  arenaId: string
  championship: Championship
  onChange: (championship: Championship) => void
}) {
  return (
    <div className="space-y-10">
      {championship.status === 'draft' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-5">
          <p className="text-sm text-arena-navy-800/70">O campeonato ainda é um rascunho. Continue o cadastro pelas etapas para revisar e publicar.</p>
          <Button asChild className="bg-arena-button font-semibold text-white hover:bg-arena-button-hover">
            <Link href={`/dashboard/campeonatos/${arenaId}/novo?campeonato=${championship.id}`}>Continuar cadastro</Link>
          </Button>
        </div>
      )}
      {EDITABLE.has(championship.status) && <SettingsForm key={championship.revision} arenaId={arenaId} championship={championship} onChange={onChange} />}
      {(championship.status === 'cancelled' || championship.status === 'finished') && <ClosedNotice championship={championship} />}
      {CANCELLABLE.has(championship.status) && <DangerZone arenaId={arenaId} championship={championship} onChange={onChange} />}
    </div>
  )
}

function ClosedNotice({ championship }: { championship: Championship }) {
  const cancelled = championship.status === 'cancelled'
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-5 text-sm text-arena-navy-800/70">
      {cancelled
        ? `Campeonato cancelado em ${formatChampionshipDateTime(championship.cancelled_at)}. As configurações não podem mais ser alteradas.`
        : 'Campeonato encerrado. As configurações não podem mais ser alteradas.'}
    </div>
  )
}

function SettingsForm({ arenaId, championship, onChange }: { arenaId: string; championship: Championship; onChange: (championship: Championship) => void }) {
  const [draft, setDraft] = useState<ChampionshipDraft>(() => championshipDraftFrom(championship))
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const change = (patch: Partial<ChampionshipDraft>) => setDraft(current => ({ ...current, ...patch }))
  const dirty = Boolean(bannerFile) || JSON.stringify(championshipPayload(draft)) !== JSON.stringify(championshipPayload(championshipDraftFrom(championship)))

  async function save() {
    const validation = validateChampionshipDraft(draft)
    if (!validation.ok) {
      toast.error(validation.error)
      return
    }
    setSaving(true)
    try {
      let payload = validation.payload
      if (bannerFile) {
        const uploaded = await uploadChampionshipBanner(arenaId, bannerFile)
        if (!uploaded.ok) {
          toast.error(uploaded.error)
          return
        }
        payload = { ...payload, banner_url: uploaded.url }
      }
      const result = await saveChampionshipAction(arenaId, championship.id, championship.revision, payload)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success('Alterações salvas.')
      onChange(result.data)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="space-y-10"
      onSubmit={event => {
        event.preventDefault()
        void save()
      }}
    >
      <BasicFields draft={draft} onChange={change} disabled={saving} bannerFile={bannerFile} onBannerFile={setBannerFile} />
      <ScheduleFields draft={draft} onChange={change} disabled={saving} />
      <ParticipationFields
        draft={draft}
        onChange={change}
        disabled={saving}
        modeLocked
        mode={participationChoiceOf(championship.participation_mode, Boolean(championship.ticketing_enabled ?? championship.ticketing?.enabled))}
      />
      <RegulationFields draft={draft} onChange={change} disabled={saving} />
      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 bg-white py-4">
        {dirty && <span className="text-sm text-arena-navy-800/60">Há alterações não salvas.</span>}
        <Button
          type="button"
          variant="outline"
          className="h-11 px-5"
          disabled={saving || !dirty}
          onClick={() => {
            setDraft(championshipDraftFrom(championship))
            setBannerFile(null)
          }}
        >
          Descartar
        </Button>
        <Button type="submit" disabled={saving || !dirty} className="h-11 bg-arena-button px-5 font-semibold text-white hover:bg-arena-button-hover">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Salvar alterações
        </Button>
      </div>
    </form>
  )
}

function DangerZone({ arenaId, championship, onChange }: { arenaId: string; championship: Championship; onChange: (championship: Championship) => void }) {
  const [open, setOpen] = useState(false)
  const active = championship.registrations.filter(registration => registration.status === 'confirmed' || registration.status === 'pending_payment')
  const paid = active.filter(registration => registration.payment_status === 'paid')
  return (
    <Section title="Cancelar campeonato" description="O campeonato sai do app e todas as inscrições ativas são canceladas. Essa ação não pode ser desfeita.">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50/60 p-5">
        <p className="text-sm text-red-800">
          {active.length === 0
            ? 'Nenhuma inscrição ativa.'
            : `${active.length} ${active.length === 1 ? 'inscrição ativa será cancelada' : 'inscrições ativas serão canceladas'}${paid.length ? `, ${paid.length} paga${paid.length === 1 ? '' : 's'}` : ''}.`}
        </p>
        <Button type="button" variant="outline" className="border-red-300 text-red-700 hover:bg-red-100 hover:text-red-800" onClick={() => setOpen(true)}>
          Cancelar campeonato
        </Button>
      </div>
      <StandardModal open={open} onOpenChange={setOpen} title="Cancelar campeonato" description="O campeonato sai do app e todas as inscrições ativas são canceladas. Essa ação não pode ser desfeita.">
        {open && (
          <CancelChampionshipForm
            arenaId={arenaId}
            championship={championship}
            activeCount={active.length}
            paidTotal={paid.reduce((sum, registration) => sum + refundableAmount(registration), 0)}
            paidCount={paid.length}
            onlineCount={paid.filter(isPaidOnline).length}
            onClose={() => setOpen(false)}
            onChange={onChange}
          />
        )}
      </StandardModal>
    </Section>
  )
}

export function CancelChampionshipForm({
  arenaId,
  championship,
  activeCount,
  paidTotal,
  paidCount,
  onlineCount,
  onClose,
  onChange,
}: {
  arenaId: string
  championship: Championship
  activeCount: number
  paidTotal: number
  paidCount: number
  onlineCount: number
  onClose: () => void
  onChange: (championship: Championship) => void
}) {
  const [reason, setReason] = useState('')
  const [refundPaid, setRefundPaid] = useState(true)
  const [pending, setPending] = useState(false)

  async function submit() {
    if (reason.trim().length < 5) {
      toast.error('Explique o motivo: ele é enviado aos inscritos.')
      return
    }
    setPending(true)
    const result = await cancelChampionshipAction(arenaId, {
      championshipId: championship.id,
      expectedRevision: championship.revision,
      reason,
      refundPaid: paidCount > 0 && refundPaid,
    })
    setPending(false)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    toast.success('Campeonato cancelado.')
    onClose()
    onChange(result.data)
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      {(activeCount > 0 || paidTotal > 0) && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          Impacto: {[activeCount > 0 && `${activeCount} ${activeCount === 1 ? 'inscrição' : 'inscrições'}`, paidTotal > 0 && `${formatCurrency(paidTotal)} a reembolsar`].filter(Boolean).join(' · ')}
        </p>
      )}
      <Field label="Motivo do cancelamento" htmlFor="championship-cancel-reason" hint="Fica registrado no campeonato e é enviado aos inscritos.">
        <Textarea
          id="championship-cancel-reason"
          className={textareaClass}
          value={reason}
          maxLength={500}
          disabled={pending}
          placeholder="Ex.: chuva forte prevista para o fim de semana"
          onChange={event => setReason(event.target.value)}
        />
      </Field>
      {paidCount > 0 && (
        <label className="flex items-start gap-3 text-sm text-arena-navy-800">
          <Checkbox checked={refundPaid} disabled={pending} onCheckedChange={checked => setRefundPaid(checked === true)} className="mt-0.5" />
          <span>
            Estornar {formatCurrency(paidTotal)} de {paidCount} {paidCount === 1 ? 'inscrição paga' : 'inscrições pagas'}
            {paidCount > onlineCount && (
              <span className="block text-xs text-arena-navy-800/60">Pagas no caixa: lança as saídas no financeiro da arena, e a devolução aos atletas é feita pela própria arena.</span>
            )}
            {onlineCount > 0 && (
              <span className="block text-xs text-arena-navy-800/60">Pagas online, com Pix ou cartão: o valor volta ao atleta pela conta Asaas da arena e fica em Estornos online pendentes até o Asaas confirmar.</span>
            )}
          </span>
        </label>
      )}
      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
        <Button type="button" variant="outline" className="h-11 px-5" disabled={pending} onClick={onClose}>
          Voltar
        </Button>
        <Button type="submit" disabled={pending} className="h-11 bg-red-600 px-5 font-semibold text-white hover:bg-red-700">
          {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Cancelar campeonato
        </Button>
      </div>
    </form>
  )
}
