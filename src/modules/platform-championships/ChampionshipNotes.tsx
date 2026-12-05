"use client"

import { useId, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { addChampionshipNote } from "./actions"
import { NOTE_KIND_LABEL, formatPlatformDateTime, type PlatformNote } from "./model"

export function ChampionshipNotes({ championshipId, notes }: { championshipId: string; notes: PlatformNote[] }) {
  const bodyId = useId()
  const [body, setBody] = useState("")
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const router = useRouter()

  return (
    <section aria-labelledby={`${bodyId}-title`} className="overflow-hidden rounded-2xl border border-slate-900/10 bg-white">
      <div className="border-b border-slate-200 px-5 py-4">
        <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-orange-700">Suporte</p>
        <h2 id={`${bodyId}-title`} className="mt-1 font-heading text-xl font-black">
          Ocorrências
        </h2>
      </div>
      <form
        className="space-y-3 border-b border-slate-200 px-5 py-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (pending) return
          setError("")
          start(async () => {
            try {
              const result = await addChampionshipNote(championshipId, body)
              if (!result.ok) {
                setError(result.message)
                return
              }
              toast.success(result.message)
              setBody("")
              router.refresh()
            } catch {
              setError("Confira sua conexão e suas permissões antes de tentar novamente.")
            }
          })
        }}
      >
        <label htmlFor={bodyId} className="sr-only">
          Nova ocorrência
        </label>
        <Textarea
          id={bodyId}
          maxLength={1000}
          value={body}
          disabled={pending}
          placeholder="Registrar atendimento, denúncia ou ajuste"
          onChange={(event) => setBody(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={pending || body.trim().length < 3}>
          {pending ? "Registrando…" : "Registrar ocorrência"}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        )}
      </form>
      {notes.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-500">Nenhuma ocorrência.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {notes.map((note) => (
            <li key={note.id} className="space-y-1 px-5 py-3 text-sm">
              <p className="text-[11px] font-bold text-slate-500">{NOTE_KIND_LABEL[note.kind] ?? note.kind}</p>
              <p className="whitespace-pre-wrap break-words text-slate-800">{note.body}</p>
              <p className="text-xs text-slate-500">
                {note.author_name ?? "Suporte Arena Digital"} ·{" "}
                <time dateTime={note.created_at}>{formatPlatformDateTime(note.created_at)}</time>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
