import Link from "next/link"
import { Ban, CalendarCheck, Megaphone, Ticket, Trophy } from "lucide-react"
import { DashboardPage, DashboardPageHeader } from "@/components/dashboard/DashboardPageShell"
import { EmptyState, MetricCard, Panel } from "@/modules/super-admin/components/admin-ui"
import { getPlatformTicketFee, listPlatformChampionships } from "@/modules/platform-championships/actions"
import { TicketFeeSettings } from "@/modules/platform-championships/TicketFeeSettings"
import {
  PLATFORM_CHAMPIONSHIPS_PAGE_SIZE,
  platformStatusSchema,
  type PlatformStatus,
} from "@/modules/platform-championships/model"
import { ChampionshipStatusBadge } from "@/modules/championships/components/ChampionshipStatusBadge"
import { STATUS_LABEL, occupancyLabel } from "@/modules/championships/labels"
import { formatChampionshipPeriod } from "@/modules/championships/datetime"
import { formatCurrency } from "@/lib/format"
import { cn } from "@/lib/utils"

type SearchParams = { q?: string; arena?: string; status?: string; bloqueados?: string; pagina?: string }

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function readFilters(query: SearchParams) {
  const search = (query.q ?? "").trim().slice(0, 120)
  const arenaId = query.arena && UUID_PATTERN.test(query.arena) ? query.arena : undefined
  const status = platformStatusSchema.safeParse(query.status).data
  const onlyBlocked = query.bloqueados === "1"
  const pageNumber = Number(query.pagina)
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 && pageNumber <= 10000 ? pageNumber : 1
  return { search, arenaId, status, onlyBlocked, page }
}

function plural(count: number, singular: string, pluralForm: string) {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

function ticketFeeDetail(summary: { tickets_sold: number; ticket_revenue?: number }) {
  if (summary.ticket_revenue !== undefined) return `Receita das arenas: ${formatCurrency(summary.ticket_revenue)}`
  return `${plural(summary.tickets_sold, "ingresso vendido", "ingressos vendidos")}`
}

function pageHref(filters: ReturnType<typeof readFilters>, page: number) {
  const params = new URLSearchParams()
  if (filters.search) params.set("q", filters.search)
  if (filters.arenaId) params.set("arena", filters.arenaId)
  if (filters.status) params.set("status", filters.status)
  if (filters.onlyBlocked) params.set("bloqueados", "1")
  if (page > 1) params.set("pagina", String(page))
  const query = params.toString()
  return query ? `/admin/campeonatos?${query}` : "/admin/campeonatos"
}

export default async function PlatformChampionshipsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filters = readFilters(await searchParams)
  const [{ items, total, summary, arenas }, ticketFee] = await Promise.all([
    listPlatformChampionships(filters),
    getPlatformTicketFee(),
  ])
  const pages = Math.max(1, Math.ceil(total / PLATFORM_CHAMPIONSHIPS_PAGE_SIZE))
  const filtered = Boolean(filters.search || filters.arenaId || filters.status || filters.onlyBlocked)

  return (
    <DashboardPage>
      <DashboardPageHeader
        title="Campeonatos das arenas"
        icon={Trophy}
        description="Acompanhe os campeonatos de todas as arenas. Suporte, moderação e bloqueio de publicação."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Publicados"
          value={String(summary.published)}
          detail={`${summary.total} no total · ${plural(summary.arenas, "arena", "arenas")}`}
          icon={Megaphone}
          tone="navy"
        />
        <MetricCard
          label="Inscrições abertas"
          value={String(summary.registration_open)}
          detail="Recebendo inscrições agora"
          icon={CalendarCheck}
        />
        <MetricCard
          label="Taxas sobre ingressos"
          value={formatCurrency(summary.platform_fee_retained)}
          detail={ticketFeeDetail(summary)}
          icon={Ticket}
          tone="orange"
        />
        <MetricCard
          label="Bloqueados"
          value={String(summary.blocked)}
          detail="Publicação suspensa pela plataforma"
          icon={Ban}
          tone={summary.blocked > 0 ? "warning" : "paper"}
        />
      </div>
      <TicketFeeSettings fee={ticketFee} />
      <Panel
        eyebrow="Visão global"
        title="Todos os campeonatos"
        description="Gestores só veem os registros da própria arena; aqui a plataforma vê todos."
      >
        <form
          method="get"
          action="/admin/campeonatos"
          className="flex flex-wrap items-end gap-3 border-b border-slate-200 px-5 py-4"
        >
          <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs font-semibold text-slate-600">
            Buscar
            <input
              type="search"
              name="q"
              defaultValue={filters.search}
              maxLength={120}
              placeholder="Código, nome, arena ou modalidade"
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Arena
            <select
              name="arena"
              defaultValue={filters.arenaId ?? ""}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="">Todas as arenas</option>
              {arenas.map((arena) => (
                <option key={arena.id} value={arena.id}>
                  {arena.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Status
            <select
              name="status"
              defaultValue={filters.status ?? ""}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="">Todos os status</option>
              {platformStatusSchema.options.map((status: PlatformStatus) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex h-10 items-center gap-2 text-sm font-semibold text-slate-700">
            <input type="checkbox" name="bloqueados" value="1" defaultChecked={filters.onlyBlocked} />
            Só bloqueados
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="h-10 rounded-xl bg-arena-navy-950 px-4 text-sm font-semibold text-white hover:bg-arena-navy-800"
            >
              Filtrar
            </button>
            {filtered && (
              <Link
                href="/admin/campeonatos"
                className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Limpar
              </Link>
            )}
          </div>
        </form>
        {items.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="Nenhum campeonato encontrado"
            description={
              filtered
                ? "Ajuste os filtros para ver outros campeonatos."
                : "Os campeonatos criados pelas arenas aparecem aqui."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th scope="col" className="px-5 py-3 font-semibold">Código</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Campeonato</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Arena</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Data</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Inscritos</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Bilheteria</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className={cn("border-b border-slate-100 align-top", item.blocked_at && "bg-rose-50/60")}
                  >
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-500">{item.code}</td>
                    <td className="px-5 py-3">
                      <Link
                        href={`/admin/campeonatos/${item.id}`}
                        className="font-bold text-arena-navy-950 underline-offset-2 hover:underline"
                      >
                        {item.name || "Sem nome"}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {item.sports.length > 0 ? item.sports.join(", ") : "Sem modalidade"}
                      </p>
                    </td>
                    <td className="px-5 py-3 text-slate-700">{item.arena_name}</td>
                    <td className="px-5 py-3 text-slate-700">{formatChampionshipPeriod(item.starts_at, item.ends_at)}</td>
                    <td className="px-5 py-3">
                      <div className="flex flex-col gap-1">
                        <ChampionshipStatusBadge status={item.status} />
                        {item.blocked_at && (
                          <span
                            title={item.blocked_reason ?? undefined}
                            className="inline-flex w-fit items-center rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800"
                          >
                            Bloqueado
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-700">
                      <strong className="text-arena-navy-950">{occupancyLabel(item.registrations, item.capacity)}</strong>
                      <p className="text-xs text-slate-500">
                        {item.registration_open ? "Inscrições abertas" : "Inscrições fechadas"}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                      {item.ticketing_enabled ? (
                        <>
                          <strong className="text-arena-navy-950">{item.tickets_sold}</strong>{" "}
                          {item.tickets_sold === 1 ? "vendido" : "vendidos"}
                          {item.tickets_available !== undefined && item.tickets_available !== null && (
                            <p className="text-xs text-slate-500">
                              {plural(item.tickets_available, "disponível", "disponíveis")}
                            </p>
                          )}
                        </>
                      ) : (
                        <span aria-label="Sem bilheteria" className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <nav
            aria-label="Paginação de campeonatos"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 text-sm font-semibold"
          >
            <span className="text-slate-500">
              Página {Math.min(filters.page, pages)} de {pages} · {total} campeonatos
            </span>
            <div className="flex gap-3 text-orange-800">
              {filters.page > 1 && <Link href={pageHref(filters, Math.min(filters.page - 1, pages))}>Anterior</Link>}
              {filters.page < pages && <Link href={pageHref(filters, filters.page + 1)}>Próxima</Link>}
            </div>
          </nav>
        )}
      </Panel>
    </DashboardPage>
  )
}
