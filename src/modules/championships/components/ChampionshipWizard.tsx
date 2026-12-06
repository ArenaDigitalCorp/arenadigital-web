'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Loader2, Save, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { publishChampionshipAction, saveChampionshipAction } from '../actions'
import { uploadChampionshipBanner } from '../banner-upload'
import type { ChampionshipCatalog } from '../catalog'
import {
  championshipDraftFrom,
  championshipPayload,
  emptyChampionshipDraft,
  validateChampionshipDraft,
  type ChampionshipDraft,
} from '../payload'
import { canPublish, publishChecklist } from '../readiness'
import type { Championship } from '../types'
import { activeCategories, CategoryManager } from './CategoryManager'
import { BasicFields, ParticipationFields, RegulationFields, ScheduleFields } from './ChampionshipFields'
import { ChampionshipStatusBadge } from './ChampionshipStatusBadge'
import { PlatformBlockNotice } from './PlatformBlockNotice'
import { ChampionshipStepper } from './ChampionshipStepper'
import { ChampionshipSummary, ReadinessList } from './ChampionshipSummary'
import { Section } from './form'

const STEPS = ['Básico', 'Modalidades e categorias', 'Data, horário e local', 'Inscrição', 'Regulamento', 'Revisão e publicação']
const CATEGORIES_STEP = 1
const REVIEW_STEP = 5

type Busy = 'save' | 'publish' | null

function samePayload(draft: ChampionshipDraft, championship: Championship): boolean {
  return JSON.stringify(championshipPayload(draft)) === JSON.stringify(championshipPayload(championshipDraftFrom(championship)))
}

export function ChampionshipWizard({
  arenaId,
  catalog,
  initial,
  startAtReview = false,
}: {
  arenaId: string
  catalog: ChampionshipCatalog
  initial: Championship | null
  startAtReview?: boolean
}) {
  const router = useRouter()
  const base = `/dashboard/campeonatos/${arenaId}`
  const [championship, setChampionship] = useState<Championship | null>(initial)
  const [draft, setDraft] = useState<ChampionshipDraft>(() => (initial ? championshipDraftFrom(initial) : emptyChampionshipDraft(catalog.arenaName)))
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [step, setStep] = useState(initial && startAtReview ? REVIEW_STEP : 0)
  const [busy, setBusy] = useState<Busy>(null)
  const disabled = busy !== null

  const change = (patch: Partial<ChampionshipDraft>) => setDraft(current => ({ ...current, ...patch }))

  function adopt(next: Championship) {
    setChampionship(next)
    setDraft(championshipDraftFrom(next))
  }

  async function persist(source: ChampionshipDraft = draft): Promise<Championship | null> {
    const validation = validateChampionshipDraft(source)
    if (!validation.ok) {
      toast.error(validation.error)
      return null
    }
    if (championship && !bannerFile && samePayload(source, championship)) return championship
    let payload = validation.payload
    if (bannerFile) {
      const uploaded = await uploadChampionshipBanner(arenaId, bannerFile)
      if (!uploaded.ok) {
        toast.error(uploaded.error)
        return null
      }
      payload = { ...payload, banner_url: uploaded.url }
    }
    const result = await saveChampionshipAction(arenaId, championship?.id ?? null, championship?.revision ?? null, payload)
    if (!result.success) {
      toast.error(result.error)
      return null
    }
    if (!championship) window.history.replaceState(null, '', `${base}/novo?campeonato=${result.data.id}`)
    setBannerFile(null)
    adopt(result.data)
    return result.data
  }

  async function run<T>(kind: Busy, task: () => Promise<T>): Promise<T> {
    setBusy(kind)
    try {
      return await task()
    } finally {
      setBusy(null)
    }
  }

  async function goTo(target: number) {
    if (target === step) return
    if (target > step && step === CATEGORIES_STEP && championship && activeCategories(championship).length === 0) {
      toast.error('Adicione ao menos uma categoria para continuar.')
      return
    }
    const saved = await run('save', () => persist())
    if (!saved) return
    setStep(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function saveDraft() {
    const saved = await run('save', () => persist())
    if (saved) toast.success('Rascunho salvo.')
  }

  async function changeParticipation(patch: Partial<ChampionshipDraft>) {
    const next = { ...draft, ...patch }
    setDraft(next)
    if (!championship) return
    const saved = await run('save', () => persist(next))
    if (!saved) setDraft(current => ({ ...current, participationMode: championship.participation_mode }))
  }

  async function publish() {
    if (!championship) return
    await run('publish', async () => {
      const saved = await persist()
      if (!saved) return
      const result = await publishChampionshipAction(arenaId, saved.id, saved.revision)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      adopt(result.data)
      toast.success('Campeonato publicado.')
      router.push(`${base}/${result.data.id}`)
    })
  }

  const checklist = championship ? publishChecklist(championship) : []
  const publishable = championship ? canPublish(championship) : false

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link href={base} className="inline-flex items-center gap-1.5 text-sm font-semibold text-arena-navy-800/60 hover:text-arena-navy-800">
          <ArrowLeft className="h-4 w-4" />
          Campeonatos
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-arena-navy-800">{championship ? championship.name : 'Novo campeonato'}</h1>
              {championship && <ChampionshipStatusBadge status={championship.status} />}
            </div>
            <p className="text-muted-foreground">
              {championship ? 'Rascunho salvo. Atletas só veem o campeonato depois da publicação.' : 'Preencha as etapas. O rascunho é salvo a cada avanço.'}
            </p>
          </div>
          {championship && (
            <Button type="button" variant="outline" disabled={disabled} onClick={() => void saveDraft()} className="h-10">
              {busy === 'save' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Salvar rascunho
            </Button>
          )}
        </div>
        {championship?.blocked_at && <PlatformBlockNotice blockedAt={championship.blocked_at} reason={championship.blocked_reason} />}
      </div>

      <ChampionshipStepper steps={STEPS} current={step} reachable={() => Boolean(championship) && !disabled} onSelect={index => void goTo(index)} />

      <Card className="rounded-lg border border-slate-100 bg-white px-6 py-7 shadow-sm">
        {step === 0 && <BasicFields draft={draft} onChange={change} disabled={disabled} bannerFile={bannerFile} onBannerFile={setBannerFile} />}
        {step === CATEGORIES_STEP && championship && (
          <Section title="Modalidades e categorias" description="Cada categoria define esporte, divisão, composição, vagas e formato de disputa.">
            <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={adopt} />
          </Section>
        )}
        {step === 2 && <ScheduleFields draft={draft} onChange={change} disabled={disabled} />}
        {step === 3 && championship && (
          <div className="space-y-8">
            <ParticipationFields draft={draft} onChange={patch => void changeParticipation(patch)} disabled={disabled} />
            {championship.participation_mode === 'paid' && (
              <Section
                title="Valor por categoria"
                description="A inscrição paga feita pelo app fica pendente até o pagamento no caixa, pelo prazo definido na categoria."
              >
                <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={adopt} />
              </Section>
            )}
          </div>
        )}
        {step === 4 && <RegulationFields draft={draft} onChange={change} disabled={disabled} />}
        {step === REVIEW_STEP && championship && (
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-8">
              <Section title="Resumo">
                <ChampionshipSummary championship={championship} />
              </Section>
              <Section title="Categorias">
                <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={adopt} />
              </Section>
            </div>
            <aside className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/60 p-5">
              <h3 className="font-heading text-base font-bold text-arena-navy-800">Antes de publicar</h3>
              <ReadinessList items={checklist} />
              <p className="text-xs text-arena-navy-800/60">
                Depois de publicado, o campeonato aparece no app para os atletas e o formato de participação não muda mais.
              </p>
            </aside>
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" className="h-11 px-5" disabled={disabled || step === 0} onClick={() => void goTo(step - 1)}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        {step < REVIEW_STEP ? (
          <Button
            type="button"
            className="h-11 bg-arena-button px-5 font-semibold text-white hover:bg-arena-button-hover"
            disabled={disabled}
            onClick={() => void goTo(step + 1)}
          >
            {busy === 'save' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {step === 0 && !championship ? 'Criar rascunho e continuar' : 'Próximo'}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            className="h-11 bg-arena-button px-5 font-semibold text-white hover:bg-arena-button-hover"
            disabled={disabled || !publishable}
            onClick={() => void publish()}
          >
            {busy === 'publish' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Publicar campeonato
          </Button>
        )}
      </div>
    </div>
  )
}
