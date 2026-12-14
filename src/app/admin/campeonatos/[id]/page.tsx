import Link from "next/link"
import { ArrowLeft, Ban, ExternalLink, Layers, Ticket, Trophy, Users, Wallet } from "lucide-react"
import { DashboardPage, DashboardPageHeader } from "@/components/dashboard/DashboardPageShell"
import { Button } from "@/components/ui/button"
import { EmptyState, MetricCard, Panel } from "@/modules/super-admin/components/admin-ui"
import { getPlatformChampionship } from "@/modules/platform-championships/actions"
import { formatPlatformDateTime } from "@/modules/platform-championships/model"
import { ChampionshipModeration } from "@/modules/platform-championships/ChampionshipModeration"
import { ChampionshipNotes } from "@/modules/platform-championships/ChampionshipNotes"
import { ChampionshipStatusBadge } from "@/modules/championships/components/ChampionshipStatusBadge"
import {
  COMPOSITION_LABEL,
  DIVISION_LABEL,
  LOCATION_LABEL,
  PARTICIPATION_LABEL,
  REGISTRATION_STATE_LABEL,
  REGISTRATION_STATE_TONE,
  occupancyLabel,
} from "@/modules/championships/labels"
import { formatChampionshipPeriod } from "@/modules/championships/datetime"
import { formatPhone } from "@/lib/brasil-document"
import { formatCurrency } from "@/lib/format"
import { cn } from "@/lib/utils"

function label(map: Record<string, string>, value: string | null) {
  if (!value) return "—"
  return map[value] ?? value
}

function plural(count: number, singular: string, pluralForm: string) {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

function ticketsDetail(kpis: { tickets_available?: number | null; buyers?: number; orders_paid: number; checked_in: number }) {
  const parts = [
    kpis.tickets_available !== undefined && kpis.tickets_available !== null
      ? plural(kpis.tickets_available, "disponível", "disponíveis")
      : null,
    kpis.buyers !== undefined
      ? plural(kpis.buyers, "comprador", "compradores")
      : plural(kpis.orders_paid, "pedido pago", "pedidos pagos"),
  ].filter(Boolean)
  return `${parts.join(" · ")} · ${plural(kpis.checked_in, "entrada", "entradas")}`
}

function BackLink() {
  return (
    <Link
      href="/admin/campeonatos"
      className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-arena-navy-950"
    >
      <ArrowLeft className="h-4 w-4" />
      Campeonatos das arenas
    </Link>
  )
}

function Info({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs font-semibold text-slate-500">{term}</dt>
      <dd className="break-words text-sm text-slate-800">{children}</dd>
    </div>
  )
}

export default async function PlatformChampionshipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const detail = await getPlatformChampionship(id)

  if (!detail) {
    return (
      <DashboardPage>
        <BackLink />
        <section className="rounded-2xl border border-slate-900/10 bg-white">
          <EmptyState
            icon={Trophy}
            title="Campeonato não encontrado"
            description="Ele pode ter sido removido pela arena ou o endereço está incorreto."
          />
        </section>
      </DashboardPage>
    )
  }

  const { championship, arena, categories, kpis, block, notes } = detail
  const sports = [...new Set(categories.map((category) => category.sport_name).filter(Boolean))]
  const openCategories = categories.filter((category) => category.state === "open").length
  const publicPage =
    block === null && ["published", "in_progress", "finished"].includes(championship.status)
      ? `/eventos/${championship.id}`
      : null
  const contact = [formatPhone(championship.contact_phone), championship.contact_email].filter(Boolean).join(" · ")

  return (
    <DashboardPage>
      <BackLink />
      <DashboardPageHeader
        title={championship.name || "Sem nome"}
        icon={Trophy}
        description={`${arena.name} · ${formatChampionshipPeriod(championship.starts_at, championship.ends_at)}`}
        actions={
          publicPage && (
            <Button variant="outline" asChild>
              <a href={publicPage} target="_blank" rel="noreferrer">
                Página pública
                <ExternalLink className="h-4 w-4" />
              </a>
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <ChampionshipStatusBadge status={championship.status} />
        {block && (
          <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
            Bloqueado pela plataforma
          </span>
        )}
      </div>
      {championship.status === "cancelled" && (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Cancelado: {championship.cancel_reason ?? "sem motivo registrado"} ·{" "}
          {formatPlatformDateTime(championship.cancelled_at)}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Inscrições"
          value={String(kpis.registrations_active)}
          detail="Confirmadas e aguardando pagamento"
          icon={Users}
          tone="navy"
        />
        {kpis.ticketing_enabled ? (
          <MetricCard label="Ingressos" value={String(kpis.tickets_sold)} detail={ticketsDetail(kpis)} icon={Ticket} />
        ) : (
          <MetricCard
            label="Categorias"
            value={String(categories.length)}
            detail={`${openCategories} com inscrições abertas`}
            icon={Layers}
          />
        )}
        <MetricCard
          label="Valor arrecadado"
          value={formatCurrency(kpis.collected_amount)}
          detail={
            kpis.ticketing_enabled
              ? `Inscrições e ingressos, menos estornos · Taxa Arena Digital: ${formatCurrency(kpis.platform_fee_retained)}`
              : "Caixa, Pix e cartão pagos, menos estornos"
          }
          icon={Wallet}
          tone="orange"
        />
        <MetricCard
          label="Cancelamentos"
          value={String(kpis.registrations_cancelled)}
          detail="Inscrições canceladas"
          icon={Ban}
        />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Panel eyebrow="Cadastro" title="Informações">
            <dl className="grid gap-4 px-5 py-5 sm:grid-cols-2">
              <Info term="Organizador">{championship.organizer_display_name || arena.name}</Info>
              <Info term="Contato">{contact || "—"}</Info>
              <Info term="Modalidades">{sports.length > 0 ? sports.join(", ") : "—"}</Info>
              <Info term="Participação">{label(PARTICIPATION_LABEL, championship.participation_mode)}</Info>
              <Info term="Local">
                {label(LOCATION_LABEL, championship.location_kind)}
                {championship.location_details ? ` · ${championship.location_details}` : ""}
              </Info>
              <Info term="Criado por">
                {championship.created_by_name ?? "—"} em {formatPlatformDateTime(championship.created_at)}
              </Info>
              <Info term="Publicado em">{formatPlatformDateTime(championship.published_at)}</Info>
              <Info term="Inscrições">
                {formatChampionshipPeriod(championship.registration_opens_at, championship.registration_closes_at)}
              </Info>
              <Info term="Data">{formatChampionshipPeriod(championship.starts_at, championship.ends_at)}</Info>
              {championship.description && (
                <div className="sm:col-span-2">
                  <Info term="Descrição">
                    <span className="whitespace-pre-wrap">{championship.description}</span>
                  </Info>
                </div>
              )}
            </dl>
          </Panel>
          <Panel eyebrow="Competição" title="Categorias">
            {categories.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500">Nenhuma categoria cadastrada.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th scope="col" className="px-5 py-3 font-semibold">Categoria</th>
                      <th scope="col" className="px-5 py-3 font-semibold">Inscritos</th>
                      <th scope="col" className="px-5 py-3 font-semibold">Valor</th>
                      <th scope="col" className="px-5 py-3 font-semibold">Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((category) => (
                      <tr key={category.id} className="border-b border-slate-100 align-top">
                        <td className="px-5 py-3">
                          <p className="font-bold text-arena-navy-950">{category.name}</p>
                          <p className="text-xs text-slate-500">
                            {[
                              category.sport_name,
                              category.composition === "team" && category.team_size
                                ? `Equipe de ${category.team_size}`
                                : label(COMPOSITION_LABEL, category.composition),
                              label(DIVISION_LABEL, category.division),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </td>
                        <td className="px-5 py-3 text-slate-700">{occupancyLabel(category.occupied, category.capacity)}</td>
                        <td className="px-5 py-3 text-slate-700">
                          {category.fee > 0 ? formatCurrency(category.fee) : "Gratuita"}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={cn(
                              "inline-flex w-fit whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold",
                              (REGISTRATION_STATE_TONE as Record<string, string>)[category.state] ??
                                "bg-slate-100 text-slate-600",
                            )}
                          >
                            {label(REGISTRATION_STATE_LABEL, category.state)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
        <div className="space-y-4">
          <ChampionshipModeration championshipId={championship.id} block={block} />
          <ChampionshipNotes championshipId={championship.id} notes={notes} />
        </div>
      </div>
    </DashboardPage>
  )
}
