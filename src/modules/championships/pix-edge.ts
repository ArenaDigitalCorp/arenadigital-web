import 'server-only'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export type ChampionshipPixRequest =
  | { action: 'create'; registrationId: string; method?: 'card' }
  | { action: 'status'; registrationId: string }
  | { action: 'process-refunds'; championshipId: string }
  | { action: 'create-order'; orderId: string; method: 'pix' | 'card' }
  | { action: 'order-status'; orderId: string }

type EdgeBody = Record<string, unknown> & { ok?: unknown; code?: unknown }

export class ChampionshipPixError extends Error {
  readonly code: string | null
  readonly status: number | null

  constructor(code: string | null, status: number | null) {
    super(code ?? 'championship_pix_failed')
    this.name = 'ChampionshipPixError'
    this.code = code
    this.status = status
  }
}

function asBody(value: unknown): EdgeBody | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as EdgeBody) : null
}

async function readFailure(error: unknown, data: unknown): Promise<{ status: number | null; body: EdgeBody | null }> {
  const context = (error as { context?: unknown } | null)?.context
  if (!context || typeof context !== 'object') return { status: null, body: asBody(data) }
  const rawStatus = (context as { status?: unknown }).status
  const status = typeof rawStatus === 'number' ? rawStatus : null
  if (typeof (context as { json?: unknown }).json !== 'function') return { status, body: null }
  try {
    return { status, body: asBody(await (context as { json: () => Promise<unknown> }).json()) }
  } catch {
    return { status, body: null }
  }
}

export async function invokeChampionshipPix<T>(request: ChampionshipPixRequest): Promise<T> {
  const session = await createSupabaseServerClient()
  const { data, error } = await session.functions.invoke<unknown>('championship-pix-payment', { body: request })
  const body = asBody(data)
  if (!error && body && !(body.ok === false && typeof body.code === 'string')) return body as T
  const failure = await readFailure(error, data)
  throw new ChampionshipPixError(typeof failure.body?.code === 'string' ? failure.body.code : null, failure.status)
}
