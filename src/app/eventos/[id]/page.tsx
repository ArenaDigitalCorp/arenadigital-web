import type { Metadata } from 'next'
import { cache, type ComponentType, type ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, ChevronRight, Clock, ExternalLink, Info, Mail, MapPin, Phone, ScrollText, Trophy, Users } from 'lucide-react'
import { maskPhone } from '@/lib/brasil-document'
import { cn } from '@/lib/utils'
import { formatChampionshipPeriod } from '@/modules/championships/datetime'
import { ChampionshipStatusBadge } from '@/modules/championships/components/ChampionshipStatusBadge'
import type { CategoryRegistrationState } from '@/modules/championships/types'
import { CategoryCard } from '@/modules/athlete-events/components/CategoryCard'
import { ChampionshipCover } from '@/modules/athlete-events/components/ChampionshipCover'
import { ShareActions } from '@/modules/athlete-events/components/ShareActions'
import { wideContainer } from '@/modules/athlete-events/components/styles'
import {
  activeCategoryIds,
  arenaAddress,
  championshipFeeLabel,
  championshipRegistrationState,
  championshipSports,
  cityLabel,
  formatWeekdayDate,
  mapsSearchUrl,
  openCategoryIds,
  registrationWindowLabel,
  registrationsForChampionship,
} from '@/modules/athlete-events/format'
import { EVENTS_HOME, EVENTS_MY_REGISTRATIONS, isUuid, registrationPath } from '@/modules/athlete-events/paths'
import { getAuthState, getPublicChampionship, listMyRegistrations } from '@/modules/athlete-events/server'
import type { PublicChampionshipDetail } from '@/modules/athlete-events/types'

type PageProps = { params: Promise<{ id: string }> }

const REGISTRATION_SUMMARY: Record<CategoryRegistrationState, string> = {
  open: 'Inscrições abertas',
  soon: 'Inscrições em breve',
  closed: 'Inscrições encerradas',
  sold_out: 'Inscrições esgotadas',
  archived: 'Inscrições encerradas',
}

const loadChampionship = cache(async (id: string) => (isUuid(id) ? getPublicChampionship(id) : null))

async function loadViewer(championshipId: string) {
  const loadedAt = Date.now()
  const { athlete } = await getAuthState()
  if (!athlete) return { registered: new Set<string>(), loadedAt }
  const registrations = await listMyRegistrations().catch(() => [])
  return { registered: activeCategoryIds(registrationsForChampionship(registrations, championshipId), loadedAt), loadedAt }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const championship = await loadChampionship((await params).id).catch(() => null)
  return championship ? { title: `${championship.name} | Arena Digital`, description: championship.description?.slice(0, 160) ?? undefined } : {}
}

function DetailSection({ title, icon: Icon, id, children }: { title: string; icon: ComponentType<{ className?: string }>; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 font-heading text-lg font-bold text-arena-navy-800">
        <Icon className="h-5 w-5 text-arena-button" />
        {title}
      </h2>
      {children}
    </section>
  )
}

function Collapsible({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-lg border border-slate-200">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-bold text-arena-navy-800">
        {title}
        <ChevronRight className="h-4 w-4 text-arena-navy-800/40 transition-transform group-open:rotate-90" />
      </summary>
      <div className="whitespace-pre-line border-t border-slate-100 px-4 py-3 text-sm text-arena-navy-800/75">{children}</div>
    </details>
  )
}

function placeName(championship: PublicChampionshipDetail) {
  if (championship.location_kind === 'to_confirm') return 'Local a confirmar'
  if (championship.location_kind === 'other') return championship.location_details ?? 'Local informado pela organização'
  return championship.arena.name
}

function placeDetails(championship: PublicChampionshipDetail) {
  if (championship.location_kind !== 'arena') return null
  const { arena } = championship
  return [arenaAddress(arena), cityLabel(arena), championship.location_details].filter(Boolean).join(' · ') || 'Endereço no perfil da arena'
}

function placeMapUrl(championship: PublicChampionshipDetail) {
  if (championship.location_kind === 'to_confirm') return null
  if (championship.location_kind === 'other') return mapsSearchUrl([championship.location_details])
  const { arena } = championship
  return mapsSearchUrl([arena.name, [arena.address, arena.number].filter(Boolean).join(', '), arena.neighborhood, cityLabel(arena)])
}

function closedNotice(championship: PublicChampionshipDetail, state: CategoryRegistrationState) {
  if (championship.status === 'cancelled') return 'Cancelado.'
  if (championship.status === 'finished') return 'Encerrado — confira os resultados.'
  return `${REGISTRATION_SUMMARY[state]}.`
}

export default async function ChampionshipPage({ params }: PageProps) {
  const { id } = await params
  const championship = await loadChampionship(id)
  if (!championship) notFound()
  const { registered, loadedAt: now } = await loadViewer(championship.id)
  const { categories } = championship
  const period = formatChampionshipPeriod(championship.starts_at, championship.ends_at)
  const weekday = formatWeekdayDate(championship.starts_at)
  const acceptsRegistrations = championship.status === 'published'
  const state = championshipRegistrationState(categories)
  const windowLabel = registrationWindowLabel(categories)
  const openIds = acceptsRegistrations ? openCategoryIds(categories, registered) : []
  const registerHref = openIds.length ? registrationPath(championship.id, openIds.length === 1 ? openIds[0] : null) : null
  const alreadyRegistered = !registerHref && acceptsRegistrations && state === 'open' && registered.size > 0
  const sports = championshipSports(categories)
  const organizer = championship.organizer_display_name ?? championship.arena.name
  const contactPhone = championship.contact_phone ?? championship.arena.phone
  const details = placeDetails(championship)
  const mapUrl = placeMapUrl(championship)
  const audience = [championship.target_audience, championship.age_range_label].filter(Boolean).join(' · ')

  return (
    <div className={cn(wideContainer, 'space-y-6 py-8', registerHref && 'pb-28 lg:pb-8')}>
      {registerHref && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white/95 p-3 backdrop-blur lg:hidden">
          <Link
            href={registerHref}
            className="flex h-12 flex-1 items-center justify-center rounded-xl bg-arena-button text-base font-bold text-white active:scale-[0.99]"
          >
            Inscrever-se
          </Link>
        </div>
      )}

      <nav aria-label="Trilha" className="flex flex-wrap items-center gap-1 text-xs text-arena-navy-800/55">
        <Link href={EVENTS_HOME} className="hover:text-arena-navy-800">
          Eventos
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={EVENTS_HOME} className="hover:text-arena-navy-800">
          Campeonatos
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span aria-current="page" className="truncate font-semibold text-arena-navy-800">
          {championship.name}
        </span>
      </nav>

      {championship.status === 'cancelled' && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-bold">Este campeonato foi cancelado.</p>
        </div>
      )}

      <ChampionshipCover name={championship.name} bannerUrl={championship.banner_url} className="rounded-3xl" iconClassName="h-28 w-28">
        <div className="flex min-h-[300px] flex-col justify-end bg-gradient-to-t from-black/70 via-black/25 to-transparent p-6 sm:min-h-[340px] sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-arena-navy-800">
              <Trophy className="h-3.5 w-3.5" />
              Campeonato
            </span>
            <ChampionshipStatusBadge status={championship.status} startsAt={championship.starts_at} registrationState={state} now={now} />
          </div>
          <h1 className="mt-3 max-w-3xl font-heading text-3xl font-black leading-tight text-white drop-shadow sm:text-5xl">{championship.name}</h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-white/90">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" />
              {period}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4" />
              {placeName(championship)}
            </span>
          </div>
        </div>
      </ChampionshipCover>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <DetailSection title="Sobre" icon={Info}>
            {championship.description?.trim() ? (
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-arena-navy-800/80">{championship.description}</p>
            ) : (
              <p className="text-sm text-arena-navy-800/45">A organização ainda não publicou a descrição.</p>
            )}
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              {sports.length > 0 && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-arena-navy-800/45">Modalidade</dt>
                  <dd className="font-semibold text-arena-navy-800">{sports.join(', ')}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-arena-navy-800/45">Público</dt>
                <dd className="font-semibold text-arena-navy-800">{audience || '—'}</dd>
              </div>
            </dl>
          </DetailSection>

          <DetailSection title={`Categorias (${categories.length})`} icon={Users} id="categorias">
            {championship.max_entries_per_athlete && (
              <p className="-mt-2 mb-2 text-xs text-arena-navy-800/55">
                Cada atleta pode se inscrever em até {championship.max_entries_per_athlete}{' '}
                {championship.max_entries_per_athlete === 1 ? 'categoria' : 'categorias'}.
              </p>
            )}
            {categories.length ? (
              <ul className="divide-y divide-slate-100">
                {categories.map(category => (
                  <CategoryCard
                    key={category.id}
                    championshipId={championship.id}
                    category={category}
                    registered={registered.has(category.id)}
                    acceptsRegistrations={acceptsRegistrations}
                    showSport={sports.length > 1}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-arena-navy-800/45">Nenhuma categoria disponível.</p>
            )}
          </DetailSection>

          <DetailSection title="Regulamento e informações" icon={ScrollText}>
            <div className="space-y-2">
              {championship.regulation?.trim() && (
                <Collapsible title="Regulamento" open>
                  {championship.regulation}
                </Collapsible>
              )}
              {championship.cancellation_policy?.trim() && <Collapsible title="Política de cancelamento">{championship.cancellation_policy}</Collapsible>}
              {!championship.regulation?.trim() && !championship.cancellation_policy?.trim() && (
                <p className="text-sm text-arena-navy-800/45">Sem informações adicionais.</p>
              )}
            </div>
          </DetailSection>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-wider text-arena-navy-800/45">Inscrição</p>
              <p className="text-2xl font-black text-arena-navy-800">{championshipFeeLabel(categories)}</p>
              <p className={cn('text-sm font-semibold', state === 'open' ? 'text-teal-600' : 'text-arena-navy-800/55')}>
                {REGISTRATION_SUMMARY[state]}
                {windowLabel ? ` · ${windowLabel}` : ''}
              </p>
            </div>
            {registerHref ? (
              <Link
                href={registerHref}
                className="flex h-12 w-full items-center justify-center rounded-lg bg-arena-button px-6 text-base font-bold text-white transition hover:bg-arena-button-hover"
              >
                Inscrever-se
              </Link>
            ) : alreadyRegistered ? (
              <Link
                href={EVENTS_MY_REGISTRATIONS}
                className="block rounded-lg bg-teal-50 px-3 py-2 text-center text-sm font-semibold text-teal-700 hover:bg-teal-100"
              >
                Você já está inscrito. Ver minhas inscrições
              </Link>
            ) : (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-center text-sm font-semibold text-arena-navy-800/60">{closedNotice(championship, state)}</p>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-100 bg-white p-5 text-sm shadow-sm">
            <div className="flex gap-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-arena-navy-800/40" />
              <p>
                <span className="block font-semibold text-arena-navy-800">{period}</span>
                {weekday && <span className="text-arena-navy-800/55">{weekday}</span>}
              </p>
            </div>
            <div className="flex gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-arena-navy-800/40" />
              <p>
                <span className="block font-semibold text-arena-navy-800">{placeName(championship)}</span>
                {details && <span className="text-arena-navy-800/55">{details}</span>}
                {mapUrl && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 flex items-center gap-1 text-xs font-semibold text-arena-button hover:underline"
                  >
                    Ver no mapa
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </p>
            </div>
            <div className="flex gap-3">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-arena-navy-800/40" />
              <p>
                <span className="block font-semibold text-arena-navy-800">{organizer}</span>
                <span className="text-arena-navy-800/55">Organização · {championship.arena.name}</span>
              </p>
            </div>
            {contactPhone && (
              <div className="flex gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-arena-navy-800/40" />
                <a href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`} className="text-arena-navy-800/70 hover:underline">
                  {maskPhone(contactPhone)}
                </a>
              </div>
            )}
            {championship.contact_email && (
              <div className="flex gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-arena-navy-800/40" />
                <a href={`mailto:${championship.contact_email}`} className="break-all text-arena-navy-800/70 hover:underline">
                  {championship.contact_email}
                </a>
              </div>
            )}
          </div>

          <ShareActions name={championship.name} />
        </aside>
      </div>
    </div>
  )
}
