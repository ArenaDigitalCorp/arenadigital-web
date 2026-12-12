'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Eye, Lock, Medal, Plus, Search, Ticket, Trophy, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { arenaDataTable } from '@/lib/arena-data-table'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { SITUATION_LABEL } from '../labels'
import {
  ANY,
  PAGE_SIZES,
  PERIOD_LABEL,
  REGISTRATION_FILTER_LABEL,
  SITUATION_FILTERS,
  filterChampionships,
  formatListPeriod,
  hasActiveFilters,
  listCharges,
  listKpis,
  listSports,
  nextListSearch,
  pageList,
  paginate,
  parseListQuery,
  sortChampionships,
  type ListQuery,
  type PeriodFilter,
  type RegistrationFilter,
  type SortKey,
} from '../list-view'
import type { ChampionshipListItem, LocationKind } from '../types'
import { ChampionshipActionsMenu } from './ChampionshipActionsMenu'
import { ChampionshipStatusBadge, badgeClass } from './ChampionshipStatusBadge'
import { CircuitStageBadge } from './CircuitStageBadge'

const pinnedActions =
  '@min-[44rem]:sticky @min-[44rem]:right-0 @min-[44rem]:z-10 @min-[44rem]:bg-(--actions-bg) @min-[44rem]:shadow-[inset_1px_0_0_var(--color-slate-200),-16px_0_16px_-16px_rgba(15,23,42,0.28)]'
const cancelledRowBackground = '[--actions-bg:color-mix(in_srgb,var(--color-slate-50)_70%,var(--color-white))]'
const hoveredRowBackground = 'group-hover:[--actions-bg:color-mix(in_srgb,var(--color-slate-50)_60%,var(--color-white))]'
const primaryButton = 'bg-arena-button hover:bg-arena-button-hover text-white font-semibold shadow-sm'
const selectTrigger = 'h-10 w-full border-slate-300'

const PLACE_LABEL: Record<LocationKind, string> = {
  arena: 'Na arena',
  other: 'Outro endereço',
  to_confirm: 'Local a confirmar',
}

interface Column {
  id: SortKey
  title: string
  render: (item: ChampionshipListItem) => React.ReactNode
}

export function ChampionshipsPageClient({
  arenaId,
  championships,
  now,
}: {
  arenaId: string
  championships: ChampionshipListItem[]
  now: number
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const currentSearch = searchParams.toString()
  const query = useMemo(() => parseListQuery(searchParams), [searchParams])
  const [search, setSearch] = useState(query.q)
  const base = `/dashboard/campeonatos/${arenaId}`

  function update(changes: Record<string, string | null>, keepPage = false) {
    const next = nextListSearch(currentSearch, changes, keepPage)
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false })
  }

  function clearFilters() {
    setSearch('')
    router.replace(pathname, { scroll: false })
  }

  useEffect(() => {
    if (search === query.q) return
    const timer = setTimeout(() => {
      const next = nextListSearch(currentSearch, { q: search })
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false })
    }, 250)
    return () => clearTimeout(timer)
  }, [search, query.q, currentSearch, pathname, router])

  const kpis = useMemo(() => listKpis(championships, now), [championships, now])
  const sports = useMemo(() => listSports(championships), [championships])
  const sorted = useMemo(
    () => sortChampionships(filterChampionships(championships, query, now), query.sort, query.direction, now),
    [championships, query, now],
  )
  const page = paginate(sorted, query.page, query.perPage)
  const filtered = hasActiveFilters(query)

  const columns: Column[] = [
    {
      id: 'codigo',
      title: 'Código',
      render: item => <span className="whitespace-nowrap font-mono text-[12px] tracking-tight text-arena-navy-800/70">{item.code}</span>,
    },
    {
      id: 'nome',
      title: 'Nome',
      render: item => (
        <div className="w-64 min-w-full leading-tight">
          <Link
            href={item.status === 'draft' ? `${base}/novo?campeonato=${item.id}` : `${base}/${item.id}`}
            className="line-clamp-2 font-bold text-arena-navy-800 hover:text-arena-button hover:underline"
          >
            {item.name || 'Sem nome'}
          </Link>
          <p className="mt-0.5 text-xs text-arena-navy-800/50">{PLACE_LABEL[item.location_kind]}</p>
          {item.circuit_stage && <CircuitStageBadge arenaId={arenaId} stage={item.circuit_stage} className="mt-1" />}
        </div>
      ),
    },
    {
      id: 'status',
      title: 'Status',
      render: item => (
        <span className="inline-flex flex-wrap items-center gap-1">
          <ChampionshipStatusBadge
            status={item.status}
            startsAt={item.starts_at}
            registrationState={item.registration_state}
            archivedAt={item.archived_at}
            now={now}
          />
          {item.blocked_at && (
            <span title={item.blocked_reason ?? undefined} className={cn(badgeClass, 'gap-1 bg-red-600 text-white')}>
              <Lock className="h-3 w-3" />
              Bloqueado
            </span>
          )}
        </span>
      ),
    },
    {
      id: 'modalidades',
      title: 'Modalidade',
      render: item => <span className="text-sm">{item.sports.join(', ') || '—'}</span>,
    },
    {
      id: 'data',
      title: 'Data do campeonato',
      render: item => <span className="whitespace-nowrap">{formatListPeriod(item.starts_at, item.ends_at)}</span>,
    },
    {
      id: 'inscricoes',
      title: 'Período de inscrições',
      render: item =>
        item.categories_count === 0 ? (
          <span className="text-xs text-arena-navy-800/40">Sem inscrição</span>
        ) : (
          <span className="whitespace-nowrap">{formatListPeriod(item.registration_opens_at, item.registration_closes_at)}</span>
        ),
    },
    {
      id: 'inscritos',
      title: 'Inscritos',
      render: item => (
        <div className="whitespace-nowrap leading-tight">
          <span className="font-bold">{item.confirmed + item.pending}</span>
          {item.capacity !== null && <span className="font-medium text-arena-navy-800/45"> / {item.capacity}</span>}
          {item.pending > 0 && (
            <p className="text-xs text-amber-600">
              {item.pending} {item.pending === 1 ? 'pendente' : 'pendentes'}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'cobranca',
      title: 'Valor arrecadado',
      render: item => {
        const charges = listCharges(item)
        if (!charges.registration && !charges.tickets) return <span className="text-xs text-arena-navy-800/40">Gratuito</span>
        return (
          <div className="leading-tight">
            <div className="flex flex-col items-start gap-1">
              {charges.registration && (
                <span title="Inscrição paga" className={cn(badgeClass, 'gap-1 bg-teal-50 text-teal-700')}>
                  <Wallet className="h-3 w-3" /> Inscrição
                </span>
              )}
              {charges.tickets && (
                <span title="Bilheteria" className={cn(badgeClass, 'gap-1 bg-orange-50 text-orange-700')}>
                  <Ticket className="h-3 w-3" /> Ingressos
                </span>
              )}
            </div>
            <p className="mt-1 whitespace-nowrap text-xs font-semibold text-arena-navy-800/60">{formatCurrency(item.collected_amount)}</p>
          </div>
        )
      },
    },
  ]

  return (
    <TooltipProvider>
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-arena-navy-800">Campeonatos</h1>
          <p className="text-muted-foreground">Competições com várias modalidades, categorias e níveis dentro de um evento principal.</p>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Campeonatos ativos', value: kpis.active },
            { label: 'Inscrições abertas', value: kpis.open },
            { label: 'Em andamento', value: kpis.inProgress },
            { label: 'Rascunhos', value: kpis.drafts },
          ].map(kpi => (
            <div key={kpi.label} className="rounded-lg border border-slate-100 bg-white px-4 py-3 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-widest text-arena-navy-800/45">{kpi.label}</p>
              <p className="text-2xl font-black text-arena-navy-800">{kpi.value}</p>
            </div>
          ))}
        </div>

        <Card className="gap-0 rounded-lg border border-slate-100 bg-white px-6 py-6 shadow-sm">
          <div className="mb-6 flex flex-col gap-3">
            <div className="flex w-full flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-heading text-xl font-bold text-arena-navy-800">Campeonatos cadastrados</h3>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={`${base}/circuitos`}>
                    <Medal className="mr-1 h-4 w-4" /> Circuitos
                  </Link>
                </Button>
                <Button asChild size="sm" className={primaryButton}>
                  <Link href={`${base}/novo`}>
                    <Plus className="mr-1 h-4 w-4" /> Novo campeonato
                  </Link>
                </Button>
              </div>
            </div>
            <ListFilters
              query={query}
              search={search}
              sports={sports}
              filtered={filtered}
              onSearch={setSearch}
              onChange={update}
              onClear={clearFilters}
            />
          </div>

          {championships.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-arena-navy-800/5 text-arena-navy-800/50">
                <Trophy className="h-6 w-6" />
              </span>
              <p className="font-heading text-lg font-bold text-arena-navy-800">Nenhum campeonato cadastrado ainda</p>
              <p className="max-w-md text-sm text-arena-navy-800/55">Crie o primeiro e acompanhe inscrições, chaves e resultados por aqui.</p>
              <Button asChild className={primaryButton}>
                <Link href={`${base}/novo`}>
                  <Plus className="mr-1 h-4 w-4" /> Novo campeonato
                </Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="@container overflow-x-auto">
                <table className={arenaDataTable.table}>
                  <thead>
                    <tr className={arenaDataTable.theadRow}>
                      {columns.map(column => (
                        <th key={column.id} className={cn(arenaDataTable.th, 'first:pl-4')}>
                          <SortButton
                            column={column}
                            query={query}
                            onSort={key =>
                              update({ ord: `${key}:${query.sort === key && query.direction === 'asc' ? 'desc' : 'asc'}` }, true)
                            }
                          />
                        </th>
                      ))}
                      <th className={cn(arenaDataTable.thRight, 'pr-4', pinnedActions, '[--actions-bg:var(--color-white)]')}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.rows.length === 0 ? (
                      <tr>
                        <td colSpan={columns.length + 1} className={arenaDataTable.emptyCell}>
                          Nenhum resultado para esses filtros.{' '}
                          <button type="button" className="font-semibold text-arena-button hover:underline" onClick={clearFilters}>
                            Limpar filtros
                          </button>
                        </td>
                      </tr>
                    ) : (
                      page.rows.map(item => (
                        <tr
                          key={item.id}
                          className={cn('group', arenaDataTable.tbodyRow, item.status === 'cancelled' && 'bg-slate-50/70 text-arena-navy-800/60')}
                        >
                          {columns.map(column => (
                            <td key={column.id} className={cn(arenaDataTable.td, 'first:pl-4')}>
                              {column.render(item)}
                            </td>
                          ))}
                          <td
                            className={cn(
                              arenaDataTable.tdRight,
                              'pr-4',
                              pinnedActions,
                              item.status === 'cancelled' ? cancelledRowBackground : '[--actions-bg:var(--color-white)]',
                              hoveredRowBackground,
                            )}
                          >
                            <div className="flex items-center justify-end gap-1">
                              <IconLink label="Visualizar campeonato" href={`${base}/${item.id}`}>
                                <Eye className="h-4 w-4" />
                              </IconLink>
                              <ChampionshipActionsMenu arenaId={arenaId} item={item} />
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={page.page}
                pageCount={page.pageCount}
                first={page.first}
                last={page.last}
                total={sorted.length}
                perPage={query.perPage}
                onPage={value => update({ pag: value > 1 ? String(value) : null }, true)}
                onPerPage={value => update({ pp: value === PAGE_SIZES[0] ? null : String(value) })}
              />
            </>
          )}
        </Card>
      </div>
    </TooltipProvider>
  )
}

function ListFilters({
  query,
  search,
  sports,
  filtered,
  onSearch,
  onChange,
  onClear,
}: {
  query: ListQuery
  search: string
  sports: string[]
  filtered: boolean
  onSearch: (value: string) => void
  onChange: (changes: Record<string, string | null>, keepPage?: boolean) => void
  onClear: () => void
}) {
  return (
    <div className="flex w-full flex-wrap items-center gap-3">
      <div className="relative w-full max-w-xs">
        <Input
          placeholder="Buscar por nome ou código"
          aria-label="Buscar por nome ou código"
          className="h-10 w-full rounded-md border-slate-300 pl-3 pr-10 text-sm text-arena-navy-800 shadow-none placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-[#20B2AA]"
          value={search}
          onChange={event => onSearch(event.target.value)}
        />
        <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>
      <Select value={query.status} onValueChange={value => onChange({ status: value })}>
        <SelectTrigger className={cn(selectTrigger, 'sm:w-48')} aria-label="Filtrar por status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Todos os status</SelectItem>
          {SITUATION_FILTERS.map(situation => (
            <SelectItem key={situation} value={situation}>
              {SITUATION_LABEL[situation]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={query.sport} onValueChange={value => onChange({ mod: value })}>
        <SelectTrigger className={cn(selectTrigger, 'sm:w-48')} aria-label="Filtrar por modalidade">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Todas as modalidades</SelectItem>
          {sports.map(sport => (
            <SelectItem key={sport} value={sport}>
              {sport}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={query.period} onValueChange={value => onChange({ periodo: value, de: null, ate: null })}>
        <SelectTrigger className={cn(selectTrigger, 'sm:w-48')} aria-label="Filtrar por período">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(PERIOD_LABEL) as PeriodFilter[]).map(period => (
            <SelectItem key={period} value={period}>
              {PERIOD_LABEL[period]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {query.period === 'personalizado' && (
        <div className="flex items-center gap-2">
          <Input type="date" aria-label="De" value={query.from} onChange={event => onChange({ de: event.target.value })} className="h-10 w-40 border-slate-300" />
          <span className="text-xs text-arena-navy-800/50">até</span>
          <Input type="date" aria-label="Até" value={query.to} onChange={event => onChange({ ate: event.target.value })} className="h-10 w-40 border-slate-300" />
        </div>
      )}
      <Select value={query.registration} onValueChange={value => onChange({ insc: value })}>
        <SelectTrigger className={cn(selectTrigger, 'sm:w-52')} aria-label="Filtrar por situação das inscrições">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Inscrições: todas</SelectItem>
          {(Object.keys(REGISTRATION_FILTER_LABEL) as RegistrationFilter[]).map(state => (
            <SelectItem key={state} value={state}>
              Inscrições: {REGISTRATION_FILTER_LABEL[state].toLowerCase()}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {filtered && (
        <button type="button" onClick={onClear} className="text-xs font-semibold text-arena-button hover:underline">
          Limpar filtros
        </button>
      )}
    </div>
  )
}

function SortButton({ column, query, onSort }: { column: Column; query: ListQuery; onSort: (key: SortKey) => void }) {
  const active = query.sort === column.id
  const Icon = active ? (query.direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
  return (
    <button
      type="button"
      onClick={() => onSort(column.id)}
      aria-label={`Ordenar por ${column.title}`}
      className={cn('inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-arena-navy-800', active && 'text-arena-navy-800')}
    >
      {column.title}
      <Icon className={cn('h-3 w-3', active ? 'opacity-100' : 'opacity-40')} />
    </button>
  )
}

function Pagination({
  page,
  pageCount,
  first,
  last,
  total,
  perPage,
  onPage,
  onPerPage,
}: {
  page: number
  pageCount: number
  first: number
  last: number
  total: number
  perPage: number
  onPage: (page: number) => void
  onPerPage: (perPage: number) => void
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p aria-live="polite" className="text-xs text-arena-navy-800/60">
          Exibindo {first}–{last} de {total}
        </p>
        <label className="flex items-center gap-2 text-xs text-arena-navy-800/60">
          Por página
          <select
            aria-label="Campeonatos por página"
            value={perPage}
            onChange={event => onPerPage(Number(event.target.value))}
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-arena-navy-800 focus-visible:outline-teal-600"
          >
            {PAGE_SIZES.map(size => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>
      {total > 0 && (
        <nav aria-label="Paginação de campeonatos" className="flex flex-wrap items-center gap-1">
          <Button type="button" variant="outline" size="icon" aria-label="Página anterior" className="h-8 w-8 bg-white" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {pageList(page, pageCount).map((value, index) =>
            value === 'ellipsis' ? (
              <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-slate-400">
                …
              </span>
            ) : (
              <Button
                key={value}
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Página ${value}`}
                aria-current={value === page ? 'page' : undefined}
                onClick={() => onPage(value)}
                className={cn(
                  'h-8 min-w-8 px-2 text-xs',
                  value === page ? 'border-transparent bg-arena-navy-800 text-white hover:bg-arena-navy-800/90 hover:text-white' : 'bg-white',
                )}
              >
                {value}
              </Button>
            ),
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Próxima página"
            className="h-8 w-8 bg-white"
            disabled={page >= pageCount}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </nav>
      )}
    </div>
  )
}

function IconLink({ label, href, children }: { label: string; href: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button asChild variant="ghost" size="icon" className="h-8 w-8 bg-slate-100 text-arena-navy-800/70 hover:bg-slate-200">
          <Link href={href} aria-label={label}>
            {children}
          </Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  )
}
