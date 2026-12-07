'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Camera, CameraOff, CheckCircle2, Loader2, RotateCcw, Search, ShieldCheck, Ticket, Users, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { arenaDataTable as t } from '@/lib/arena-data-table'
import { cn } from '@/lib/utils'
import { checkInCredentialAction, listCredentialsAction, undoCheckInAction, validateCredentialAction } from '../ticketing-actions'
import {
  checkInSucceeded,
  credentialChips,
  credentialDescription,
  credentialMatches,
  credentialResult,
  credentialSituation,
  entryProgress,
  type CredentialFilter,
  type CredentialResultView,
} from '../ticketing-view'
import type { Championship, CredentialList, CredentialListItem, CredentialLookup } from '../types'
import { KpiCard, PanelEmpty, SectionCard } from './panel-ui'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Tente novamente.'
const badge = 'inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold'
const REPEAT_WINDOW_MS = 2500
const SCAN_INTERVAL_MS = 350

type LoadedCredentials = { key: string; data: CredentialList | null; error: string | null }
type ScannerState = 'off' | 'starting' | 'reading' | 'unsupported' | 'denied'
type DetectedCode = { rawValue: string }
type QrDetector = { detect(source: HTMLVideoElement): Promise<DetectedCode[]> }
type QrDetectorClass = new (options: { formats: string[] }) => QrDetector

function detectorClass(): QrDetectorClass | null {
  if (typeof window === 'undefined') return null
  return (window as unknown as { BarcodeDetector?: QrDetectorClass }).BarcodeDetector ?? null
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => track.stop())
}

export function EntryPanel({ arenaId, championship }: { arenaId: string; championship: Pick<Championship, 'id' | 'status' | 'blocked_at'> }) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<CredentialFilter>('todas')
  const [version, setVersion] = useState(0)
  const [retry, setRetry] = useState(0)
  const [loaded, setLoaded] = useState<LoadedCredentials | null>(null)
  const [manualCode, setManualCode] = useState('')
  const [lookup, setLookup] = useState<CredentialLookup | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const busyRef = useRef<string | null>(null)
  const requestRef = useRef(0)
  const loadKey = `${championship.id}:${query}:${version}:${retry}`

  useEffect(() => {
    const next = search.trim()
    if (next === query) return
    const handle = window.setTimeout(() => setQuery(next), 300)
    return () => window.clearTimeout(handle)
  }, [search, query])

  useEffect(() => {
    const request = ++requestRef.current
    void listCredentialsAction(arenaId, { championshipId: championship.id, search: query || null })
      .catch(() => null)
      .then(result => {
        if (request !== requestRef.current) return
        setLoaded({
          key: loadKey,
          data: result?.success ? result.data : null,
          error: !result ? CONNECTION_ERROR : result.success ? null : result.error,
        })
      })
  }, [arenaId, championship.id, query, loadKey])

  const list = loaded?.data ?? null
  const stale = loaded?.key !== loadKey
  const entryOpen = list ? list.entry_open : (championship.status === 'published' || championship.status === 'in_progress') && !championship.blocked_at
  const searched = query.length > 0

  async function exclusive(key: string, task: () => Promise<void>) {
    if (busyRef.current) return
    busyRef.current = key
    setBusy(key)
    try {
      await task()
    } finally {
      busyRef.current = null
      setBusy(null)
    }
  }

  function refresh() {
    setVersion(current => current + 1)
  }

  function validate(raw: string) {
    const code = raw.trim()
    if (!code || !entryOpen) return
    void exclusive('validate', async () => {
      const result = await validateCredentialAction(arenaId, { championshipId: championship.id, code }).catch(() => null)
      if (!result) {
        toast.error(CONNECTION_ERROR)
        return
      }
      if (!result.success) {
        toast.error(result.error)
        return
      }
      setLookup(result.data)
      setManualCode('')
    })
  }

  function checkIn(code: string) {
    if (!entryOpen) return
    void exclusive(`checkin:${code}`, async () => {
      const result = await checkInCredentialAction(arenaId, { championshipId: championship.id, code }).catch(() => null)
      if (!result) {
        toast.error(CONNECTION_ERROR)
        return
      }
      if (!result.success) {
        toast.error(result.error)
        return
      }
      refresh()
      if (checkInSucceeded(result.data)) {
        toast.success(`Entrada liberada: ${result.data.name ?? 'portador'}`)
        setLookup(null)
        return
      }
      const view = credentialResult(result.data, entryOpen)
      toast.error(view.title)
      setLookup(result.data)
    })
  }

  function undo(item: CredentialListItem) {
    if (!entryOpen) return
    void exclusive(`undo:${item.credential_code}`, async () => {
      const result = await undoCheckInAction(arenaId, { championshipId: championship.id, code: item.credential_code }).catch(() => null)
      if (!result) {
        toast.error(CONNECTION_ERROR)
        return
      }
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success('Entrada desfeita.')
      setLookup(current => (current?.credential_code === item.credential_code ? null : current))
      refresh()
    })
  }

  if (!loaded) {
    return (
      <Card className="rounded-xl border border-slate-100 bg-white shadow-sm">
        <div className="flex items-center justify-center gap-2 py-14 text-sm text-arena-navy-800/50" role="status">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando lista de acesso…
        </div>
      </Card>
    )
  }

  if (!list) {
    return (
      <Card className="rounded-xl border border-slate-100 bg-white p-5 shadow-sm">
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{loaded.error}</span>
          <Button type="button" variant="outline" size="sm" className="bg-white" disabled={stale} onClick={() => setRetry(current => current + 1)}>
            Tentar novamente
          </Button>
        </div>
      </Card>
    )
  }

  if (!searched && list.total === 0) {
    return (
      <Card className="rounded-xl border border-slate-100 bg-white shadow-sm">
        <PanelEmpty
          icon={Ticket}
          title="Nenhum ingresso emitido ainda"
          text="Os ingressos com QR Code aparecem aqui conforme as inscrições são confirmadas e os ingressos são pagos."
        />
      </Card>
    )
  }

  const progress = entryProgress(list.summary)
  const rows = list.items.filter(item => credentialMatches(item, filter))
  const view = lookup ? credentialResult(lookup, entryOpen) : null

  return (
    <div className="space-y-6">
      <div className={cn('grid grid-cols-2 gap-3', list.tickets_for_registrants ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        <KpiCard label="Entradas validadas" value={progress.value} detail={progress.detail} icon={CheckCircle2} />
        {list.tickets_for_registrants && <KpiCard label="Atletas" value={list.summary.registrants} detail="Ingressos de inscritos" icon={Users} />}
        <KpiCard label="Ingressos vendidos" value={list.summary.tickets} icon={Ticket} />
        <KpiCard label="Não liberados" value={list.summary.payment_pending} detail="Pagamento ou aprovação pendente" icon={AlertTriangle} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        <SectionCard title="Validar entrada" description="Leia o QR Code do ingresso. Cada QR vale para uma única entrada.">
          <div className="space-y-4">
            <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-arena-navy-800/65">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Ambiente autenticado: só a equipe com acesso a esta arena valida entradas, e cada leitura fica registrada com o seu usuário.
            </p>
            {!entryOpen && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                A Entrada só funciona com o campeonato publicado ou em andamento. A lista de acesso fica disponível só para consulta.
              </p>
            )}
            {entryOpen && <QrScanner onRead={validate} />}
            <form
              className="flex gap-2"
              onSubmit={event => {
                event.preventDefault()
                validate(manualCode)
              }}
            >
              <Input
                value={manualCode}
                onChange={event => setManualCode(event.target.value)}
                placeholder="Ou digite o código"
                aria-label="Código do ingresso"
                maxLength={200}
                disabled={!entryOpen}
                className="h-11 font-mono uppercase placeholder:font-sans placeholder:normal-case"
              />
              <Button type="submit" variant="outline" className="h-11" disabled={!entryOpen || !manualCode.trim() || busy !== null}>
                {busy === 'validate' && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                Validar
              </Button>
            </form>
            {lookup && view && (
              <CredentialResultCard
                view={view}
                code={lookup.credential_code}
                confirming={busy === `checkin:${lookup.credential_code}`}
                disabled={busy !== null}
                onConfirm={() => lookup.credential_code && checkIn(lookup.credential_code)}
              />
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Lista de acesso"
          actions={
            <div className="relative w-full sm:w-56">
              <Input
                placeholder="Nome ou código"
                aria-label="Buscar na lista de acesso"
                value={search}
                maxLength={120}
                onChange={event => setSearch(event.target.value)}
                className="h-9 border-slate-300 pr-9"
              />
              <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap gap-2">
            {credentialChips(list, searched).map(chip => (
              <button
                key={chip.value}
                type="button"
                aria-pressed={filter === chip.value}
                onClick={() => setFilter(chip.value)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-semibold',
                  filter === chip.value ? 'border-arena-navy-800 bg-arena-navy-800 text-white' : 'border-slate-200 text-arena-navy-800/60 hover:bg-slate-50',
                )}
              >
                {chip.label} <span className="opacity-60">{chip.count}</span>
              </button>
            ))}
          </div>
          {loaded.error && (
            <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{loaded.error}</span>
              <Button type="button" variant="outline" size="sm" className="bg-white" disabled={stale} onClick={() => setRetry(current => current + 1)}>
                Tentar novamente
              </Button>
            </div>
          )}
          <div aria-busy={stale} className={cn('max-h-[560px] overflow-auto transition-opacity', stale && 'opacity-60')}>
            <table className={t.table}>
              <thead className="sticky top-0 bg-white">
                <tr className={t.theadRow}>
                  <th className={t.th}>Portador</th>
                  <th className={cn(t.th, 'hidden sm:table-cell')}>Ingresso</th>
                  <th className={t.th}>Situação</th>
                  <th className={t.thRight}>Ação</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className={t.emptyCell}>
                      Ninguém com esses filtros.
                    </td>
                  </tr>
                ) : (
                  rows.map(item => (
                    <AccessRow
                      key={item.credential_code}
                      item={item}
                      entryOpen={entryOpen}
                      busy={busy}
                      onCheckIn={() => checkIn(item.credential_code)}
                      onUndo={() => undo(item)}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
          {list.total > list.items.length && (
            <p className="mt-3 text-xs text-arena-navy-800/55">
              Mostrando {list.items.length} de {list.total}. Use a busca para encontrar um portador.
            </p>
          )}
        </SectionCard>
      </div>
    </div>
  )
}

function AccessRow({
  item,
  entryOpen,
  busy,
  onCheckIn,
  onUndo,
}: {
  item: CredentialListItem
  entryOpen: boolean
  busy: string | null
  onCheckIn: () => void
  onUndo: () => void
}) {
  const situation = credentialSituation(item)
  const athlete = item.kind === 'registrant'
  const kindLabel = (
    <>
      <span className={cn(badge, athlete ? 'bg-teal-50 text-teal-700' : 'bg-orange-50 text-orange-700')}>{athlete ? 'Atleta' : 'Ingresso'}</span>
      <span className="ml-2 text-arena-navy-800/55">{credentialDescription(item)}</span>
    </>
  )
  return (
    <tr className={t.tbodyRow}>
      <td className={cn(t.td, 'py-3')}>
        <p className="font-semibold">{item.name}</p>
        <p className="font-mono text-[11px] text-arena-navy-800/45">{item.credential_code}</p>
        <p className="mt-1 text-xs sm:hidden">{kindLabel}</p>
      </td>
      <td className={cn(t.td, 'hidden py-3 text-xs sm:table-cell')}>{kindLabel}</td>
      <td className={cn(t.td, 'py-3 text-xs')}>
        <span className={situation.className}>{situation.text}</span>
        {item.checked_in_at && item.checked_in_by_name && <span className="block text-arena-navy-800/45">por {item.checked_in_by_name}</span>}
      </td>
      <td className={cn(t.tdRight, 'py-3')}>
        {entryOpen && item.checked_in_at ? (
          <Button type="button" size="sm" variant="ghost" disabled={busy !== null} onClick={onUndo}>
            {busy === `undo:${item.credential_code}` ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="mr-1 h-3.5 w-3.5" />}
            Desfazer
          </Button>
        ) : entryOpen && item.state === 'valid' ? (
          <Button type="button" size="sm" variant="outline" disabled={busy !== null} onClick={onCheckIn}>
            {busy === `checkin:${item.credential_code}` && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
            Liberar
          </Button>
        ) : null}
      </td>
    </tr>
  )
}

function CredentialResultCard({
  view,
  code,
  confirming,
  disabled,
  onConfirm,
}: {
  view: CredentialResultView
  code: string | null
  confirming: boolean
  disabled: boolean
  onConfirm: () => void
}) {
  if (view.tone === 'success') {
    return (
      <div className="space-y-3 rounded-xl border-2 border-emerald-400 bg-emerald-50 p-4" role="status">
        <p className="flex items-center gap-2 font-heading text-lg font-black text-emerald-800">
          <CheckCircle2 className="h-6 w-6" /> {view.title}
        </p>
        <p className="text-sm text-emerald-900">
          {view.text}
          {code && <span className="block font-mono text-xs opacity-70">{code}</span>}
        </p>
        {view.canConfirm && (
          <Button type="button" className="h-12 w-full bg-emerald-600 text-base font-bold text-white hover:bg-emerald-700" disabled={disabled} onClick={onConfirm}>
            {confirming && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
            Confirmar entrada
          </Button>
        )}
      </div>
    )
  }
  const warning = view.tone === 'warning'
  return (
    <div className={cn('rounded-xl border-2 p-4', warning ? 'border-amber-400 bg-amber-50' : 'border-red-400 bg-red-50')} role="alert">
      <p className={cn('flex items-center gap-2 font-heading text-lg font-black', warning ? 'text-amber-800' : 'text-red-700')}>
        {warning ? <AlertTriangle className="h-6 w-6" /> : <XCircle className="h-6 w-6" />} {view.title}
      </p>
      <p className={cn('mt-1 text-sm', warning ? 'text-amber-900' : 'text-red-800')}>{view.text}</p>
    </div>
  )
}

function QrScanner({ onRead }: { onRead: (value: string) => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const sessionRef = useRef(0)
  const lastReadRef = useRef<{ value: string; at: number } | null>(null)
  const onReadRef = useRef(onRead)
  const [state, setState] = useState<ScannerState>('off')

  useEffect(() => {
    onReadRef.current = onRead
  }, [onRead])

  useEffect(
    () => () => {
      sessionRef.current += 1
      stopStream(streamRef.current)
      streamRef.current = null
    },
    [],
  )

  useEffect(() => {
    if (state !== 'reading') return
    const Detector = detectorClass()
    const video = videoRef.current
    if (!Detector || !video) return
    const detector = new Detector({ formats: ['qr_code'] })
    let detecting = false
    const handle = window.setInterval(async () => {
      if (detecting || video.readyState < 2) return
      detecting = true
      try {
        const [code] = await detector.detect(video)
        const value = code?.rawValue?.trim()
        if (!value) return
        const now = Date.now()
        const last = lastReadRef.current
        if (last && last.value === value && now - last.at < REPEAT_WINDOW_MS) return
        lastReadRef.current = { value, at: now }
        onReadRef.current(value)
      } catch {
        return
      } finally {
        detecting = false
      }
    }, SCAN_INTERVAL_MS)
    return () => window.clearInterval(handle)
  }, [state])

  function stop() {
    sessionRef.current += 1
    stopStream(streamRef.current)
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setState('off')
  }

  async function start() {
    if (!detectorClass() || !navigator.mediaDevices?.getUserMedia) {
      setState('unsupported')
      return
    }
    const session = ++sessionRef.current
    setState('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      if (session !== sessionRef.current) {
        stopStream(stream)
        return
      }
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play()
      }
      if (session === sessionRef.current) setState('reading')
    } catch {
      if (session !== sessionRef.current) return
      stopStream(streamRef.current)
      streamRef.current = null
      setState('denied')
    }
  }

  const active = state === 'reading' || state === 'starting'

  return (
    <div className="space-y-2">
      <div className={cn('relative overflow-hidden rounded-xl bg-arena-navy-950', active ? 'aspect-square max-h-72' : 'hidden')}>
        <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
        <div className="pointer-events-none absolute inset-8 rounded-xl border-2 border-dashed border-white/70" aria-hidden />
      </div>
      {active ? (
        <Button type="button" variant="outline" className="w-full" onClick={stop}>
          <CameraOff className="mr-1 h-4 w-4" /> Desligar câmera
        </Button>
      ) : (
        <Button type="button" className="h-12 w-full bg-arena-navy-800 text-white hover:bg-arena-navy-700" onClick={() => void start()}>
          <Camera className="mr-2 h-5 w-5" /> Ler QR Code com a câmera
        </Button>
      )}
      {state === 'unsupported' && (
        <p className="text-xs text-amber-700">Este navegador não lê QR Code pela câmera. Use o leitor do celular (Chrome no Android) ou digite o código abaixo.</p>
      )}
      {state === 'denied' && <p className="text-xs text-red-600">Sem permissão para a câmera. Libere o acesso no navegador ou digite o código.</p>}
    </div>
  )
}
