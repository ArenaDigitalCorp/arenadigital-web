'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Download, Loader2, Shuffle, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { discardDrawAction, generateDrawAction, getCategoryCompetitionAction, reopenResultAction } from '../actions'
import { TIEBREAKER_LABEL, describeScoring, leagueLegs } from '../bracket/rules'
import { DRAW_STATUS_LABEL, competitionCsv, competitionCsvFileName, groupTitle, isDecided, matchPhaseLabel } from '../competition'
import { formatLabel } from '../labels'
import { categorySearchOrder, findCategoryWithMatch, linkedMatchId } from '../match-link'
import type { ActionFailure, CategoryCompetition, Championship, CompetitionMatch, CompetitionWriteResult } from '../types'
import { activeCategories } from './CategoryManager'
import { MatchResultDialog, ReasonDialog } from './CompetitionDialogs'
import { EventsList, GroupBlock, KnockoutBracket, MatchCard, Podium, StandingsTable, type MatchActions } from './CompetitionViews'
import { Field, Section, selectClass } from './form'

export type CompetitionView = 'chaves' | 'resultados' | 'resultado-geral'

type Loaded = { categoryId: string; competition: CategoryCompetition | null; error: string | null; warnings: string[] }

const DRAW_EDIT_STATUSES = new Set(['published', 'in_progress'])
const RESULT_EDIT_STATUSES = new Set(['published', 'in_progress'])

async function loadCompetition(arenaId: string, categoryId: string): Promise<Loaded> {
  const result = await getCategoryCompetitionAction(arenaId, categoryId)
  return result.success
    ? { categoryId, competition: result.data, error: null, warnings: [] }
    : { categoryId, competition: null, error: result.error, warnings: [] }
}

function downloadCsv(competition: CategoryCompetition) {
  const blob = new Blob([competitionCsv(competition)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = competitionCsvFileName(competition)
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function CompetitionPanel({
  arenaId,
  championship,
  view,
  categoryId,
  onCategoryChange,
  onChampionshipChanged,
}: {
  arenaId: string
  championship: Championship
  view: CompetitionView
  categoryId: string | null
  onCategoryChange: (categoryId: string) => void
  onChampionshipChanged: () => void
}) {
  const categories = activeCategories(championship)
  const selectedId = categories.some(category => category.id === categoryId) ? categoryId : (categories[0]?.id ?? null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [recording, setRecording] = useState<CompetitionMatch | null>(null)
  const [reopening, setReopening] = useState<CompetitionMatch | null>(null)
  const [confirming, setConfirming] = useState<'regenerate' | 'discard' | null>(null)
  const requestRef = useRef(0)
  const linkSearchRef = useRef<AbortController | null>(null)
  const focusMatchRef = useRef<string | null>(null)

  function fetchCompetition(id: string) {
    const request = ++requestRef.current
    void loadCompetition(arenaId, id).then(next => {
      if (request === requestRef.current) setLoaded(next)
    })
  }

  useEffect(() => {
    if (!selectedId) return
    const request = ++requestRef.current
    void loadCompetition(arenaId, selectedId).then(next => {
      if (request === requestRef.current) setLoaded(next)
    })
  }, [arenaId, selectedId, championship.status])

  const openLinkedMatch = useEffectEvent((matchId: string, signal: AbortSignal) => {
    if (!selectedId) return
    const startedIn = selectedId
    const hits = new Map<string, Loaded>()
    const order = categorySearchOrder(categories, startedIn)
    void findCategoryWithMatch(
      order,
      async id => {
        const next = await loadCompetition(arenaId, id)
        if (!next.competition?.matches.some(match => match.id === matchId)) return false
        hits.set(id, next)
        return true
      },
      signal,
    ).then(foundId => {
      const found = foundId ? hits.get(foundId) : undefined
      if (signal.aborted || !foundId || !found) return
      requestRef.current++
      setLoaded(found)
      focusMatchRef.current = matchId
      setHighlightId(matchId)
      if (foundId !== startedIn) onCategoryChange(foundId)
    })
  })

  useEffect(() => {
    const matchId = view === 'resultado-geral' ? null : linkedMatchId(window.location.hash)
    if (!matchId) return
    const controller = new AbortController()
    linkSearchRef.current = controller
    openLinkedMatch(matchId, controller.signal)
    return () => controller.abort()
  }, [view])

  useEffect(() => {
    if (!highlightId) return
    const frame = requestAnimationFrame(() => {
      const card = document.getElementById(`match-${highlightId}`)
      if (!card) return
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      card.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' })
      if (focusMatchRef.current === highlightId) card.focus({ preventScroll: true })
      focusMatchRef.current = null
    })
    return () => cancelAnimationFrame(frame)
  }, [highlightId])

  function stopLinkSearch() {
    linkSearchRef.current?.abort()
    focusMatchRef.current = null
  }

  function openConfirm(kind: 'regenerate' | 'discard') {
    stopLinkSearch()
    setConfirming(kind)
  }

  function selectCategory(id: string) {
    stopLinkSearch()
    setHighlightId(null)
    onCategoryChange(id)
  }

  function retry() {
    stopLinkSearch()
    if (selectedId) fetchCompetition(selectedId)
  }

  const current = loaded && loaded.categoryId === selectedId ? loaded : null
  const competition = current?.competition ?? null

  function applyWrite(data: CompetitionWriteResult, warnings: string[] = []) {
    requestRef.current++
    setLoaded({ categoryId: data.category.id, competition: data, error: null, warnings })
    setHighlightId(null)
    onChampionshipChanged()
  }

  function handleFailure(failure: ActionFailure): boolean {
    if (failure.code === 'stale') {
      toast.error('Esta categoria mudou desde que você abriu a tela. Os dados foram atualizados; confira e tente de novo.')
      if (selectedId) fetchCompetition(selectedId)
      return true
    }
    toast.error(failure.error)
    if (failure.blockingMatchId) {
      setHighlightId(failure.blockingMatchId)
      return true
    }
    return false
  }

  async function generate(): Promise<boolean> {
    if (!competition) return false
    stopLinkSearch()
    setGenerating(true)
    const result = await generateDrawAction(arenaId, {
      categoryId: competition.category.id,
      expectedRevision: competition.category.revision,
      operationId: crypto.randomUUID(),
    })
    setGenerating(false)
    if (!result.success) return handleFailure(result)
    toast.success(competition.category.draw_status === 'pending' ? 'Chave gerada.' : 'Chave gerada novamente.')
    applyWrite(result.data.competition, result.data.warnings)
    return true
  }

  async function discard(reason: string | null): Promise<boolean> {
    if (!competition) return false
    const result = await discardDrawAction(arenaId, {
      categoryId: competition.category.id,
      expectedRevision: competition.category.revision,
      operationId: crypto.randomUUID(),
      reason,
    })
    if (!result.success) return handleFailure(result)
    toast.success('Chave descartada. As inscrições da categoria foram liberadas para edição.')
    applyWrite(result.data)
    return true
  }

  async function reopen(reason: string | null): Promise<boolean> {
    if (!competition || !reopening) return false
    const result = await reopenResultAction(arenaId, {
      categoryId: competition.category.id,
      matchId: reopening.id,
      expectedRevision: reopening.revision,
      operationId: crypto.randomUUID(),
      reason: reason ?? '',
    })
    if (!result.success) return handleFailure(result)
    toast.success('Resultado reaberto.')
    applyWrite(result.data)
    return true
  }

  if (!categories.length) {
    return <p className="text-sm text-arena-navy-800/60">Cadastre categorias para gerar chaves e lançar resultados.</p>
  }

  const status = championship.status
  const canDraw = Boolean(competition?.can_manage) && DRAW_EDIT_STATUSES.has(status)
  const actions: MatchActions = {
    canRecord: Boolean(competition?.can_manage) && RESULT_EDIT_STATUSES.has(status),
    onRecord: match => {
      stopLinkSearch()
      setHighlightId(null)
      setRecording(match)
    },
    onReopen: match => {
      stopLinkSearch()
      setHighlightId(null)
      setReopening(match)
    },
  }
  const hasDraw = Boolean(competition && competition.category.draw_status !== 'pending')
  const hasResults = Boolean(competition?.matches.some(isDecided))

  return (
    <div className="space-y-8">
      {status === 'finished' && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Campeonato encerrado: os resultados estão publicados como finais. Para corrigir um resultado, use Reabrir em Mais ações.
        </p>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Field label="Categoria" htmlFor="competition-category" className="w-full max-w-sm">
          <select id="competition-category" className={selectClass} value={selectedId ?? ''} onChange={event => selectCategory(event.target.value)}>
            {categories.map(category => (
              <option key={category.id} value={category.id}>
                {category.name} · {DRAW_STATUS_LABEL[category.draw_status as keyof typeof DRAW_STATUS_LABEL] ?? category.draw_status}
              </option>
            ))}
          </select>
        </Field>
        {competition && view === 'chaves' && (
          <div className="flex flex-wrap items-center gap-2">
            {hasDraw && (
              <Button type="button" variant="outline" className="h-10" onClick={() => downloadCsv(competition)}>
                <Download className="mr-2 h-4 w-4" />
                Baixar chave (CSV)
              </Button>
            )}
            {canDraw && hasDraw && !hasResults && (
              <>
                <Button type="button" variant="outline" className="h-10" disabled={generating} onClick={() => openConfirm('regenerate')}>
                  <Shuffle className="mr-2 h-4 w-4" />
                  Gerar novamente
                </Button>
                <Button type="button" variant="outline" className="h-10 text-red-700 hover:text-red-800" onClick={() => openConfirm('discard')}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Descartar chave
                </Button>
              </>
            )}
            {canDraw && !hasDraw && (
              <Button type="button" className="h-10 bg-arena-button font-semibold text-white hover:bg-arena-button-hover" disabled={generating} onClick={() => void generate()}>
                {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Shuffle className="mr-2 h-4 w-4" />}
                Gerar chave
              </Button>
            )}
          </div>
        )}
      </div>

      {!current && (
        <div className="flex items-center gap-2 text-sm text-arena-navy-800/60">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando categoria…
        </div>
      )}
      {current?.error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50/60 p-4 text-sm text-red-800">
          <span>{current.error}</span>
          <Button type="button" variant="outline" size="sm" onClick={retry}>
            Tentar de novo
          </Button>
        </div>
      )}

      {competition && (
        <>
          {current && current.warnings.length > 0 && (
            <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-800">
              {current.warnings.map(warning => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
          {view === 'chaves' && <DrawView competition={competition} highlightId={highlightId} actions={actions} canDraw={canDraw} />}
          {view === 'resultados' && <ResultsView competition={competition} highlightId={highlightId} actions={actions} />}
          {view === 'resultado-geral' && <OverallView competition={competition} />}

          <MatchResultDialog
            arenaId={arenaId}
            competition={competition}
            match={recording}
            onOpenChange={open => !open && setRecording(null)}
            onSaved={data => applyWrite(data)}
            onFailed={handleFailure}
          />
          <ReasonDialog
            open={reopening !== null}
            onOpenChange={open => !open && setReopening(null)}
            title="Reabrir resultado"
            description={reopening ? `Jogo ${reopening.number} · ${matchPhaseLabel(reopening, competition.matches)}. A partida volta a aguardar resultado.` : undefined}
            reasonLabel="Motivo da reabertura"
            placeholder="Ex.: resultado lançado na partida errada"
            reasonMode="required"
            confirmLabel="Reabrir resultado"
            destructive
            onConfirm={reopen}
          />
          <ReasonDialog
            open={confirming === 'regenerate'}
            onOpenChange={open => !open && setConfirming(null)}
            title="Gerar a chave novamente?"
            description="A chave atual será substituída por um novo sorteio. Isso só é possível enquanto nenhuma partida tiver resultado."
            reasonMode="none"
            confirmLabel="Gerar novamente"
            onConfirm={generate}
          />
          <ReasonDialog
            open={confirming === 'discard'}
            onOpenChange={open => !open && setConfirming(null)}
            title="Descartar a chave?"
            description="As partidas desta categoria serão removidas e a categoria volta a aceitar edição e inscrições."
            reasonLabel="Motivo"
            reasonMode="optional"
            confirmLabel="Descartar chave"
            destructive
            onConfirm={discard}
          />
        </>
      )}
    </div>
  )
}

function RulesSummary({ competition }: { competition: CategoryCompetition }) {
  const rules = competition.category.rules
  return (
    <dl className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-sm sm:grid-cols-3">
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">Formato</dt>
        <dd className="mt-0.5 text-arena-navy-800">{formatLabel(competition.category.format, leagueLegs(competition.category.rules))}</dd>
      </div>
      {rules && (
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">Placar</dt>
          <dd className="mt-0.5 text-arena-navy-800">{describeScoring(rules)}</dd>
        </div>
      )}
      {rules && (competition.category.format === 'round_robin' || competition.category.format === 'groups_knockout') && (
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">Desempate</dt>
          <dd className="mt-0.5 text-arena-navy-800">{rules.tiebreakers.map(item => TIEBREAKER_LABEL[item]).join(', ')}</dd>
        </div>
      )}
    </dl>
  )
}

function DrawView({
  competition,
  highlightId,
  actions,
  canDraw,
}: {
  competition: CategoryCompetition
  highlightId: string | null
  actions: MatchActions
  canDraw: boolean
}) {
  if (competition.category.draw_status === 'pending') {
    return (
      <div className="space-y-6">
        <RulesSummary competition={competition} />
        <div className="rounded-lg border border-dashed border-slate-200 p-6 text-sm text-arena-navy-800/70">
          <p className="font-semibold text-arena-navy-800">Esta categoria ainda não tem chave.</p>
          <p className="mt-1">
            {competition.entries.length} inscrição{competition.entries.length === 1 ? '' : 'ões'} confirmada{competition.entries.length === 1 ? '' : 's'}.{' '}
            {canDraw
              ? 'Ao gerar a chave, a categoria deixa de aceitar inscrições, edição e cancelamentos até a chave ser descartada.'
              : 'A chave pode ser gerada quando o campeonato estiver publicado.'}
          </p>
        </div>
      </div>
    )
  }
  const knockout = competition.matches.some(match => match.stage === 'knockout')
  return (
    <div className="space-y-8">
      <RulesSummary competition={competition} />
      {competition.groups.length > 0 && (
        <Section title={competition.category.format === 'round_robin' ? 'Classificação' : 'Fase de grupos'}>
          <div className="space-y-6">
            {competition.groups.map(group => (
              <GroupBlock key={group.id} competition={competition} group={group} highlightId={highlightId} actions={actions} />
            ))}
          </div>
        </Section>
      )}
      {knockout && (
        <Section title="Mata-mata">
          <KnockoutBracket competition={competition} highlightId={highlightId} actions={actions} />
        </Section>
      )}
    </div>
  )
}

function ResultsView({ competition, highlightId, actions }: { competition: CategoryCompetition; highlightId: string | null; actions: MatchActions }) {
  if (competition.category.draw_status === 'pending') {
    return <p className="text-sm text-arena-navy-800/60">Gere a chave desta categoria na aba Chaves para lançar resultados.</p>
  }
  const playable = [...competition.matches].filter(match => match.status !== 'bye').sort((first, second) => first.number - second.number)
  const pending = playable.filter(match => match.status === 'ready')
  const decided = playable.filter(isDecided)
  const waiting = playable.filter(match => match.status === 'waiting')
  return (
    <div className="space-y-10">
      <MatchList title="Aguardando resultado" empty="Nenhuma partida pronta para lançar." matches={pending} competition={competition} highlightId={highlightId} actions={actions} />
      <MatchList title="Encerradas" empty="Nenhum resultado lançado ainda." matches={decided} competition={competition} highlightId={highlightId} actions={actions} />
      {waiting.length > 0 && (
        <MatchList
          title="Próximas"
          description="Dependem de resultados anteriores."
          empty=""
          matches={waiting}
          competition={competition}
          highlightId={highlightId}
          actions={actions}
        />
      )}
      <Section title="Histórico" description="Gerações, correções e reaberturas desta categoria.">
        <EventsList competition={competition} />
      </Section>
    </div>
  )
}

function MatchList({
  title,
  description,
  empty,
  matches,
  competition,
  highlightId,
  actions,
}: {
  title: string
  description?: string
  empty: string
  matches: CompetitionMatch[]
  competition: CategoryCompetition
  highlightId: string | null
  actions: MatchActions
}) {
  return (
    <Section title={`${title} (${matches.length})`} description={description}>
      {matches.length === 0 ? (
        <p className="text-sm text-arena-navy-800/60">{empty}</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {matches.map(match => (
            <MatchCard key={match.id} competition={competition} match={match} highlighted={highlightId === match.id} actions={actions} showPhase />
          ))}
        </div>
      )}
    </Section>
  )
}

function OverallView({ competition }: { competition: CategoryCompetition }) {
  if (competition.category.draw_status === 'pending') {
    return <p className="text-sm text-arena-navy-800/60">O resultado geral aparece depois que a chave for gerada e as partidas forem jogadas.</p>
  }
  const total = competition.matches.filter(match => match.status !== 'bye').length
  const done = competition.matches.filter(isDecided).length
  return (
    <div className="space-y-10">
      <Section title="Pódio" description={`${done} de ${total} partidas com resultado.`}>
        <Podium competition={competition} />
      </Section>
      {competition.groups.length > 0 && (
        <Section title={competition.category.format === 'round_robin' ? 'Classificação final' : 'Classificação dos grupos'}>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {competition.groups.map(group => (
              <div key={group.id} className="min-w-0 space-y-3 rounded-lg border border-slate-200 p-4">
                <h3 className="text-base font-bold text-arena-navy-800">{groupTitle(competition, group)}</h3>
                <StandingsTable group={group} />
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  )
}
