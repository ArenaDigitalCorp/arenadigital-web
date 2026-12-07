"use client"

import { useId, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FilterChip, Panel } from "@/modules/super-admin/components/admin-ui"
import { feeLabel, formatCents, ticketFeeCents } from "@/modules/championships/ticket-fee"
import { setPlatformTicketFee } from "./actions"
import {
  feeInputIssue,
  feeInputText,
  formatPlatformDateTime,
  parseFeeInput,
  type PlatformTicketFee,
  type TicketFeeMode,
} from "./model"

const EXAMPLE_PRICE_CENTS = 10000

export function TicketFeeSettings({ fee }: { fee: PlatformTicketFee | null }) {
  const [current, setCurrent] = useState<PlatformTicketFee | null>(fee)
  const [mode, setMode] = useState<TicketFeeMode>(fee?.fee_mode ?? "percent")
  const [text, setText] = useState(fee ? feeInputText(fee.fee_value) : "0")
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const router = useRouter()
  const inputId = useId()
  const issueId = useId()

  const value = parseFeeInput(text)
  const issue = feeInputIssue(mode, value)
  const changed = !current || mode !== current.fee_mode || value !== current.fee_value
  const preview = { fee_mode: mode, fee_value: issue === null && value !== null ? value : 0 }
  const feeCents = ticketFeeCents(EXAMPLE_PRICE_CENTS, preview)

  function save() {
    if (pending || issue !== null || value === null || !changed) return
    setError("")
    start(async () => {
      try {
        const result = await setPlatformTicketFee(mode, value)
        if (!result.ok) {
          setError(result.message)
          return
        }
        if (result.fee) {
          setCurrent(result.fee)
          setMode(result.fee.fee_mode)
          setText(feeInputText(result.fee.fee_value))
        }
        toast.success(result.message, {
          description: "Vale para as próximas vendas; pedidos já feitos mantêm a taxa da compra.",
        })
        router.refresh()
      } catch {
        setError("Confira sua conexão e suas permissões antes de tentar novamente.")
      }
    })
  }

  return (
    <Panel
      eyebrow="Cobrança"
      title="Taxa sobre ingressos"
      description="Somada ao preço que a arena define e paga pelo comprador. Separada da comissão de reservas (configurada por arena no split Pix)."
    >
      <div className="grid gap-5 p-5 lg:grid-cols-2">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de taxa">
            <FilterChip active={mode === "percent"} onClick={() => setMode("percent")}>
              Percentual sobre o ingresso
            </FilterChip>
            <FilterChip active={mode === "fixed"} onClick={() => setMode("fixed")}>
              Valor fixo por ingresso
            </FilterChip>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={inputId} className="block text-xs font-semibold text-slate-600">
              {mode === "percent" ? "Percentual (%)" : "Valor por ingresso (R$)"}
            </label>
            <Input
              id={inputId}
              inputMode="decimal"
              value={text}
              maxLength={7}
              disabled={pending}
              onChange={(event) => setText(event.target.value)}
              aria-invalid={issue !== null}
              aria-describedby={issue ? issueId : undefined}
              className="h-11 max-w-[200px] rounded-xl border-slate-300"
            />
            {issue && (
              <span id={issueId} className="block text-xs text-red-600">
                {issue}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              disabled={pending || issue !== null || !changed}
              className="bg-orange-500 text-arena-navy-950 hover:bg-orange-400"
            >
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar taxa
            </Button>
            <span className="text-xs text-slate-500">
              Vigente: <strong className="text-slate-800">{current ? feeLabel(current) : "Sem taxa"}</strong>
              {current?.updated_at &&
                ` · por ${current.updated_by_name ?? "plataforma"} em ${formatPlatformDateTime(current.updated_at)}`}
            </span>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </form>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-slate-950">Exemplo: ingresso de {formatCents(EXAMPLE_PRICE_CENTS)}</p>
          <dl className="mt-3 grid grid-cols-3 gap-3">
            <div>
              <dt className="text-xs text-slate-500">Arena recebe</dt>
              <dd className="mt-1 font-semibold text-slate-950">{formatCents(EXAMPLE_PRICE_CENTS)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Taxa Arena Digital</dt>
              <dd className="mt-1 font-semibold text-orange-600">{formatCents(feeCents)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Comprador paga</dt>
              <dd className="mt-1 font-semibold text-slate-950">{formatCents(EXAMPLE_PRICE_CENTS + feeCents)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            Ingressos gratuitos não têm taxa. Na página pública o comprador vê só o preço final; o gestor vê o
            detalhamento ao cadastrar. A taxa só é cobrada em vendas online; no balcão o comprador paga o preço da arena.
          </p>
        </div>
      </div>
    </Panel>
  )
}
