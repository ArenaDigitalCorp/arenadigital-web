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
import { createCircuitStageAction } from '../circuit-actions'
import type { Circuit } from '../circuit-types'
import { EMPTY_STAGE_FINAL_DRAFT, stageFinalDraftFrom, stageFinalFrom, validateStageFinalDraft } from '../circuit-payload'
import { DEFAULT_CIRCUIT_WEIGHT } from '../circuit-view'
import { participationChoiceOf, type ParticipationChoice } from '../labels'
import {
  championshipDraftFrom,
  championshipPayload,
  emptyChampionshipDraft,
  validateChampionshipDraft,
  type ChampionshipDraft,
  type ChampionshipPayload,
} from '../payload'
import { canPublish, publishChecklist } from '../readiness'
import {
  draftLastDay,
  eventLastDay,
  sameTicketing,
  ticketingDraftFrom,
  ticketingIssues,
  ticketingPayloadFrom,
  type TicketingDraft,
} from '../ticketing-draft'
import { saveChampionshipTicketingAction } from '../ticketing-actions'
import type { Championship } from '../types'
import { pendingSteps, stepIssues, stepStates, WIZARD_STEPS, type WizardStepId } from '../wizard-steps'
import { CategoryManager } from './CategoryManager'
import { CircuitStageFields } from './CircuitStageFields'
import { BasicFields, ParticipationFields, RegulationFields, ScheduleFields } from './ChampionshipFields'
import { PlatformBlockNotice } from './PlatformBlockNotice'
import { ChampionshipStepper } from './ChampionshipStepper'
import { ChampionshipSummary, ReadinessList } from './ChampionshipSummary'
import { Section } from './form'
import { TicketingEditor } from './TicketingEditor'

const CATEGORIES_STEP = 1
const PARTICIPATION_STEP = 3
const REVIEW_STEP = 5

type Busy = 'save' | 'publish' | null

type PersistOutcome = { ok: true; championship: Championship } | { ok: false; championship: Championship | null }

function samePayload(draft: ChampionshipDraft, championship: Championship): boolean {
  return JSON.stringify(championshipPayload(draft)) === JSON.stringify(championshipPayload(championshipDraftFrom(championship)))
}

function ticketingEnabledOf(championship: Championship): boolean {
  return Boolean(championship.ticketing_enabled ?? championship.ticketing?.enabled)
}

function ticketsFitEvent(tickets: TicketingDraft, lastDay: string | null): boolean {
  return lastDay === null || tickets.types.every(type => type.salesEndsOn <= lastDay)
}

export function ChampionshipWizard({
  arenaId,
  catalog,
  initial,
  startStep = null,
  stageOf = null,
}: {
  arenaId: string
  catalog: ChampionshipCatalog
  initial: Championship | null
  startStep?: WizardStepId | null
  stageOf?: Circuit | null
}) {
  const router = useRouter()
  const base = `/dashboard/campeonatos/${arenaId}`
  const [championship, setChampionship] = useState<Championship | null>(initial)
  const [draft, setDraft] = useState<ChampionshipDraft>(() => (initial ? championshipDraftFrom(initial) : emptyChampionshipDraft(catalog.arenaName)))
  const [ticketDraft, setTicketDraft] = useState<TicketingDraft>(() => ticketingDraftFrom(initial))
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [step, setStep] = useState(() => {
    const index = WIZARD_STEPS.findIndex(item => item.id === startStep)
    return initial && index > 0 ? index : 0
  })
  const [busy, setBusy] = useState<Busy>(null)
  const [attempted, setAttempted] = useState<Set<WizardStepId>>(() => new Set())
  const [stageWeight, setStageWeight] = useState(DEFAULT_CIRCUIT_WEIGHT)
  const [stageFinal, setStageFinal] = useState(EMPTY_STAGE_FINAL_DRAFT)
  const stageLink = championship?.circuit_stage ?? null
  const season = stageLink ?? stageOf
  const stageCircuitId = stageLink?.circuit_id ?? stageOf?.id ?? null
  const circuitHref = stageCircuitId ? `${base}/circuitos/${stageCircuitId}` : null
  const disabled = busy !== null
  const currentStep = WIZARD_STEPS[step]
  const ticketsDirty = championship !== null && !sameTicketing(ticketDraft, ticketingDraftFrom(championship))
  const dirty = championship !== null && (bannerFile !== null || !samePayload(draft, championship) || ticketsDirty)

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
    setTicketDraft(ticketingDraftFrom(next))
  }

  function adoptCategories(next: Championship) {
    setChampionship(next)
    setDraft(championshipDraftFrom(next))
  }

  function markAttempted(id: WizardStepId) {
    setAttempted(current => new Set(current).add(id))
  }

  async function saveTicketing(target: Championship, tickets: TicketingDraft): Promise<Championship | null> {
    const result = await saveChampionshipTicketingAction(arenaId, {
      championshipId: target.id,
      expectedRevision: target.revision,
      enabled: tickets.enabled,
      forRegistrants: tickets.forRegistrants,
      types: ticketingPayloadFrom(tickets).types,
    })
    if (!result.success) {
      toast.error(result.error)
      return null
    }
    return result.data
  }

  async function saveChampionship(target: Championship | null, payload: ChampionshipPayload): Promise<Championship | null> {
    const creatingStage = !target && stageOf ? stageOf : null
    const final = creatingStage ? validateStageFinalDraft(stageFinal) : null
    if (final && !final.ok) {
      toast.error(final.error)
      return null
    }
    let body = payload
    if (bannerFile) {
      const uploaded = await uploadChampionshipBanner(arenaId, bannerFile)
      if (!uploaded.ok) {
        toast.error(uploaded.error)
        return null
      }
      body = { ...body, banner_url: uploaded.url }
    }
    const result =
      creatingStage && final?.ok
        ? await createCircuitStageAction(arenaId, { circuitId: creatingStage.id, weightPercent: stageWeight, final: final.payload, payload: body })
        : await saveChampionshipAction(arenaId, target?.id ?? null, target?.revision ?? null, body)
    if (!result.success) {
      toast.error(result.error)
      return null
    }
    if (!target) window.history.replaceState(null, '', `${base}/novo?campeonato=${result.data.id}`)
    setBannerFile(null)
    return result.data
  }

  async function persist(source: ChampionshipDraft = draft, tickets: TicketingDraft = ticketDraft): Promise<PersistOutcome> {
    const validation = validateChampionshipDraft(source)
    if (!validation.ok) {
      toast.error(validation.error)
      return { ok: false, championship: null }
    }
    const championshipChanged = !championship || bannerFile !== null || !samePayload(source, championship)
    const ticketsChanged = championship !== null && !sameTicketing(tickets, ticketingDraftFrom(championship))
    if (ticketsChanged && tickets.enabled) {
      const issue = ticketingIssues(tickets, draftLastDay(source))[0]
      if (issue) {
        markAttempted('participation')
        toast.error(issue.message)
        return { ok: false, championship: null }
      }
    }
    if (championship && !championshipChanged && !ticketsChanged) return { ok: true, championship }

    const ticketsFirst =
      ticketsChanged &&
      championship !== null &&
      (!tickets.enabled ||
        (championship.participation_mode === 'paid' && ticketsFitEvent(tickets, eventLastDay(championship.starts_at, championship.ends_at))))

    let current = championship
    if (ticketsFirst && current) {
      const saved = await saveTicketing(current, tickets)
      if (!saved) return { ok: false, championship: null }
      current = saved
    }
    if (championshipChanged) {
      const saved = await saveChampionship(current, validation.payload)
      if (!saved) {
        if (current && current !== championship) {
          setChampionship(current)
          setTicketDraft(ticketingDraftFrom(current))
          return { ok: false, championship: current }
        }
        return { ok: false, championship: null }
      }
      current = saved
    }
    if (ticketsChanged && !ticketsFirst && current) {
      const saved = await saveTicketing(current, tickets)
      if (!saved) {
        setChampionship(current)
        setDraft(championshipDraftFrom(current))
        return { ok: false, championship: current }
      }
      current = saved
    }
    if (!current) return { ok: false, championship: null }
    adopt(current)
    return { ok: true, championship: current }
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
    if (!saved.ok) return
    setStep(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function advance() {
    const issues = stepIssues(currentStep.id, draft, championship, ticketDraft, season)
    if (issues.length > 0) {
      markAttempted(currentStep.id)
      toast.error(issues[0])
      return
    }
    await goTo(step + 1)
  }

  async function saveDraft() {
    const saved = await run('save', () => persist())
    if (saved.ok) toast.success('Rascunho salvo.')
  }

  async function changeParticipation(choice: ParticipationChoice) {
    if (!championship) return
    const previousDraft = draft
    const previousTickets = ticketDraft
    const nextDraft: ChampionshipDraft = { ...draft, participationMode: choice === 'free' ? 'free' : 'paid' }
    const keepsEdits = ticketingIssues(ticketDraft, draftLastDay(draft)).length === 0
    const baseTickets = keepsEdits ? ticketDraft : ticketingDraftFrom(championship)
    const nextTickets: TicketingDraft = { ...baseTickets, enabled: choice === 'paid_and_tickets' }
    setDraft(nextDraft)
    setTicketDraft(nextTickets)
    const outcome = await run('save', () => persist(nextDraft, nextTickets))
    if (outcome.ok) return
    const latest = outcome.championship
    setDraft({ ...previousDraft, participationMode: latest ? latest.participation_mode : previousDraft.participationMode })
    setTicketDraft(latest ? { ...previousTickets, enabled: ticketingEnabledOf(latest) } : previousTickets)
  }

  async function publish() {
    if (!championship) return
    const pending = pendingSteps(draft, championship, ticketDraft, season)
    if (pending.length > 0) {
      setAttempted(new Set(pending))
      toast.error('Ainda há pendências.', {
        description: WIZARD_STEPS.filter(item => pending.includes(item.id)).map(item => item.title).join(', '),
      })
      return
    }
    await run('publish', async () => {
      const saved = await persist()
      if (!saved.ok) return
      const result = await publishChampionshipAction(arenaId, saved.championship.id, saved.championship.revision)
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
  const states = stepStates(step, attempted, draft, championship, ticketDraft, season)
  const currentIssues = attempted.has(currentStep.id) ? stepIssues(currentStep.id, draft, championship, ticketDraft, season) : []
  const newLabel = season ? 'Nova etapa' : 'Novo campeonato'
  const participationChoice = participationChoiceOf(draft.participationMode, ticketDraft.enabled)

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1 text-xs font-medium text-arena-navy-800/50">
          <Link href={base} className="hover:text-arena-button hover:underline">
            Campeonatos
          </Link>
          {season && circuitHref && (
            <>
              <ChevronRight className="h-3 w-3" aria-hidden />
              <Link href={circuitHref} className="hover:text-arena-button hover:underline">
                {season.name}
              </Link>
            </>
          )}
          {championship && (
            <>
              <ChevronRight className="h-3 w-3" aria-hidden />
              <span>{championship.name}</span>
            </>
          )}
          <ChevronRight className="h-3 w-3" aria-hidden />
          <span aria-current="page" className="text-arena-navy-800/80">
            {championship ? 'Continuar cadastro' : newLabel}
          </span>
        </nav>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-3xl font-bold text-arena-navy-800">
              <Trophy className="h-7 w-7 text-arena-button" aria-hidden />
              {championship ? championship.name : newLabel}
            </h1>
            <p className="text-sm text-arena-navy-800/55">
              {championship ? <span className="font-mono">{championship.code}</span> : 'O código é gerado ao salvar'}
              {' · '}Arena: <strong>{catalog.arenaName}</strong>
              {dirty && <span className="ml-2 text-amber-600">· alterações não salvas</span>}
            </p>
          </div>
          <Button asChild variant="ghost" className="text-arena-navy-800/60">
            <Link href={circuitHref ?? base}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              {circuitHref ? 'Voltar para o circuito' : 'Voltar para a listagem'}
            </Link>
          </Button>
        </div>
        {championship?.blocked_at && <PlatformBlockNotice blockedAt={championship.blocked_at} reason={championship.blocked_reason} />}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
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
            {step === 0 && (
              <div className="space-y-8">
                {season && circuitHref && (
                  <CircuitStageFields
                    circuit={season}
                    circuitHref={circuitHref}
                    startsAt={draft.startsAt}
                    onStartsAt={startsAt => change({ startsAt })}
                    weightPercent={stageLink ? stageLink.weight_percent : stageWeight}
                    weightEditable={!championship}
                    onWeight={setStageWeight}
                    final={stageLink ? stageFinalDraftFrom(stageFinalFrom(stageLink)) : stageFinal}
                    onFinal={setStageFinal}
                    disabled={disabled}
                  />
                )}
                <BasicFields draft={draft} onChange={change} disabled={disabled} bannerFile={bannerFile} onBannerFile={setBannerFile} descriptionRequired />
              </div>
            )}
            {step === CATEGORIES_STEP && championship && (
              <Section title="Categorias" description="Cada categoria define esporte, divisão, composição, vagas e formato de disputa.">
                <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={adoptCategories} />
              </Section>
            )}
            {step === 2 && <ScheduleFields draft={draft} onChange={change} disabled={disabled} season={season} />}
            {step === PARTICIPATION_STEP && championship && (
              <div className="space-y-8">
                <ParticipationFields
                  draft={draft}
                  onChange={change}
                  mode={participationChoice}
                  onModeChange={choice => void changeParticipation(choice)}
                  disabled={disabled}
                />
                {championship.participation_mode === 'paid' && (
                  <Section
                    title="Valor por categoria"
                    description="A inscrição feita pelo atleta fica pendente até o pagamento online, com Pix ou cartão, ou no caixa da arena."
                  >
                    <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={adoptCategories} />
                  </Section>
                )}
                {ticketDraft.enabled && ticketingEnabledOf(championship) && (
                  <TicketingEditor
                    value={ticketDraft}
                    onChange={setTicketDraft}
                    fee={championship.ticketing?.fee ?? null}
                    lastEventDay={draftLastDay(draft) ?? eventLastDay(championship.starts_at, championship.ends_at)}
                    onlinePayment={Boolean(championship.ticketing?.online_payment)}
                    showIssues={attempted.has('participation')}
                    disabled={disabled}
                  />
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
                    <CategoryManager arenaId={arenaId} championship={championship} sports={catalog.sports} onChange={adoptCategories} />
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
                  {step === 0 && !championship ? (season ? 'Criar etapa e continuar' : 'Criar rascunho e continuar') : 'Continuar'}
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
