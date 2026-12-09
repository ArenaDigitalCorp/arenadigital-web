"use client"

import { useId, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { setChampionshipBlock } from "./actions"
import { formatPlatformDateTime, type PlatformBlockState } from "./model"

export function ChampionshipModeration({
  championshipId,
  block,
}: {
  championshipId: string
  block: PlatformBlockState | null
}) {
  const reasonId = useId()
  const [reason, setReason] = useState("")
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const router = useRouter()
  const blocked = block !== null

  function submit(action: "block" | "unblock") {
    if (pending) return
    setError("")
    start(async () => {
      try {
        const result = await setChampionshipBlock(championshipId, action, action === "block" ? reason : "")
        if (!result.ok) {
          setError(result.message)
          return
        }
        toast.success(result.message)
        setReason("")
        router.refresh()
      } catch {
        setError("Confira sua conexão e suas permissões antes de tentar novamente.")
      }
    })
  }

  return (
    <section
      aria-labelledby={`${reasonId}-title`}
      className={cn(
        "overflow-hidden rounded-2xl border",
        blocked ? "border-slate-800 bg-arena-navy-950 text-white" : "border-slate-900/10 bg-white",
      )}
    >
      <div className={cn("border-b px-5 py-4", blocked ? "border-white/10" : "border-slate-200")}>
        <p
          className={cn(
            "font-mono text-[9px] font-bold uppercase tracking-[0.2em]",
            blocked ? "text-orange-300" : "text-orange-700",
          )}
        >
          Moderação
        </p>
        <h2 id={`${reasonId}-title`} className="mt-1 font-heading text-xl font-black">
          {blocked ? "Publicação bloqueada" : "Publicação liberada"}
        </h2>
      </div>
      <div className="space-y-4 px-5 py-4 text-sm">
        {block ? (
          <>
            <p className="whitespace-pre-wrap break-words">{block.reason ?? "Sem motivo registrado."}</p>
            <p className="text-xs text-slate-400">
              por {block.blocked_by_name ?? "Suporte Arena Digital"} · em {formatPlatformDateTime(block.blocked_at)}
            </p>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => submit("unblock")}
            >
              {pending ? "Removendo…" : "Remover bloqueio"}
            </Button>
          </>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault()
              submit("block")
            }}
          >
            <p className="text-slate-600">
              Bloquear tira a página pública do ar e impede o gestor de publicar até o ajuste. O gestor vê o motivo
              no painel.
            </p>
            <label htmlFor={reasonId} className="block text-xs font-semibold text-slate-700">
              Motivo do bloqueio
            </label>
            <Textarea
              id={reasonId}
              maxLength={500}
              value={reason}
              disabled={pending}
              placeholder="Explique o que o gestor precisa ajustar"
              onChange={(event) => setReason(event.target.value)}
            />
            <Button type="submit" variant="destructive" disabled={pending || reason.trim().length < 5}>
              {pending ? "Bloqueando…" : "Bloquear publicação"}
            </Button>
          </form>
        )}
        {error && (
          <p role="alert" className={cn("text-sm", blocked ? "text-rose-300" : "text-rose-700")}>
            {error}
          </p>
        )}
      </div>
    </section>
  )
}
