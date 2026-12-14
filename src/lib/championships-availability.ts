import { supabaseEnvironment, type SupabaseEnvironment } from '@/lib/supabase-environment'

const AVAILABLE_ENVIRONMENTS = new Set<SupabaseEnvironment>(['Homologação', 'Local'])

export const CHAMPIONSHIPS_PATH_PREFIXES = ['/eventos', '/arena', '/dashboard/campeonatos', '/admin/campeonatos'] as const

export function championshipsAvailable(): boolean {
  return AVAILABLE_ENVIRONMENTS.has(supabaseEnvironment())
}

function decodedPathname(pathname: string): string {
  try {
    return decodeURIComponent(pathname)
  } catch {
    return pathname
  }
}

export function isChampionshipsPath(pathname: string): boolean {
  const path = decodedPathname(pathname).replace(/\/{2,}/g, '/').toLowerCase()
  return CHAMPIONSHIPS_PATH_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`))
}
