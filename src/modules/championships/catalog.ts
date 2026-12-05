'use server'

import { assertArenaResourceAccess } from '@/lib/server-auth'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { championshipFailure } from './errors'
import type { ActionResult, AthleteOption, PaymentMethodOption, SportOption } from './types'

export interface ChampionshipCatalog {
  arenaName: string
  sports: SportOption[]
  paymentMethods: PaymentMethodOption[]
}

interface SportRow {
  id: string
  name: string
  is_active: boolean | null
  niveis: { id: string; nivel: string; is_active: boolean | null; sort_order: number | null }[] | null
}

interface AthleteRow {
  atleta: { id: string; nome_perfil: string | null; telefone: string | null } | null
}

function likeTerm(value: string): string {
  return value.replace(/[\\%_,()]/g, ' ').trim()
}

export async function getChampionshipCatalogAction(arenaId: string): Promise<ActionResult<ChampionshipCatalog>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const db = getSupabaseAdmin()
    const [arenaRes, sportsRes, methodsRes] = await Promise.all([
      db.from('arenas').select('name').eq('id', arenaId).maybeSingle(),
      db
        .from('sports')
        .select('id, name, is_active, niveis:nivel_habilidade_esporte(id, nivel, is_active, sort_order)')
        .eq('category', 'sport')
        .order('name'),
      db.from('modo_pagamento').select('id, nome').order('nome'),
    ])
    if (arenaRes.error || sportsRes.error || methodsRes.error) {
      return { success: false, error: 'Não foi possível carregar esportes e formas de pagamento.' }
    }
    const sports = ((sportsRes.data ?? []) as unknown as SportRow[])
      .filter(sport => sport.is_active !== false)
      .map(sport => ({
        id: sport.id,
        name: sport.name,
        levels: (sport.niveis ?? [])
          .filter(level => level.is_active !== false)
          .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
          .map(level => ({ id: level.id, name: level.nivel })),
      }))
    const paymentMethods = ((methodsRes.data ?? []) as { id: string; nome: string }[]).map(method => ({
      id: method.id,
      name: method.nome,
    }))
    return { success: true, data: { arenaName: arenaRes.data?.name ?? '', sports, paymentMethods } }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível carregar esportes e formas de pagamento.')
  }
}

export async function searchChampionshipAthletesAction(arenaId: string, query: string): Promise<ActionResult<AthleteOption[]>> {
  try {
    await assertArenaResourceAccess(arenaId, 'championships')
    const term = likeTerm(typeof query === 'string' ? query.slice(0, 80) : '')
    if (term.length < 2) return { success: true, data: [] }
    const { data, error } = await getSupabaseAdmin()
      .from('arenas_atleta')
      .select('atleta:id_atleta!inner(id, nome_perfil, telefone)')
      .eq('id_arena', arenaId)
      .ilike('atleta.nome_perfil', `%${term}%`)
      .limit(20)
    if (error) return { success: false, error: 'Não foi possível buscar atletas.' }
    const athletes = ((data ?? []) as unknown as AthleteRow[])
      .map(row => row.atleta)
      .filter((athlete): athlete is NonNullable<AthleteRow['atleta']> => Boolean(athlete))
      .map(athlete => ({ id: athlete.id, name: athlete.nome_perfil ?? 'Atleta sem nome', phone: athlete.telefone }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    return { success: true, data: athletes }
  } catch (error) {
    return championshipFailure(error, 'Não foi possível buscar atletas.')
  }
}
