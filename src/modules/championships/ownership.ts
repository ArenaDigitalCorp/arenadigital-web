import 'server-only'
import { ChampionshipActionError } from './errors'
import { championshipRpc } from './server'
import type { Championship } from './types'

export const CHAMPIONSHIP_NOT_FOUND = 'Campeonato não encontrado.'

export async function ownedChampionship(arenaId: string, championshipId: string): Promise<Championship> {
  const championship = await championshipRpc('get_arena_championship', { p_championship_id: championshipId })
  if (championship.arena_id !== arenaId) throw new ChampionshipActionError(CHAMPIONSHIP_NOT_FOUND, 'P0002')
  return championship
}
