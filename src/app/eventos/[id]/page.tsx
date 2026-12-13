import type { Metadata } from 'next'
import { cache, type ComponentType, type ReactNode } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { CalendarDays, ChevronRight, Clock, ExternalLink, Info, Mail, MapPin, Phone, ScrollText, Ticket, Trophy, Users } from 'lucide-react'
import { maskPhone } from '@/lib/brasil-document'
import { cn } from '@/lib/utils'
import { formatChampionshipPeriod } from '@/modules/championships/datetime'
import { hasDoubleCategory } from '@/modules/championships/final-eligibility'
import { ChampionshipStatusBadge } from '@/modules/championships/components/ChampionshipStatusBadge'
import type { CategoryRegistrationState, PublicTicketType } from '@/modules/championships/types'
import { CategoryCard } from '@/modules/athlete-events/components/CategoryCard'
import { FinalEligibilityNotice } from '@/modules/athlete-events/components/FinalEligibilityNotice'
import { ChampionshipCover } from '@/modules/athlete-events/components/ChampionshipCover'
import { ShareActions } from '@/modules/athlete-events/components/ShareActions'
import { wideContainer } from '@/modules/athlete-events/components/styles'
import { TicketPurchaseProvider, TicketPurchaseTrigger, type PendingTicketOrderLink } from '@/modules/athlete-events/components/TicketPurchase'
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
import { stageCircuitLabel } from '@/modules/athlete-events/circuit-showcase'
import { championshipMetadata } from '@/modules/athlete-events/metadata'
import {
  EVENTS_HOME,
  EVENTS_MY_REGISTRATIONS,
  arenaPath,
  circuitPath,
  isUuid,
  publicBracketVisible,
  publicChampionshipPath,
  registrationPath,
  requestedChampionshipPath,
  withSearchParams,
} from '@/modules/athlete-events/paths'
import { getAuthState, getPublicChampionship, listMyRegistrations, listMyTicketOrders } from '@/modules/athlete-events/server'
import {
  LOW_STOCK_THRESHOLD,
  TICKET_STATE_CLASS,
  TICKET_STATE_LABEL,
  chargedTicketTypes,
  pendingTicketOrders,
  shortLocalDate,
  ticketUnitCents,
  ticketsHeldByType,
  type BuyerDraft,
} from '@/modules/athlete-events/ticket-cart'
import { ticketPriceLabel } from '@/modules/athlete-events/ticket-orders'
import type { PublicChampionshipDetail } from '@/modules/athlete-events/types'

type PageProps = {
  params: Promise<{ id: string; slug?: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const REGISTRATION_SUMMARY: Record<CategoryRegistrationState, string> = {
  open: 'Inscrições abertas',
  soon: 'Inscrições em breve',
  closed: 'Inscrições encerradas',
  sold_out: 'Inscrições esgotadas',
  archived: 'Inscrições encerradas',
}

const loadChampionship = cache(async (id: string) => (isUuid(id) ? getPublicChampionship(id) : null))

const PRIMARY_CTA = 'flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-arena-button px-6 text-base font-bold text-white transition hover:bg-arena-button-hover'
const OUTLINE_CTA =
  'flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-arena-navy-800 transition hover:bg-slate-50'
const SECTION_CTA =
  'mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-arena-button px-5 text-sm font-semibold text-white transition hover:bg-arena-button-hover sm:w-auto'
const MOBILE_CTA = 'flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-arena-button text-base font-bold text-white active:scale-[0.99]'

interface Viewer {
  isAthlete: boolean
  registered: Set<string>
  held: Record<string, number>
  pendingOrders: PendingTicketOrderLink[]
  buyer: BuyerDraft
  loadedAt: number
}

async function loadViewer(championshipId: string): Promise<Viewer> {
  const loadedAt = Date.now()
  const { athlete } = await getAuthState()
  if (!athlete) return { isAthlete: false, registered: new Set<string>(), held: {}, pendingOrders: [], buyer: { name: '', email: '' }, loadedAt }
  const [registrations, orders] = await Promise.all([listMyRegistrations().catch(() => []), listMyTicketOrders().catch(() => [])])
  return {
    isAthlete: true,
    registered: activeCategoryIds(registrationsForChampionship(registrations, championshipId), loadedAt),
    held: Object.fromEntries(ticketsHeldByType(orders, championshipId, loadedAt)),
    pendingOrders: pendingTicketOrders(orders, championshipId, loadedAt).map(order => ({ id: order.id, code: order.code })),
    buyer: { name: athlete.name, email: athlete.email },
    loadedAt,
  }
}

function ticketSalesNote(type: PublicTicketType) {
  const parts: string[] = []
  if (type.state === 'on_sale' && type.available > 0 && type.available <= LOW_STOCK_THRESHOLD) parts.push(`Últimos ${type.available}!`)
  if (type.state === 'soon') parts.push(`Vendas a partir de ${shortLocalDate(type.sales_starts_on)}`)
  else if (type.sales_ends_on) parts.push(`Vendas até ${shortLocalDate(type.sales_ends_on)}`)
  if (type.usage_rules?.trim()) parts.push(type.usage_rules.trim())
  return parts.join(' · ')
}

function TicketTypeCard({ type }: { type: PublicTicketType }) {
  const onSale = type.state === 'on_sale'
  const subtitle = [type.category_label, type.lot_label].filter(part => part?.trim()).join(' · ')
  const note = ticketSalesNote(type)
  return (
    <li className={cn('relative overflow-hidden rounded-xl border p-4', onSale ? 'border-slate-200 bg-white' : 'border-slate-100 bg-slate-50')}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-arena-navy-800">{type.name}</p>
          {subtitle && <p className="text-xs text-arena-navy-800/50">{subtitle}</p>}
        </div>
        <span className={cn('shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold', TICKET_STATE_CLASS[type.state])}>{TICKET_STATE_LABEL[type.state]}</span>
      </div>
      <p className={cn('mt-2 text-2xl font-black', onSale ? 'text-arena-navy-800' : 'text-arena-navy-800/40 line-through')}>{ticketPriceLabel(ticketUnitCents(type))}</p>
      {type.description?.trim() && <p className="mt-1 text-xs text-arena-navy-800/60">{type.description}</p>}
      {note && <p className="mt-2 text-[11px] text-arena-navy-800/45">{note}</p>}
    </li>
  )
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return championshipMetadata(await loadChampionship((await params).id).catch(() => null))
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

export default async function ChampionshipPage({ params, searchParams }: PageProps) {
  const requested = await params
  const championship = await loadChampionship(requested.id)
  if (!championship) notFound()
  const canonicalPath = publicChampionshipPath(championship)
  if (requestedChampionshipPath(requested) !== canonicalPath) redirect(withSearchParams(canonicalPath, await searchParams))
  const arenaHref = championship.arena.slug ? arenaPath(championship.arena.slug) : null
  const viewer = await loadViewer(championship.id)
  const { registered, loadedAt: now } = viewer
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
  const ticketing = championship.ticketing?.enabled ? championship.ticketing : null
  const ticketTypes = chargedTicketTypes(
    (ticketing?.types ?? []).filter(type => type.active).sort((a, b) => a.position - b.position),
    Boolean(ticketing?.online_payment),
  )
  const ticketsOnSale = championship.status !== 'cancelled' && Boolean(ticketing?.sales_open) && ticketTypes.some(type => type.state === 'on_sale')
  const hasMobileCta = Boolean(registerHref) || ticketsOnSale

  return (
    <TicketPurchaseProvider
      championshipId={championship.id}
      championshipHref={canonicalPath}
      types={ticketsOnSale ? ticketTypes : []}
      isAthlete={viewer.isAthlete}
      held={viewer.held}
      buyer={viewer.buyer}
      pendingOrders={viewer.pendingOrders}
    >
      <div className={cn(wideContainer, 'space-y-6 py-8', hasMobileCta && 'pb-28 lg:pb-8')}>
        {hasMobileCta && (
          <div className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white/95 p-3 backdrop-blur lg:hidden">
            {registerHref ? (
              <Link href={registerHref} className={MOBILE_CTA}>
                Inscrever-se
              </Link>
            ) : (
              <TicketPurchaseTrigger className={MOBILE_CTA}>
                <Ticket className="h-5 w-5" />
                Comprar ingressos
              </TicketPurchaseTrigger>
            )}
          </div>
        )}

        <nav aria-label="Trilha" className="flex flex-wrap items-center gap-1 text-xs text-arena-navy-800/55">
          <Link href={EVENTS_HOME} className="hover:text-arena-navy-800">
            Eventos
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link href={arenaHref ?? EVENTS_HOME} className="hover:text-arena-navy-800">
            {arenaHref ? championship.arena.name : 'Campeonatos'}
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
              {championship.circuit && (
                <Link
                  href={circuitPath(championship.circuit.id)}
                  className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-full bg-amber-100/95 px-2.5 py-0.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-50"
                >
                  <span className="truncate">{stageCircuitLabel(championship.circuit)}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                </Link>
              )}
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
              {championship.final_eligibility && (
                <div className="mb-4">
                  <FinalEligibilityNotice
                    eligibility={championship.final_eligibility}
                    hasDouble={hasDoubleCategory(categories)}
                    rankingHref={championship.circuit ? circuitPath(championship.circuit.id) : null}
                  />
                </div>
              )}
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
                      bracketVisible={publicBracketVisible(championship.status, category)}
                      showSport={sports.length > 1}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-arena-navy-800/45">Nenhuma categoria disponível.</p>
              )}
            </DetailSection>

            {ticketTypes.length > 0 && (
              <DetailSection title="Ingressos para o público" icon={Ticket} id="ingressos">
                <p className="-mt-2 mb-3 text-sm text-arena-navy-800/55">O ingresso dá acesso ao local; não é inscrição na competição.</p>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {ticketTypes.map(type => (
                    <TicketTypeCard key={type.id} type={type} />
                  ))}
                </ul>
                {ticketsOnSale && (
                  <TicketPurchaseTrigger className={SECTION_CTA}>
                    <Ticket className="h-4 w-4" />
                    Comprar ingressos
                  </TicketPurchaseTrigger>
                )}
              </DetailSection>
            )}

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
                <div className="space-y-2">
                  <Link href={registerHref} className={PRIMARY_CTA}>
                    Inscrever-se
                  </Link>
                  {ticketsOnSale && (
                    <TicketPurchaseTrigger className={OUTLINE_CTA}>
                      <Ticket className="h-4 w-4" />
                      Ingressos para o público
                    </TicketPurchaseTrigger>
                  )}
                </div>
              ) : ticketsOnSale ? (
                <div className="space-y-2">
                  <TicketPurchaseTrigger className={PRIMARY_CTA}>
                    <Ticket className="h-5 w-5" />
                    Comprar ingressos
                  </TicketPurchaseTrigger>
                  {alreadyRegistered && (
                    <Link href={EVENTS_MY_REGISTRATIONS} className="block text-center text-xs font-semibold text-teal-700 hover:underline">
                      Você já está inscrito. Ver minhas inscrições
                    </Link>
                  )}
                </div>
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
                  <span className="text-arena-navy-800/55">
                    Organização ·{' '}
                    {arenaHref ? (
                      <Link href={arenaHref} className="font-semibold text-arena-button hover:underline">
                        {championship.arena.name}
                      </Link>
                    ) : (
                      championship.arena.name
                    )}
                  </span>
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
    </TicketPurchaseProvider>
  )
}
