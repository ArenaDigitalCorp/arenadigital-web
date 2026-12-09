export type BannerUploadResult = { ok: true; url: string } | { ok: false; error: string }

const FALLBACK = 'Não foi possível enviar a imagem de capa.'

export async function uploadChampionshipBanner(arenaId: string, file: File): Promise<BannerUploadResult> {
  const body = new FormData()
  body.append('file', file)
  body.append('arenaId', arenaId)
  body.append('type', 'championship')
  try {
    const response = await fetch('/api/upload', { method: 'POST', body })
    const data: unknown = await response.json().catch(() => null)
    const url = data && typeof data === 'object' && 'url' in data ? data.url : null
    if (response.ok && typeof url === 'string') return { ok: true, url }
    const error = data && typeof data === 'object' && 'error' in data ? data.error : null
    const readable = typeof error === 'string' && response.status < 500 && !/^(Invalid|No file)/.test(error)
    return { ok: false, error: readable ? error : FALLBACK }
  } catch {
    return { ok: false, error: FALLBACK }
  }
}
