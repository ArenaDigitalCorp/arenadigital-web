export type SupabaseEnvironment = 'Produção' | 'Homologação' | 'Local' | 'Conexão personalizada'

const PRODUCTION_HOSTNAME = 'vsehlxyowqqhakbjiznv.supabase.co'
const HOMOLOG_HOSTNAME = 'zojnnynuxlmcdsfzdnie.supabase.co'
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1'])

function connectionHostname(connection: string): string | null {
  try {
    const url = new URL(connection.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.hostname.toLowerCase() : null
  } catch {
    return null
  }
}

export function supabaseEnvironment(connection: string = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''): SupabaseEnvironment {
  const hostname = connectionHostname(connection)
  if (hostname === PRODUCTION_HOSTNAME) return 'Produção'
  if (hostname === HOMOLOG_HOSTNAME) return 'Homologação'
  if (hostname !== null && LOCAL_HOSTNAMES.has(hostname)) return 'Local'
  return 'Conexão personalizada'
}
