import { Trophy } from 'lucide-react'
import type { PublicChampionshipListItem } from '../types'
import { ChampionshipCard } from './ChampionshipCard'

const gridClass = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
const sectionTitle = 'mb-3 flex items-center gap-2 font-heading text-xl font-bold text-arena-navy-800'

interface ShowcaseSectionsProps {
  happening: PublicChampionshipListItem[]
  upcoming: PublicChampionshipListItem[]
  finished: PublicChampionshipListItem[]
  cancelled: PublicChampionshipListItem[]
}

export function ShowcaseSections({ happening, upcoming, finished, cancelled }: ShowcaseSectionsProps) {
  return (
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
  )
}
