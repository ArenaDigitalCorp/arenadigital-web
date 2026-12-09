import { ShieldAlert } from 'lucide-react'
import { formatChampionshipDateTime } from '../datetime'

export function PlatformBlockNotice({ blockedAt, reason }: { blockedAt: string; reason: string | null }) {
  return (
    <div role="alert" className="flex gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      <ShieldAlert className="h-5 w-5 shrink-0" />
      <div>
        <p className="font-bold">Publicação bloqueada pela plataforma</p>
        {reason && <p className="whitespace-pre-line">{reason}</p>}
        <p className="mt-1 text-xs opacity-75">
          Suporte Arena Digital · {formatChampionshipDateTime(blockedAt)}. A página pública fica fora do ar até o bloqueio ser removido pelo suporte.
        </p>
      </div>
    </div>
  )
}
