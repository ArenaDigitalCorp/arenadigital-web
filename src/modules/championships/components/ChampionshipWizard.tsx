'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, ChevronRight, Loader2, Save, Send, Trophy } from 'lucide-react'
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
import { pendingSteps, stepIssues, stepStates, WIZARD_STEPS, type WizardStepId } from '../wizard-steps'
import { CategoryManager } from './CategoryManager'
import { BasicFields, ParticipationFields, RegulationFields, ScheduleFields } from './ChampionshipFields'
import { PlatformBlockNotice } from './PlatformBlockNotice'
import { ChampionshipStepper } from './ChampionshipStepper'
import { ChampionshipSummary, ReadinessList } from './ChampionshipSummary'
import { Section } from './form'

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
  const [attempted, setAttempted] = useState<Set<WizardStepId>>(() => new Set())
  const disabled = busy !== null
  const currentStep = WIZARD_STEPS[step]
  const dirty = championship !== null && (bannerFile !== null || !samePayload(draft, championship))

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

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
    const saved = await run('save', () => persist())
    if (!saved) return
    setStep(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function advance() {
    const issues = stepIssues(currentStep.id, draft, championship)
    if (issues.length > 0) {
      setAttempted(current => new Set(current).add(currentStep.id))
      toast.error(issues[0])
      return
    }
    await goTo(step + 1)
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
    const pending = pendingSteps(draft, championship)
    if (pending.length > 0) {
      setAttempted(new Set(pending))
      toast.error('Ainda há pendências.', {
        description: WIZARD_STEPS.filter(item => pending.includes(item.id)).map(item => item.title).join(', '),
      })
      return
    }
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
  const states = stepStates(step, attempted, draft, championship)
  const currentIssues = attempted.has(currentStep.id) ? stepIssues(currentStep.id, draft, championship) : []

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1 text-xs font-medium text-arena-navy-800/50">
          <Link href={base} className="hover:text-arena-button hover:underline">
            Campeonatos
          </Link>
          {championship && (
            <>
              <ChevronRight className="h-3 w-3" aria-hidden />
              <span>{championship.name}</span>
            </>
          )}
          <ChevronRight className="h-3 w-3" aria-hidden />
          <span aria-current="page" className="text-arena-navy-800/80">
            {championship ? 'Continuar cadastro' : 'Novo campeonato'}
          </span>
        </nav>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-3xl font-bold text-arena-navy-800">
              <Trophy className="h-7 w-7 text-arena-button" aria-hidden />
              {championship ? championship.name : 'Novo campeonato'}
            </h1>
            <p className="text-sm text-arena-navy-800/55">
              {championship ? <span className="font-mono">{championship.code}</span> : 'O código é gerado ao salvar'}
              {' · '}Arena: <strong>{catalog.arenaName}</strong>
              {dirty && <span className="ml-2 text-amber-600">· alterações não salvas</span>}
            </p>
          </div>
          <Button asChild variant="ghost" className="text-arena-navy-800/60">
            <Link href={base}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              Voltar para a listagem
            </Link>
          </Button>
        </div>
        {championship?.blocked_at && <PlatformBlockNotice blockedAt={championship.blocked_at} reason={championship.blocked_reason} />}
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <ChampionshipStepper steps={WIZARD_STEPS} states={states} reachable={Boolean(championship) && !disabled} onSelect={index => void goTo(index)} />

        <div className="min-w-0 space-y-4">
          <Card className="gap-0 rounded-lg border border-slate-100 bg-white px-6 py-6 shadow-sm">
            <div className="mb-5 space-y-0.5">
              <h2 className="font-heading text-lg font-bold text-arena-navy-800">
                {step + 1}. {currentStep.title}
              </h2>
              <p className="text-sm text-arena-navy-800/55">{currentStep.description}</p>
            </div>
            {currentIssues.length > 0 && (
              <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
                <p className="font-semibold">Revise antes de continuar:</p>
                <ul className="mt-1 list-disc pl-5">
                  {currentIssues.map(issue => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              </div>
            )}
            {step === 0 && <BasicFields draft={draft} onChange={change} disabled={disabled} bannerFile={bannerFile} onBannerFile={setBannerFile} />}
            {step === CATEGORIES_STEP && championship && (
              <Section title="Categorias" description="Cada categoria define esporte, divisão, composição, vagas e formato de disputa.">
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
                    description="A inscrição feita pelo atleta fica pendente até o pagamento online, com Pix ou cartão, ou no caixa da arena."
                  >
                    <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={adopt} />
                  </Section>
                )}
              </div>
            )}
            {step === 4 && <RegulationFields draft={draft} onChange={change} disabled={disabled} />}
            {step === REVIEW_STEP && championship && (
              <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_280px]">
                <div className="min-w-0 space-y-8">
                  <Section title="Resumo">
                    <ChampionshipSummary championship={championship} />
                  </Section>
                  <Section title="Categorias">
                    <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={adopt} />
                  </Section>
                </div>
                <aside className="space-y-4 self-start rounded-lg border border-slate-200 bg-slate-50/60 p-5">
                  <h3 className="font-heading text-base font-bold text-arena-navy-800">Antes de publicar</h3>
                  <ReadinessList items={checklist} />
                  <p className="text-xs text-arena-navy-800/60">
                    Depois de publicado, o campeonato aparece para os atletas e o formato de participação não muda mais.
                  </p>
                </aside>
              </div>
            )}
          </Card>

          <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-white/95 px-4 py-3 shadow-md backdrop-blur">
            <Button type="button" variant="outline" disabled={disabled || step === 0} onClick={() => void goTo(step - 1)}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              Voltar
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              {championship && (
                <Button type="button" variant="outline" disabled={disabled} onClick={() => void saveDraft()}>
                  {busy === 'save' ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
                  Salvar rascunho
                </Button>
              )}
              {step < REVIEW_STEP ? (
                <Button
                  type="button"
                  className="bg-arena-button font-semibold text-white hover:bg-arena-button-hover"
                  disabled={disabled}
                  onClick={() => void advance()}
                >
                  {busy === 'save' && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                  {step === 0 && !championship ? 'Criar rascunho e continuar' : 'Continuar'}
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  className="bg-arena-button font-semibold text-white hover:bg-arena-button-hover"
                  disabled={disabled || !publishable}
                  onClick={() => void publish()}
                >
                  {busy === 'publish' ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}
                  Publicar
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
