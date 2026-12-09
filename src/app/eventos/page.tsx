import { ChampionshipShowcase } from '@/modules/athlete-events/components/ChampionshipShowcase'
import { AthleteEventsError } from '@/modules/athlete-events/errors'
import { listPublicChampionships } from '@/modules/athlete-events/server'
import type { PublicChampionshipListItem } from '@/modules/athlete-events/types'

const PAGE_SIZE = 50
const MAX_PAGES = 4

async function loadShowcase(): Promise<{ items: PublicChampionshipListItem[]; error: string | null; loadedAt: number }> {
  const items: PublicChampionshipListItem[] = []
  const loadedAt = Date.now()
  try {
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const batch = await listPublicChampionships({ limit: PAGE_SIZE, offset: page * PAGE_SIZE })
      items.push(...batch)
      if (batch.length < PAGE_SIZE) break
    }
    return { items: [...new Map(items.map(item => [item.id, item])).values()], error: null, loadedAt }
  } catch (error) {
    if (error instanceof AthleteEventsError) return { items, error: items.length ? null : error.message, loadedAt }
    throw error
  }
}

export default async function EventsHomePage() {
  const { items, error, loadedAt } = await loadShowcase()
  return <ChampionshipShowcase items={items} now={loadedAt} error={error} />
}
