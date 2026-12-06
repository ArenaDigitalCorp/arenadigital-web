'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CircleCheck, CircleX, ExternalLink, Loader2, Pencil, Settings2, Users } from 'lucide-react'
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
import { getChampionshipAction, publishChampionshipAction } from '../actions'
import { isPaidByPix, refundableAmount } from '../payments'
import { canPublish, publishChecklist } from '../readiness'
import type { Championship, ChampionshipListItem } from '../types'
import { CancelChampionshipForm } from './ChampionshipSettings'

type Dialog = { kind: 'publish' | 'cancel'; championship: Championship } | null

const PUBLIC_STATUSES = new Set(['published', 'in_progress', 'finished'])
const CANCELLABLE_STATUSES = new Set(['draft', 'published', 'in_progress'])
const EDITABLE_STATUSES = new Set(['draft', 'published', 'in_progress'])

export function ChampionshipActionsMenu({ arenaId, item }: { arenaId: string; item: ChampionshipListItem }) {
  const router = useRouter()
  const base = `/dashboard/campeonatos/${arenaId}`
  const [loading, setLoading] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [dialog, setDialog] = useState<Dialog>(null)
  const draft = item.status === 'draft'
  const editHref = draft ? `${base}/novo?campeonato=${item.id}` : `${base}/${item.id}?aba=configuracoes`
  const reviewHref = `${base}/novo?campeonato=${item.id}&passo=revisao`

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
    setDialog({ kind: 'publish', championship })
  }

  async function startCancel() {
    const championship = await load()
    if (championship) setDialog({ kind: 'cancel', championship })
  }

  async function publish(championship: Championship) {
    setPublishing(true)
    const result = await publishChampionshipAction(arenaId, championship.id, championship.revision)
    setPublishing(false)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    setDialog(null)
    toast.success('Campeonato publicado. A página pública já está no ar.', {
      action: { label: 'Abrir', onClick: () => window.open(championshipPath(championship.id), '_blank', 'noopener,noreferrer') },
    })
    router.refresh()
  }

  const active = dialog?.championship.registrations.filter(registration => registration.status === 'confirmed' || registration.status === 'pending_payment') ?? []
  const paid = active.filter(registration => registration.payment_status === 'paid')

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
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
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="truncate text-xs font-normal text-arena-navy-800/50">{item.code}</DropdownMenuLabel>
          {!draft && (
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href={`${base}/${item.id}`}>
                <Settings2 className="mr-2 h-4 w-4" /> Gerenciar
              </Link>
            </DropdownMenuItem>
          )}
          {EDITABLE_STATUSES.has(item.status) && (
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href={editHref}>
                <Pencil className="mr-2 h-4 w-4" /> {draft ? 'Continuar cadastro' : 'Editar'}
              </Link>
            </DropdownMenuItem>
          )}
          {!draft && (
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href={`${base}/${item.id}?aba=inscricoes`}>
                <Users className="mr-2 h-4 w-4" /> Gerenciar inscrições
              </Link>
            </DropdownMenuItem>
          )}
          {PUBLIC_STATUSES.has(item.status) && !item.blocked_at && (
            <DropdownMenuItem asChild className="cursor-pointer">
              <a href={championshipPath(item.id)} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" /> Abrir página pública
              </a>
            </DropdownMenuItem>
          )}
          {(draft || CANCELLABLE_STATUSES.has(item.status)) && <DropdownMenuSeparator />}
          {draft && (
            <DropdownMenuItem className="cursor-pointer" onSelect={() => void startPublish()}>
              <CircleCheck className="mr-2 h-4 w-4" /> Publicar
            </DropdownMenuItem>
          )}
          {CANCELLABLE_STATUSES.has(item.status) && (
            <DropdownMenuItem className="cursor-pointer text-red-600 focus:text-red-700" onSelect={() => void startCancel()}>
              <CircleX className="mr-2 h-4 w-4" /> Cancelar
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <StandardModal
        open={dialog?.kind === 'publish'}
        onOpenChange={open => !open && !publishing && setDialog(null)}
        title="Publicar agora?"
        description={`${item.name} ficará visível na página pública e passará a receber inscrições conforme o período configurado.`}
      >
        {dialog?.kind === 'publish' && (
          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
            <Button type="button" variant="outline" className="h-11 px-5" disabled={publishing} onClick={() => setDialog(null)}>
              Voltar
            </Button>
            <Button
              type="button"
              disabled={publishing}
              className="h-11 bg-arena-button px-5 font-semibold text-white hover:bg-arena-button-hover"
              onClick={() => void publish(dialog.championship)}
            >
              {publishing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Publicar
            </Button>
          </div>
        )}
      </StandardModal>

      <StandardModal
        open={dialog?.kind === 'cancel'}
        onOpenChange={open => !open && setDialog(null)}
        title="Cancelar campeonato"
        description="O campeonato sai da vitrine e do app, todas as inscrições ativas são canceladas e os inscritos são avisados com o motivo. Essa ação não pode ser desfeita."
      >
        {dialog?.kind === 'cancel' && (
          <CancelChampionshipForm
            arenaId={arenaId}
            championship={dialog.championship}
            activeCount={active.length}
            paidTotal={paid.reduce((sum, registration) => sum + refundableAmount(registration), 0)}
            paidCount={paid.length}
            pixCount={paid.filter(isPaidByPix).length}
            onClose={() => setDialog(null)}
            onChange={() => router.refresh()}
          />
        )}
      </StandardModal>
    </>
  )
}
