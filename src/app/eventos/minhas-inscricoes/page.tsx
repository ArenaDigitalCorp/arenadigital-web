import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { cn } from '@/lib/utils'
import { MyRegistrationsList } from '@/modules/athlete-events/components/MyRegistrationsList'
import { NotificationsPanel } from '@/modules/athlete-events/components/NotificationsPanel'
import { wideContainer } from '@/modules/athlete-events/components/styles'
import { AthleteEventsError } from '@/modules/athlete-events/errors'
import { EVENTS_MY_REGISTRATIONS, signInPath } from '@/modules/athlete-events/paths'
import { getAuthState, listMyNotifications, listMyRegistrations, listMyTicketOrders } from '@/modules/athlete-events/server'
import type { BuyerTicketOrder, ChampionshipNotificationList, MyRegistration } from '@/modules/athlete-events/types'

export const metadata: Metadata = { title: 'Minhas inscrições e ingressos | Arena Digital' }

const NOTIFICATIONS_SHOWN = 12

async function loadOrError<T>(load: () => Promise<T>, empty: T): Promise<{ data: T; error: string | null }> {
  try {
    return { data: await load(), error: null }
  } catch (error) {
    if (error instanceof AthleteEventsError) return { data: empty, error: error.message }
    throw error
  }
}

async function loadMyArea() {
  const loadedAt = Date.now()
  const [registrations, orders, notifications] = await Promise.all([
    loadOrError<MyRegistration[]>(listMyRegistrations, []),
    loadOrError<BuyerTicketOrder[]>(listMyTicketOrders, []),
    loadOrError<ChampionshipNotificationList | null>(() => listMyNotifications(NOTIFICATIONS_SHOWN), null),
  ])
  return { registrations, orders, notifications, loadedAt }
}

export default async function MyRegistrationsPage() {
  const { athlete } = await getAuthState()
  if (!athlete) redirect(signInPath(EVENTS_MY_REGISTRATIONS))
  const { registrations, orders, notifications, loadedAt: now } = await loadMyArea()
  const listError = registrations.error ?? orders.error
  return (
    <div className={cn(wideContainer, 'py-8')}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <div>
            <h1 className="font-heading text-3xl font-black text-arena-navy-800">Minhas inscrições e ingressos</h1>
            <p className="text-sm text-arena-navy-800/55">Acompanhe suas inscrições, ingressos, pagamentos e chaves.</p>
          </div>
          {listError && <p className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-sm text-arena-navy-800/60">{listError}</p>}
          {(!listError || registrations.data.length + orders.data.length > 0) && <MyRegistrationsList registrations={registrations.data} orders={orders.data} now={now} />}
        </div>
        <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
          <NotificationsPanel notifications={notifications.data} error={notifications.error} />
        </aside>
      </div>
    </div>
  )
}
