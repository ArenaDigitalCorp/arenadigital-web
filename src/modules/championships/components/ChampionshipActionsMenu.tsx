'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Archive,
  CircleCheck,
  CircleX,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  LockOpen,
  Pencil,
  RotateCcw,
  Settings2,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { StandardModal } from '@/components/ui/standard-modal'
import { championshipPath } from '@/modules/athlete-events/paths'
import {
  changeChampionshipLifecycleAction,
  deleteChampionshipDraftAction,
  duplicateChampionshipAction,
  getChampionshipAction,
  publishChampionshipAction,
} from '../actions'
import { reloadedFailureMessage } from '../errors'
import {
  DELETE_BLOCKED,
  DUPLICATED_NOTE,
  REGISTRATIONS_TOAST,
  REVERT_BLOCKED,
  confirmCopy,
  duplicatedToast,
  menuItems,
  type ConfirmKind,
  type MenuSubject,
} from '../lifecycle'
import { isPaidOnline, refundableAmount } from '../payments'
import { canPublish, publishChecklist } from '../readiness'
import type { ActionFailure, Championship } from '../types'
import { CancelChampionshipForm } from './ChampionshipSettings'
import { ConfirmDialog } from './ConfirmDialog'

export type ActionsSubject = MenuSubject & {
  id: string
  code: string
  name: string
  revision: number
  blocked_reason: string | null
}

type Pending = { kind: ConfirmKind | 'cancel'; championship: Championship } | null

const itemClass = 'cursor-pointer'
const dangerClass = 'cursor-pointer text-red-600 focus:text-red-700'

export function ChampionshipActionsMenu({
  arenaId,
  item,
  includeManage = true,
  trigger,
  onOpenTab,
  onChanged,
  onDeleted,
}: {
  arenaId: string
  item: ActionsSubject
  includeManage?: boolean
  trigger?: ReactNode
  onOpenTab?: (tab: 'configuracoes' | 'inscricoes') => void
  onChanged?: (championship: Championship | null) => void
  onDeleted?: () => void
}) {
  const router = useRouter()
  const base = `/dashboard/campeonatos/${arenaId}`
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<Pending>(null)
  const items = menuItems(item, { includeManage })
  const draft = item.status === 'draft'
  const editHref = draft ? `${base}/novo?campeonato=${item.id}` : `${base}/${item.id}?aba=configuracoes`
  const reviewHref = `${base}/novo?campeonato=${item.id}&passo=revisao`

  function changed(championship: Championship | null) {
    if (onChanged) onChanged(championship)
    else router.refresh()
  }

  function failed(result: ActionFailure) {
    toast.error(reloadedFailureMessage(result))
    if (result.code === 'stale') changed(null)
  }

  async function load(): Promise<Championship | null> {
    setLoading(true)
    const result = await getChampionshipAction(arenaId, item.id)
    setLoading(false)
    if (!result.success) {
      toast.error(result.error)
      return null
    }
    return result.data
  }

  async function startPublish() {
    if (item.blocked_at) {
      toast.error('Publicação bloqueada pela plataforma.', { description: item.blocked_reason ?? undefined })
      return
    }
    const championship = await load()
    if (!championship) return
    if (!canPublish(championship)) {
      const missing = publishChecklist(championship).filter(entry => entry.blocking && !entry.ok)
      toast.error('Ainda há pendências no cadastro.', {
        description: missing.map(entry => entry.label).join(', '),
        action: { label: 'Revisar', onClick: () => router.push(reviewHref) },
      })
      return
    }
    setPending({ kind: 'publish', championship })
  }

  async function start(kind: ConfirmKind | 'cancel') {
    const championship = await load()
    if (!championship) return
    if (kind === 'revert' && championship.registrations.length > 0) {
      toast.error(REVERT_BLOCKED)
      return
    }
    if (kind === 'delete' && championship.registrations.length > 0) {
      toast.error(DELETE_BLOCKED.title, { description: DELETE_BLOCKED.description })
      return
    }
    setPending({ kind, championship })
  }

  async function toggleRegistrations(action: 'close' | 'reopen') {
    setLoading(true)
    const result = await changeChampionshipLifecycleAction(arenaId, {
      championshipId: item.id,
      expectedRevision: item.revision,
      action: action === 'close' ? 'close_registrations' : 'reopen_registrations',
    })
    setLoading(false)
    if (!result.success) return failed(result)
    toast.success(REGISTRATIONS_TOAST[action])
    changed(result.data)
  }

  async function duplicate() {
    setLoading(true)
    const result = await duplicateChampionshipAction(arenaId, { championshipId: item.id })
    setLoading(false)
    if (!result.success) return failed(result)
    toast.success(duplicatedToast(result.data.code), { description: DUPLICATED_NOTE })
    router.push(`${base}/novo?campeonato=${result.data.id}`)
  }

  async function confirm() {
    if (!pending || pending.kind === 'cancel') return
    const { kind, championship } = pending
    const copy = confirmCopy(kind, championship)
    const target = { championshipId: championship.id, expectedRevision: championship.revision }
    setBusy(true)
    if (kind === 'delete') {
      const result = await deleteChampionshipDraftAction(arenaId, target)
      setBusy(false)
      if (!result.success) return failed(result)
      setPending(null)
      toast.success(copy.success)
      if (onDeleted) onDeleted()
      else router.refresh()
      return
    }
    const result =
      kind === 'publish'
        ? await publishChampionshipAction(arenaId, championship.id, championship.revision)
        : await changeChampionshipLifecycleAction(arenaId, { ...target, action: kind })
    setBusy(false)
    if (!result.success) return failed(result)
    setPending(null)
    if (kind === 'publish') {
      toast.success(copy.success, {
        action: { label: 'Abrir', onClick: () => window.open(championshipPath(championship.id), '_blank', 'noopener,noreferrer') },
      })
    } else {
      toast.success(copy.success)
    }
    changed(result.data)
  }

  const cancelling = pending?.kind === 'cancel' ? pending.championship : null
  const active = cancelling?.registrations.filter(registration => registration.status === 'confirmed' || registration.status === 'pending_payment') ?? []
  const paid = active.filter(registration => registration.payment_status === 'paid')
  const confirming = pending && pending.kind !== 'cancel' ? confirmCopy(pending.kind, pending.championship) : null
  const hasLifecycle = items.publish || items.registrations || items.finish || items.revert || items.reopen || items.archive || items.cancel || items.deleteDraft

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild disabled={loading}>
          {trigger ?? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={loading}
              className="h-8 w-8 rounded-md bg-slate-100 text-arena-navy-800/70 hover:bg-slate-200"
              aria-label={`Editar ou mais ações de ${item.name}`}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
            </Button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="truncate text-xs font-normal text-arena-navy-800/50">{item.code}</DropdownMenuLabel>
          {items.manage && (
            <DropdownMenuItem asChild className={itemClass}>
              <Link href={`${base}/${item.id}`}>
                <Settings2 className="mr-2 h-4 w-4" /> Gerenciar
              </Link>
            </DropdownMenuItem>
          )}
          {items.edit &&
            (onOpenTab && !draft ? (
              <DropdownMenuItem className={itemClass} onSelect={() => onOpenTab('configuracoes')}>
                <Pencil className="mr-2 h-4 w-4" /> Editar
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem asChild className={itemClass}>
                <Link href={editHref}>
                  <Pencil className="mr-2 h-4 w-4" /> {draft ? 'Continuar cadastro' : 'Editar'}
                </Link>
              </DropdownMenuItem>
            ))}
          {items.manageRegistrations &&
            (onOpenTab ? (
              <DropdownMenuItem className={itemClass} onSelect={() => onOpenTab('inscricoes')}>
                <Users className="mr-2 h-4 w-4" /> Gerenciar inscrições
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem asChild className={itemClass}>
                <Link href={`${base}/${item.id}?aba=inscricoes`}>
                  <Users className="mr-2 h-4 w-4" /> Gerenciar inscrições
                </Link>
              </DropdownMenuItem>
            ))}
          {items.publicPage && (
            <DropdownMenuItem asChild className={itemClass}>
              <a href={championshipPath(item.id)} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" /> Abrir página pública
              </a>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className={itemClass} onSelect={() => void duplicate()}>
            <Copy className="mr-2 h-4 w-4" /> Duplicar
          </DropdownMenuItem>
          {hasLifecycle && <DropdownMenuSeparator />}
          {items.publish && (
            <DropdownMenuItem className={itemClass} onSelect={() => void startPublish()}>
              <CircleCheck className="mr-2 h-4 w-4" /> Publicar
            </DropdownMenuItem>
          )}
          {items.registrations && (
            <DropdownMenuItem className={itemClass} onSelect={() => void toggleRegistrations(items.registrations ?? 'close')}>
              {items.registrations === 'reopen' ? <LockOpen className="mr-2 h-4 w-4" /> : <Lock className="mr-2 h-4 w-4" />}
              {items.registrations === 'reopen' ? 'Reabrir inscrições' : 'Encerrar inscrições'}
            </DropdownMenuItem>
          )}
          {items.finish && (
            <DropdownMenuItem className={itemClass} onSelect={() => void start('finish')}>
              <CircleCheck className="mr-2 h-4 w-4" /> Encerrar (concluir)
            </DropdownMenuItem>
          )}
          {items.revert && (
            <DropdownMenuItem className={itemClass} onSelect={() => void start('revert')}>
              <RotateCcw className="mr-2 h-4 w-4" /> Voltar para rascunho
            </DropdownMenuItem>
          )}
          {items.reopen && (
            <DropdownMenuItem className={itemClass} onSelect={() => void start('reopen')}>
              <RotateCcw className="mr-2 h-4 w-4" /> Reabrir
            </DropdownMenuItem>
          )}
          {items.archive && (
            <DropdownMenuItem className={itemClass} onSelect={() => void start('archive')}>
              <Archive className="mr-2 h-4 w-4" /> Arquivar
            </DropdownMenuItem>
          )}
          {items.cancel && (
            <DropdownMenuItem className={dangerClass} onSelect={() => void start('cancel')}>
              <CircleX className="mr-2 h-4 w-4" /> Cancelar
            </DropdownMenuItem>
          )}
          {items.deleteDraft && (
            <DropdownMenuItem className={dangerClass} onSelect={() => void start('delete')}>
              <Trash2 className="mr-2 h-4 w-4" /> Excluir rascunho
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog copy={confirming} busy={busy} onConfirm={() => void confirm()} onClose={() => setPending(null)} />

      <StandardModal
        open={cancelling !== null}
        onOpenChange={open => !open && setPending(null)}
        title="Cancelar campeonato"
        description="O campeonato sai da vitrine e do app, todas as inscrições ativas são canceladas e os inscritos são avisados com o motivo. Essa ação não pode ser desfeita."
      >
        {cancelling && (
          <CancelChampionshipForm
            arenaId={arenaId}
            championship={cancelling}
            activeCount={active.length}
            paidTotal={paid.reduce((sum, registration) => sum + refundableAmount(registration), 0)}
            paidCount={paid.length}
            onlineCount={paid.filter(isPaidOnline).length}
            onClose={() => setPending(null)}
            onChange={championship => changed(championship)}
          />
        )}
      </StandardModal>
    </>
  )
}
