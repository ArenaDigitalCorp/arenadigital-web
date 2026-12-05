export const CHAMPIONSHIP_TABS = ['visao-geral', 'categorias', 'inscricoes', 'chaves', 'resultados', 'resultado-geral', 'programacao', 'regulamento', 'configuracoes'] as const
export type ChampionshipTab = (typeof CHAMPIONSHIP_TABS)[number]

export const CHAMPIONSHIP_TAB_LABEL: Record<ChampionshipTab, string> = {
  'visao-geral': 'Visão geral',
  categorias: 'Categorias',
  inscricoes: 'Inscrições',
  chaves: 'Chaves',
  resultados: 'Resultados',
  'resultado-geral': 'Resultado geral',
  programacao: 'Programação',
  regulamento: 'Regulamento',
  configuracoes: 'Configurações',
}

export function championshipTabFrom(value: unknown): ChampionshipTab {
  return typeof value === 'string' && (CHAMPIONSHIP_TABS as readonly string[]).includes(value) ? (value as ChampionshipTab) : 'visao-geral'
}
