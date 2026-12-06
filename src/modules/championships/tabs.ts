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
  'relatorios',
  'configuracoes',
] as const
export type ChampionshipTab = (typeof CHAMPIONSHIP_TABS)[number]

export const CHAMPIONSHIP_TAB_LABEL: Record<ChampionshipTab, string> = {
  'visao-geral': 'Visão geral',
  categorias: 'Categorias',
  inscricoes: 'Inscrições',
  participantes: 'Participantes e duplas',
  chaves: 'Chaves',
  resultados: 'Resultados',
  programacao: 'Programação',
  'resultado-geral': 'Resultado Geral',
  regulamento: 'Regulamento',
  relatorios: 'Relatórios',
  configuracoes: 'Configurações',
}

type TabSource = Pick<Championship, 'status' | 'categories' | 'registrations'>

export function championshipTabFrom(value: unknown): ChampionshipTab {
  return typeof value === 'string' && (CHAMPIONSHIP_TABS as readonly string[]).includes(value) ? (value as ChampionshipTab) : 'visao-geral'
}

export function tabVisible(tab: ChampionshipTab, championship: TabSource): boolean {
  if (tab === 'chaves') return championship.status !== 'draft'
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
