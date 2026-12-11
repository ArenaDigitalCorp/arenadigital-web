import { hasMatches } from './overview'
import type { Championship } from './types'

export const CHAMPIONSHIP_TABS = [
  'visao-geral',
  'categorias',
  'inscricoes',
  'participantes',
  'chaves',
  'resultados',
  'programacao',
  'resultado-geral',
  'regulamento',
  'bilheteria',
  'entrada',
  'relatorios',
  'configuracoes',
] as const
export type ChampionshipTab = (typeof CHAMPIONSHIP_TABS)[number]

export const CHAMPIONSHIP_TAB_LABEL: Record<ChampionshipTab, string> = {
  'visao-geral': 'Visão geral',
  categorias: 'Categorias',
  inscricoes: 'Inscrições',
  participantes: 'Participantes',
  chaves: 'Chaves',
  resultados: 'Resultados',
  programacao: 'Programação',
  'resultado-geral': 'Resultado Geral',
  regulamento: 'Regulamento',
  bilheteria: 'Bilheteria',
  entrada: 'Entrada',
  relatorios: 'Relatórios',
  configuracoes: 'Configurações',
}

type TabSource = Pick<Championship, 'status' | 'categories' | 'registrations'> &
  Partial<Pick<Championship, 'ticketing_enabled' | 'tickets_for_registrants' | 'ticketing'>>

export const TAB_STRIP_GUTTER = 16

export function tabStripScrollLeft(strip: { scrollLeft: number; width: number }, tab: { left: number; width: number }): number {
  const start = Math.max(0, tab.left - TAB_STRIP_GUTTER)
  const end = tab.left + tab.width + TAB_STRIP_GUTTER
  if (start < strip.scrollLeft) return start
  if (end > strip.scrollLeft + strip.width) return Math.min(start, end - strip.width)
  return strip.scrollLeft
}

export function championshipTabFrom(value: unknown): ChampionshipTab {
  return typeof value === 'string' && (CHAMPIONSHIP_TABS as readonly string[]).includes(value) ? (value as ChampionshipTab) : 'visao-geral'
}

export function ticketingEnabled(championship: Partial<Pick<Championship, 'ticketing_enabled' | 'ticketing'>>): boolean {
  return Boolean(championship.ticketing?.enabled ?? championship.ticketing_enabled)
}

export function entryTabVisible(championship: TabSource): boolean {
  if (!ticketingEnabled(championship) || championship.status === 'draft') return false
  const forRegistrants = championship.ticketing?.tickets_for_registrants ?? championship.tickets_for_registrants
  return Boolean(forRegistrants) || (championship.ticketing?.types.length ?? 0) > 0
}

export function tabVisible(tab: ChampionshipTab, championship: TabSource): boolean {
  if (tab === 'chaves') return championship.status !== 'draft'
  if (tab === 'bilheteria') return ticketingEnabled(championship)
  if (tab === 'entrada') return entryTabVisible(championship)
  if (tab === 'resultados' || tab === 'resultado-geral') return hasMatches(championship)
  return true
}

export function visibleTab(tab: ChampionshipTab, championship: TabSource): ChampionshipTab {
  return tabVisible(tab, championship) ? tab : 'visao-geral'
}

export function championshipTabs(championship: TabSource): { value: ChampionshipTab; label: string }[] {
  const live = new Set(championship.categories.filter(category => !category.archived_at).map(category => category.id))
  const activeRegistrations = championship.registrations.filter(
    registration => live.has(registration.category_id) && (registration.status === 'confirmed' || registration.status === 'pending_payment'),
  ).length
  const counted: Partial<Record<ChampionshipTab, number>> = { categorias: live.size, inscricoes: activeRegistrations }
  return CHAMPIONSHIP_TABS.filter(tab => tabVisible(tab, championship)).map(tab => ({
    value: tab,
    label: counted[tab] === undefined ? CHAMPIONSHIP_TAB_LABEL[tab] : `${CHAMPIONSHIP_TAB_LABEL[tab]} (${counted[tab]})`,
  }))
}
