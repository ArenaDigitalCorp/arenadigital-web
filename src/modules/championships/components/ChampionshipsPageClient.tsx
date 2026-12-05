'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, Loader2, Pencil, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DashboardTabs } from '@/components/dashboard/DashboardTabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { arenaDataTable } from '@/lib/arena-data-table'
import { formatCurrency } from '@/lib/format'
import { cn, normalizeString } from '@/lib/utils'
import { formatChampionshipPeriod } from '../datetime'
import { occupancyLabel } from '../labels'
import type { ChampionshipListItem } from '../types'
import { ChampionshipStatusBadge } from './ChampionshipStatusBadge'

type Filter = 'active' | 'draft' | 'closed' | 'all'

const FILTERS: Record<Filter, (item: ChampionshipListItem) => boolean> = {
  active: item => item.status === 'published' || item.status === 'in_progress',
  draft: item => item.status === 'draft',
  closed: item => item.status === 'finished' || item.status === 'cancelled',
  all: () => true,
}

function count(items: ChampionshipListItem[], filter: Filter) {
  return items.filter(FILTERS[filter]).length
}

export function ChampionshipsPageClient({ arenaId, championships }: { arenaId: string; championships: ChampionshipListItem[] }) {
  const router = useRouter()
  const [refreshing, startRefresh] = useTransition()
  const [filter, setFilter] = useState<Filter>(() => (count(championships, 'active') > 0 ? 'active' : 'all'))
  const [search, setSearch] = useState('')
  const base = `/dashboard/campeonatos/${arenaId}`

  const rows = useMemo(() => {
    const term = normalizeString(search.trim())
    return championships
      .filter(FILTERS[filter])
      .filter(item => !term || normalizeString(item.name).includes(term) || item.sports.some(sport => normalizeString(sport).includes(term)))
  }, [championships, filter, search])

  const editHref = (item: ChampionshipListItem) =>
    item.status === 'draft' ? `${base}/novo?campeonato=${item.id}` : `${base}/${item.id}?aba=configuracoes`

  return (
    <TooltipProvider>
      <div className="space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold text-arena-navy-800">Campeonatos</h1>
            <p className="text-muted-foreground">Crie, publique e acompanhe as inscrições dos campeonatos da arena.</p>
          </div>
          <div className="flex items-center gap-3">
            {refreshing && (
              <span className="flex items-center gap-1.5 text-xs text-arena-navy-800/50">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Atualizando…
              </span>
            )}
            <Button asChild className="bg-arena-button hover:bg-arena-button-hover text-white font-semibold shadow-sm">
              <Link href={`${base}/novo`}>
                <Plus className="mr-2 h-4 w-4" />
                Novo campeonato
              </Link>
            </Button>
          </div>
        </div>

        <DashboardTabs
          value={filter}
          onChange={setFilter}
          tabs={[
            { label: `Em andamento (${count(championships, 'active')})`, value: 'active' },
            { label: `Rascunhos (${count(championships, 'draft')})`, value: 'draft' },
            { label: `Encerrados (${count(championships, 'closed')})`, value: 'closed' },
            { label: `Todos (${championships.length})`, value: 'all' },
          ]}
        />

        <Card className="rounded-lg border border-slate-100 bg-white px-6 py-6 shadow-sm">
          <div className="mb-8 flex flex-col items-start gap-3">
            <div className="flex w-full flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-heading text-xl font-bold text-arena-navy-800">Campeonatos cadastrados</h3>
              <button
                type="button"
                onClick={() => startRefresh(() => router.refresh())}
                className="text-xs font-semibold text-arena-button hover:underline"
              >
                Atualizar lista
              </button>
            </div>
            <div className="relative w-full max-w-sm">
              <Input
                placeholder="Buscar por nome ou modalidade"
                className="h-10 w-full rounded-md border-slate-300 pl-3 pr-10 text-sm text-arena-navy-800 shadow-none placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-[#20B2AA]"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
              <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className={arenaDataTable.table}>
              <thead>
                <tr className={arenaDataTable.theadRow}>
                  <th className={arenaDataTable.th}>Nome</th>
                  <th className={arenaDataTable.th}>Modalidade</th>
                  <th className={arenaDataTable.th}>Data do campeonato</th>
                  <th className={arenaDataTable.th}>Período de inscrições</th>
                  <th className={arenaDataTable.th}>Vagas</th>
                  <th className={arenaDataTable.th}>Valor arrecadado</th>
                  <th className={arenaDataTable.thRight}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className={arenaDataTable.emptyCell}>
                      {championships.length === 0
                        ? 'Nenhum campeonato ainda. Clique em "Novo campeonato" para começar.'
                        : 'Nenhum campeonato encontrado com esses filtros.'}
                    </td>
                  </tr>
                ) : (
                  rows.map(item => (
                    <tr key={item.id} className={arenaDataTable.tbodyRow}>
                      <td className={arenaDataTable.tdBold}>
                        <Link href={`${base}/${item.id}`} className="hover:text-arena-button hover:underline">
                          {item.name}
                        </Link>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <ChampionshipStatusBadge status={item.status} />
                          {item.blocked_at && (
                            <span
                              title={item.blocked_reason ?? undefined}
                              className="inline-flex w-fit items-center whitespace-nowrap rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800"
                            >
                              Bloqueado
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={arenaDataTable.td}>
                        {item.sports.length === 0 ? (
                          <span className="text-xs text-arena-navy-800/35">Sem categorias</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {item.sports.map(sport => (
                              <span
                                key={sport}
                                className="inline-flex items-center whitespace-nowrap rounded-full bg-arena-navy-800/5 px-2.5 py-0.5 text-xs font-medium text-arena-navy-800"
                              >
                                {sport}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className={cn(arenaDataTable.td, 'whitespace-nowrap')}>
                        {formatChampionshipPeriod(item.starts_at, item.ends_at)}
                      </td>
                      <td className={cn(arenaDataTable.td, 'whitespace-nowrap')}>
                        {item.registration_opens_at || item.registration_closes_at
                          ? formatChampionshipPeriod(item.registration_opens_at, item.registration_closes_at)
                          : 'Sem prazo definido'}
                      </td>
                      <td className={cn(arenaDataTable.td, 'whitespace-nowrap')}>
                        {item.categories_count === 0 ? '—' : occupancyLabel(item.occupied, item.capacity)}
                      </td>
                      <td className={cn(arenaDataTable.td, 'whitespace-nowrap')}>{formatCurrency(item.collected_amount)}</td>
                      <td className={arenaDataTable.tdRight}>
                        <div className="flex items-center justify-end gap-2">
                          <IconLink
                            label="Ver campeonato"
                            href={`${base}/${item.id}`}
                            className="text-teal-600/60 bg-teal-50 hover:bg-teal-100 hover:text-teal-600"
                          >
                            <Eye className="h-4 w-4" />
                          </IconLink>
                          {item.status !== 'cancelled' && item.status !== 'finished' && (
                            <IconLink
                              label={item.status === 'draft' ? 'Continuar cadastro' : 'Editar campeonato'}
                              href={editHref(item)}
                              className="text-arena-navy-800/50 bg-arena-navy-800/5 hover:bg-arena-navy-800/10 hover:text-arena-navy-800"
                            >
                              <Pencil className="h-4 w-4" />
                            </IconLink>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </TooltipProvider>
  )
}

function IconLink({ label, href, className, children }: { label: string; href: string; className: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button asChild variant="ghost" size="icon" className={cn('h-8 w-8', className)}>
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
