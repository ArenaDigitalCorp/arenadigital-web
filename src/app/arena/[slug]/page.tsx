import type { Metadata } from 'next'
import { cache } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ChevronRight, ExternalLink, MapPin, Phone } from 'lucide-react'
import { maskPhone } from '@/lib/brasil-document'
import { ChampionshipCover } from '@/modules/athlete-events/components/ChampionshipCover'
import { ShareActions } from '@/modules/athlete-events/components/ShareActions'
import { ShowcaseSections } from '@/modules/athlete-events/components/ShowcaseSections'
import { wideContainer } from '@/modules/athlete-events/components/styles'
import { arenaAddress, cityLabel, mapsSearchUrl } from '@/modules/athlete-events/format'
import { arenaMetadata } from '@/modules/athlete-events/metadata'
import { EVENTS_HOME, arenaPath, isArenaSlug } from '@/modules/athlete-events/paths'
import { getPublicArenaChampionships } from '@/modules/athlete-events/server'
import { splitShowcase } from '@/modules/athlete-events/showcase'
import type { PublicArenaPage } from '@/modules/athlete-events/types'

type PageProps = { params: Promise<{ slug: string }> }

const PAGE_SIZE = 50
const MAX_PAGES = 4

const loadArenaPage = cache(async (slug: string): Promise<(PublicArenaPage & { loadedAt: number }) | null> => {
  if (!isArenaSlug(slug)) return null
  const loadedAt = Date.now()
  const first = await getPublicArenaChampionships(slug, { limit: PAGE_SIZE, offset: 0 })
  if (!first) return null
  const championships = [...first.championships]
  for (let page = 1; page < MAX_PAGES && championships.length === page * PAGE_SIZE; page += 1) {
    const next = await getPublicArenaChampionships(slug, { limit: PAGE_SIZE, offset: page * PAGE_SIZE })
    if (!next) break
    championships.push(...next.championships)
  }
  return { arena: first.arena, championships: [...new Map(championships.map(item => [item.id, item])).values()], loadedAt }
})

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const page = await loadArenaPage(slug.toLowerCase()).catch(() => null)
  return arenaMetadata(page?.arena ?? null)
}

export default async function ArenaPage({ params }: PageProps) {
  const { slug } = await params
  const normalized = slug.toLowerCase()
  const page = await loadArenaPage(normalized)
  if (!page) notFound()
  if (slug !== page.arena.slug) redirect(arenaPath(page.arena.slug))
  const { arena } = page
  const sections = splitShowcase(page.championships, page.loadedAt)
  const address = [arenaAddress(arena), cityLabel(arena)].filter(Boolean).join(' · ')
  const mapUrl = mapsSearchUrl([arena.name, [arena.address, arena.number].filter(Boolean).join(', '), arena.neighborhood, cityLabel(arena)])

  return (
    <div className="space-y-8 pb-12">
      <div className={`${wideContainer} space-y-6 pt-8`}>
        <nav aria-label="Trilha" className="flex flex-wrap items-center gap-1 text-xs text-arena-navy-800/55">
          <Link href={EVENTS_HOME} className="hover:text-arena-navy-800">
            Eventos
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span aria-current="page" className="truncate font-semibold text-arena-navy-800">
            {arena.name}
          </span>
        </nav>

        <ChampionshipCover name={arena.name} bannerUrl={arena.banner_url} className="rounded-3xl" iconClassName="h-24 w-24">
          <div className="flex min-h-[220px] flex-col justify-end bg-gradient-to-t from-black/70 via-black/25 to-transparent p-6 sm:min-h-[260px] sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8e3d]">Campeonatos da arena</p>
            <h1 className="mt-2 font-heading text-3xl font-black leading-tight text-white sm:text-4xl">{arena.name}</h1>
          </div>
        </ChampionshipCover>

        <div className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-5 text-sm shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-3">
            {address && (
              <p className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-arena-navy-800/40" />
                <span className="text-arena-navy-800/70">
                  {address}
                  {mapUrl && (
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-2 inline-flex items-center gap-1 font-semibold text-arena-button hover:underline"
                    >
                      Ver no mapa
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </span>
              </p>
            )}
            {arena.phone && (
              <p className="flex gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-arena-navy-800/40" />
                <a href={`tel:${arena.phone.replace(/[^\d+]/g, '')}`} className="text-arena-navy-800/70 hover:underline">
                  {maskPhone(arena.phone)}
                </a>
              </p>
            )}
          </div>
          <ShareActions name={arena.name} />
        </div>
      </div>

      <div className={`${wideContainer} space-y-8`}>
        <ShowcaseSections {...sections} />
      </div>
    </div>
  )
}
