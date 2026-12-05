import Link from 'next/link'
import { Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ChampionshipCard } from '@/modules/athlete-events/components/ChampionshipCard'
import { cardClass, mutedText, pageContainer } from '@/modules/athlete-events/components/styles'
import { AthleteEventsError } from '@/modules/athlete-events/errors'
import { EVENTS_HOME, singleParam } from '@/modules/athlete-events/paths'
import { listPublicChampionships } from '@/modules/athlete-events/server'
import type { PublicChampionshipListItem } from '@/modules/athlete-events/types'

const filterClass = 'rounded-full px-4 py-2 text-sm font-semibold transition'

async function loadChampionships(onlyOpen: boolean): Promise<{ items: PublicChampionshipListItem[]; error: string | null }> {
  try {
    return { items: await listPublicChampionships({ onlyOpen }), error: null }
  } catch (error) {
    if (error instanceof AthleteEventsError) return { items: [], error: error.message }
    throw error
  }
}

export default async function EventsHomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const onlyOpen = singleParam((await searchParams).abertos) === '1'
  const { items, error } = await loadChampionships(onlyOpen)
  return (
    <div className={cn(pageContainer, 'space-y-8 py-10')}>
      <div className="space-y-2">
        <h1 className="font-heading text-3xl font-bold text-arena-navy-800 sm:text-4xl">Campeonatos</h1>
        <p className={mutedText}>Escolha um campeonato, veja as categorias e garanta sua vaga.</p>
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="Filtro de campeonatos">
        <Link
          href={EVENTS_HOME}
          className={cn(filterClass, onlyOpen ? 'bg-white text-arena-navy-800 ring-1 ring-arena-navy-800/15 hover:bg-arena-navy-800/5' : 'bg-arena-navy-800 text-white')}
          aria-current={onlyOpen ? undefined : 'page'}
        >
          Todos
        </Link>
        <Link
          href={`${EVENTS_HOME}?abertos=1`}
          className={cn(filterClass, onlyOpen ? 'bg-arena-navy-800 text-white' : 'bg-white text-arena-navy-800 ring-1 ring-arena-navy-800/15 hover:bg-arena-navy-800/5')}
          aria-current={onlyOpen ? 'page' : undefined}
        >
          Inscrições abertas
        </Link>
      </nav>
      {error ? (
        <p className={cn(cardClass, 'p-8 text-center', mutedText)}>{error}</p>
      ) : items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(championship => (
            <ChampionshipCard key={championship.id} championship={championship} />
          ))}
        </div>
      ) : (
        <div className={cn(cardClass, 'space-y-3 p-10 text-center')}>
          <Trophy className="mx-auto h-10 w-10 text-arena-navy-800/30" />
          <p className={mutedText}>{onlyOpen ? 'Nenhum campeonato com inscrições abertas agora.' : 'Nenhum campeonato publicado ainda.'}</p>
        </div>
      )}
    </div>
  )
}
