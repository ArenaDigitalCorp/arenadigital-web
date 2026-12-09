import { nonScoringCategories } from './circuit-view'
import type { LIFECYCLE_ACTIONS } from './payload'
import type { ChampionshipCategory, ChampionshipStatus } from './types'

export type LifecycleAction = (typeof LIFECYCLE_ACTIONS)[number]

export type ConfirmKind = 'publish' | 'finish' | 'reopen' | 'revert' | 'archive' | 'delete'

export interface MenuSubject {
  status: ChampionshipStatus
  blocked_at: string | null
  archived_at: string | null
  registrations_closed_at: string | null
}

export interface MenuItems {
  manage: boolean
  edit: boolean
  manageRegistrations: boolean
  publicPage: boolean
  duplicate: true
  publish: boolean
  registrations: 'close' | 'reopen' | null
  finish: boolean
  revert: boolean
  reopen: boolean
  archive: boolean
  cancel: boolean
  deleteDraft: boolean
}

export function menuItems(subject: MenuSubject, { includeManage = true } = {}): MenuItems {
  const { status } = subject
  const archived = Boolean(subject.archived_at)
  const published = status === 'published'
  return {
    manage: includeManage && status !== 'draft',
    edit: status === 'draft' || status === 'published' || status === 'in_progress',
    manageRegistrations: status !== 'draft',
    publicPage: (published || status === 'in_progress' || status === 'finished') && !subject.blocked_at && !archived,
    duplicate: true,
    publish: status === 'draft',
    registrations: published ? (subject.registrations_closed_at ? 'reopen' : 'close') : null,
    finish: published || status === 'in_progress',
    revert: published,
    reopen: status === 'finished' && !archived,
    archive: (status === 'finished' || status === 'cancelled') && !archived,
    cancel: status === 'draft' || published || status === 'in_progress',
    deleteDraft: status === 'draft',
  }
}

export interface ConfirmCopy {
  title: string
  description: string
  confirmLabel: string
  success: string
}

interface ConfirmSubject {
  name: string
  pending_matches?: number
  circuit_stage?: { name: string } | null
  categories?: Pick<ChampionshipCategory, 'name' | 'draw_status' | 'archived_at'>[]
}

function stageFinishWarning(championship: ConfirmSubject): string {
  if (!championship.circuit_stage || !championship.categories) return ''
  const left = nonScoringCategories(championship.categories ?? []).map(category => category.name)
  if (left.length === 0) return ` Os pontos entram no ranking do circuito ${championship.circuit_stage.name}.`
  const names = left.join(', ')
  return left.length === 1
    ? ` A categoria ${names} está sem a chave concluída e não vai pontuar no circuito.`
    : ` As categorias ${names} estão sem a chave concluída e não vão pontuar no circuito.`
}

export function confirmCopy(kind: ConfirmKind, championship: ConfirmSubject): ConfirmCopy {
  switch (kind) {
    case 'publish':
      return {
        title: 'Publicar agora?',
        description: `${championship.name} ficará visível na página pública e passará a receber inscrições conforme o período configurado.`,
        confirmLabel: 'Publicar',
        success: 'Publicado! A página pública já está no ar.',
      }
    case 'delete':
      return {
        title: 'Excluir rascunho?',
        description: `"${championship.name.trim() || 'Sem nome'}" será removido. Esta ação não pode ser desfeita.`,
        confirmLabel: 'Excluir',
        success: 'Rascunho excluído.',
      }
    case 'archive':
      return {
        title: 'Arquivar?',
        description: 'O registro sai das listagens (fica acessível pelo filtro "Arquivado") e a página pública deixa de aparecer na vitrine.',
        confirmLabel: 'Arquivar',
        success: 'Arquivado.',
      }
    case 'finish': {
      const pending = championship.pending_matches ?? 0
      return {
        title: championship.circuit_stage ? 'Encerrar etapa?' : 'Encerrar campeonato?',
        description: `O status passa para Concluído e os resultados ficam publicados como finais.${
          pending > 0 ? ` Ainda há ${pending} ${pending === 1 ? 'partida' : 'partidas'} sem resultado.` : ''
        }${stageFinishWarning(championship)}`,
        confirmLabel: 'Encerrar',
        success: 'Encerrado. Resultados finais publicados.',
      }
    }
    case 'reopen':
      return {
        title: 'Reabrir?',
        description: championship.circuit_stage
          ? 'A etapa volta para Publicado e os resultados podem ser corrigidos. Os pontos dela saem do ranking do circuito até a etapa ser encerrada de novo.'
          : 'O registro volta para Publicado e os resultados podem ser corrigidos.',
        confirmLabel: 'Reabrir',
        success: 'Reaberto.',
      }
    case 'revert':
      return {
        title: 'Voltar para rascunho?',
        description: 'A página pública sai do ar até que seja publicada novamente.',
        confirmLabel: 'Voltar para rascunho',
        success: 'Voltou para rascunho.',
      }
  }
}

export const REVERT_BLOCKED = 'Já há inscrições ou vendas — não é possível despublicar. Encerre as inscrições ou cancele.'

export const DELETE_BLOCKED = {
  title: 'Este registro não pode ser excluído.',
  description: 'Ele já tem inscrições. Cancele ou arquive para manter o histórico.',
}

export const REGISTRATIONS_TOAST: Record<'close' | 'reopen', string> = {
  close: 'Inscrições encerradas manualmente.',
  reopen: 'Inscrições reabertas.',
}

export const DUPLICATED_NOTE = 'Inscrições, vendas e resultados não são copiados.'

export function duplicatedToast(code: string) {
  return `Cópia criada como rascunho (${code}).`
}
