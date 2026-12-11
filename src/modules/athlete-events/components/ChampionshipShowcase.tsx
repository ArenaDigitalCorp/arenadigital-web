'use client'

import { useMemo, useState } from 'react'
import { Search, Trophy } from 'lucide-react'
import { localDay } from '../format'
import {
  EMPTY_SHOWCASE_FILTERS,
  SHOWCASE_PERIOD_LABEL,
  hasShowcaseFilters,
  matchesShowcase,
  showcaseCities,
  showcaseSports,
  splitShowcase,
  type ShowcaseFilters,
  type ShowcasePeriod,
} from '../showcase'
import type { PublicChampionshipListItem } from '../types'
import { ChampionshipCard } from './ChampionshipCard'
import { EmptyState } from './EmptyState'
import { wideContainer } from './styles'

const selectClass = 'h-10 rounded-full border border-slate-200 bg-white px-3 text-sm text-arena-navy-800'
const gridClass = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
const sectionTitle = 'mb-3 flex items-center gap-2 font-heading text-xl font-bold text-arena-navy-800'

export function ChampionshipShowcase({ items, now, error }: { items: PublicChampionshipListItem[]; now: number; error: string | null }) {
  const [filters, setFilters] = useState<ShowcaseFilters>(EMPTY_SHOWCASE_FILTERS)
  const today = localDay(new Date(now).toISOString()) ?? new Date(now).toISOString().slice(0, 10)
  const sports = useMemo(() => showcaseSports(items), [items])
  const cities = useMemo(() => showcaseCities(items), [items])
  const filtering = hasShowcaseFilters(filters)
  const { happening, upcoming, finished, cancelled } = useMemo(
    () => splitShowcase(items.filter(item => matchesShowcase(item, filters, today)), now),
    [items, filters, today, now],
  )
  const setFilter = <K extends keyof ShowcaseFilters>(key: K, value: ShowcaseFilters[K]) => setFilters(current => ({ ...current, [key]: value }))
  const empty = happening.length + upcoming.length + finished.length + cancelled.length === 0

  return (
    <div className="space-y-8 pb-12">
      <section className="bg-gradient-to-br from-[#002b40] via-[#003b55] to-[#007793] py-8 text-white sm:py-12">
        <div className={wideContainer}>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8e3d]">Arena Digital · Eventos</p>
          <h1 className="mt-2 max-w-2xl font-heading text-3xl font-black leading-tight sm:text-5xl">O lugar onde você encontra seu evento ideal</h1>
          <p className="mt-3 max-w-xl text-white/75">Inscreva-se para competir ou garanta seu ingresso — tudo em poucos toques.</p>
          <div className="relative mt-6 max-w-xl">
            <input
              type="search"
              value={filters.query}
              onChange={event => setFilter('query', event.target.value)}
              placeholder="Buscar por nome, arena ou tipo"
              aria-label="Buscar eventos"
              className="h-12 w-full rounded-xl border-0 bg-white pl-4 pr-11 text-base text-arena-navy-800 outline-none placeholder:text-arena-navy-800/40 focus:ring-2 focus:ring-[#ff8e3d]"
            />
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-arena-navy-800/40" aria-hidden />
          </div>
        </div>
      </section>

      <div className={`${wideContainer} space-y-8`}>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Modalidade" value={filters.sport} onChange={event => setFilter('sport', event.target.value)} className={selectClass}>
            <option value="">Todas as modalidades</option>
            {sports.map(sport => (
              <option key={sport} value={sport}>
                {sport}
              </option>
            ))}
          </select>
          <select
            aria-label="Quando"
            value={filters.period}
            onChange={event => setFilter('period', event.target.value as ShowcasePeriod)}
            className={selectClass}
          >
            {(Object.keys(SHOWCASE_PERIOD_LABEL) as ShowcasePeriod[]).map(period => (
              <option key={period} value={period}>
                {SHOWCASE_PERIOD_LABEL[period]}
              </option>
            ))}
          </select>
          <select aria-label="Cidade" value={filters.city} onChange={event => setFilter('city', event.target.value)} className={selectClass}>
            <option value="">Todas as cidades</option>
            {cities.map(city => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
          {filtering && (
            <button type="button" className="text-sm font-semibold text-arena-button hover:underline" onClick={() => setFilters(EMPTY_SHOWCASE_FILTERS)}>
              Limpar
            </button>
          )}
        </div>

        {error ? (
          <div className="rounded-2xl bg-white">
            <EmptyState icon={Trophy} title="Não foi possível carregar os eventos" text={error} />
          </div>
        ) : empty ? (
          <div className="rounded-2xl bg-white">
            <EmptyState
              icon={Search}
              title={filtering ? 'Nada encontrado com esses filtros' : 'Nenhum evento publicado ainda'}
              text={filtering ? 'Tente outra data, cidade ou tipo.' : 'Quando as arenas publicarem, os eventos aparecem aqui.'}
            />
          </div>
        ) : (
          <>
            {happening.length > 0 && (
              <section>
                <h2 className={sectionTitle}>
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" aria-hidden />
                  Acontecendo agora
                </h2>
                <div className={gridClass}>
                  {happening.map(item => (
                    <ChampionshipCard key={item.id} championship={item} />
                  ))}
                </div>
              </section>
            )}
            {upcoming.length > 0 && (
              <section>
                <h2 className={sectionTitle}>Próximos ({upcoming.length})</h2>
                <div className={gridClass}>
                  {upcoming.map(item => (
                    <ChampionshipCard key={item.id} championship={item} />
                  ))}
                </div>
              </section>
            )}
            {finished.length > 0 && (
              <section>
                <h2 className={sectionTitle}>
                  <Trophy className="h-5 w-5 text-arena-button" aria-hidden />
                  Resultados recentes
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {finished.map(item => (
                    <ChampionshipCard key={item.id} championship={item} compact />
                  ))}
                </div>
              </section>
            )}
            {cancelled.length > 0 && (
              <section>
                <h2 className={sectionTitle}>Cancelados ({cancelled.length})</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {cancelled.map(item => (
                    <ChampionshipCard key={item.id} championship={item} compact />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
