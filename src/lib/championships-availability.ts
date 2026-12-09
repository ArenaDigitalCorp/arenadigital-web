export const CHAMPIONSHIPS_PATH_PREFIXES = ['/eventos', '/dashboard/campeonatos', '/admin/campeonatos'] as const

export function championshipsAvailable(): boolean {
  return process.env.ASAAS_ENV?.trim().toLowerCase() === 'sandbox'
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
