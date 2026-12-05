import { ShieldAlert } from 'lucide-react'
import { formatChampionshipDateTime } from '../datetime'

export function PlatformBlockNotice({ blockedAt, reason }: { blockedAt: string; reason: string | null }) {
  return (
    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50/70 p-5 text-sm text-rose-900">
      <p className="flex items-center gap-2 font-semibold">
        <ShieldAlert className="h-4 w-4" />
        Publicação bloqueada pela plataforma
      </p>
      {reason && <p className="mt-1 whitespace-pre-line">{reason}</p>}
      <p className="mt-2 text-xs text-rose-800/80">
        Suporte Arena Digital · {formatChampionshipDateTime(blockedAt)}. A página pública fica fora do ar até o bloqueio ser removido pelo suporte.
      </p>
    </div>
  )
}
