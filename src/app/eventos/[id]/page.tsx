import type { Metadata } from 'next'
import { cache, type ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, Mail, MapPin, Phone, Trophy, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipPeriod } from '@/modules/championships/datetime'
import { STATUS_LABEL } from '@/modules/championships/labels'
import { CategoryCard } from '@/modules/athlete-events/components/CategoryCard'
import { cardClass, mutedText, pageContainer, pillClass } from '@/modules/athlete-events/components/styles'
import { activeCategoryIds, arenaAddress, bannerStyle, registrationsForChampionship } from '@/modules/athlete-events/format'
import { EVENTS_HOME, isUuid } from '@/modules/athlete-events/paths'
import { getAuthState, getPublicChampionship, listMyRegistrations } from '@/modules/athlete-events/server'
import type { PublicChampionshipDetail } from '@/modules/athlete-events/types'

type PageProps = { params: Promise<{ id: string }> }

const loadChampionship = cache(async (id: string) => (isUuid(id) ? getPublicChampionship(id) : null))

async function registeredCategoryIds(championshipId: string) {
  const { athlete } = await getAuthState()
  if (!athlete) return new Set<string>()
  const registrations = await listMyRegistrations().catch(() => [])
  return activeCategoryIds(registrationsForChampionship(registrations, championshipId))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const championship = await loadChampionship((await params).id).catch(() => null)
  return championship ? { title: `${championship.name} | Arena Digital`, description: championship.description?.slice(0, 160) ?? undefined } : {}
}

function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={cn(cardClass, 'space-y-3 p-5')}>
      <h2 className="font-heading text-lg font-bold text-arena-navy-800">{title}</h2>
      {children}
    </section>
  )
}

function locationLines(championship: PublicChampionshipDetail) {
  if (championship.location_kind === 'to_confirm') return ['Local a confirmar']
  if (championship.location_kind === 'other') return [championship.location_details ?? 'Local informado pela organização']
  return [championship.arena.name, arenaAddress(championship.arena), championship.location_details].filter((line): line is string => Boolean(line))
}

export default async function ChampionshipPage({ params }: PageProps) {
  const { id } = await params
  const championship = await loadChampionship(id)
  if (!championship) notFound()
  const registered = await registeredCategoryIds(championship.id)
  const banner = bannerStyle(championship.banner_url)
  const period = formatChampionshipPeriod(championship.starts_at, championship.ends_at)
  const acceptsRegistrations = championship.status === 'published'
  const organizer = championship.organizer_display_name ?? championship.arena.name
  const contactPhone = championship.contact_phone ?? championship.arena.phone

  return (
    <div className="pb-12">
      <div className="relative bg-arena-navy-800 bg-cover bg-center" style={banner}>
        <div className="bg-gradient-to-t from-arena-navy-800 via-arena-navy-800/80 to-arena-navy-800/40">
          <div className={cn(pageContainer, 'space-y-4 py-10 text-white sm:py-14')}>
            <Link href={EVENTS_HOME} className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="h-4 w-4" />
              Campeonatos
            </Link>
            {!banner && <Trophy className="h-10 w-10 text-white/40" />}
            <div className="space-y-2">
              {championship.status !== 'published' && <span className={cn(pillClass, 'bg-white/15 text-white')}>{STATUS_LABEL[championship.status]}</span>}
              <h1 className="font-heading text-3xl font-bold leading-tight sm:text-4xl">{championship.name}</h1>
              <p className="text-sm text-white/80">Organização: {organizer}</p>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/90">
              {period && (
                <li className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4" />
                  {period}
                </li>
              )}
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                {locationLines(championship)[0]}
              </li>
              {championship.target_audience && (
                <li className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  {championship.target_audience}
                  {championship.age_range_label ? ` · ${championship.age_range_label}` : ''}
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>

      <div className={cn(pageContainer, 'grid gap-6 pt-8 lg:grid-cols-[minmax(0,1fr)_320px]')}>
        <div className="min-w-0 space-y-6">
          {championship.status === 'cancelled' && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Este campeonato foi cancelado pela organização.</p>
          )}
          {championship.description?.trim() && (
            <InfoSection title="Sobre o campeonato">
              <p className="whitespace-pre-line text-sm leading-relaxed text-arena-navy-800/80">{championship.description}</p>
            </InfoSection>
          )}
          <section className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-heading text-xl font-bold text-arena-navy-800">Categorias</h2>
              {championship.max_entries_per_athlete && (
                <p className={mutedText}>
                  Cada atleta pode se inscrever em até {championship.max_entries_per_athlete} {championship.max_entries_per_athlete === 1 ? 'categoria' : 'categorias'}.
                </p>
              )}
            </div>
            {championship.categories.length ? (
              <div className="space-y-4">
                {championship.categories.map(category => (
                  <CategoryCard
                    key={category.id}
                    championshipId={championship.id}
                    category={category}
                    registered={registered.has(category.id)}
                    acceptsRegistrations={acceptsRegistrations}
                  />
                ))}
              </div>
            ) : (
              <p className={cn(cardClass, 'p-6 text-center', mutedText)}>Nenhuma categoria disponível.</p>
            )}
          </section>
          {championship.regulation?.trim() && (
            <InfoSection title="Regulamento">
              <p className="whitespace-pre-line text-sm leading-relaxed text-arena-navy-800/80">{championship.regulation}</p>
            </InfoSection>
          )}
          {championship.cancellation_policy?.trim() && (
            <InfoSection title="Política de cancelamento">
              <p className="whitespace-pre-line text-sm leading-relaxed text-arena-navy-800/80">{championship.cancellation_policy}</p>
            </InfoSection>
          )}
        </div>

        <aside className="space-y-6">
          <InfoSection title="Local">
            <ul className="space-y-1 text-sm text-arena-navy-800/80">
              {locationLines(championship).map(line => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </InfoSection>
          {(contactPhone || championship.contact_email) && (
            <InfoSection title="Contato">
              <ul className="space-y-2 text-sm text-arena-navy-800/80">
                {contactPhone && (
                  <li className="flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0" />
                    <a href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`} className="hover:underline">
                      {contactPhone}
                    </a>
                  </li>
                )}
                {championship.contact_email && (
                  <li className="flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0" />
                    <a href={`mailto:${championship.contact_email}`} className="break-all hover:underline">
                      {championship.contact_email}
                    </a>
                  </li>
                )}
              </ul>
            </InfoSection>
          )}
        </aside>
      </div>
    </div>
  )
}
