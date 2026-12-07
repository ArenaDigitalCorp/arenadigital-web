import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TicketOrderPayment } from '@/modules/athlete-events/components/TicketOrderPayment'
import { cardClass, mutedText, pageContainer } from '@/modules/athlete-events/components/styles'
import { AthleteEventsError } from '@/modules/athlete-events/errors'
import { EVENTS_MY_REGISTRATIONS, isUuid, signInPath, ticketOrderPaymentPath } from '@/modules/athlete-events/paths'
import { getAuthState, getMyTicketOrderPayment } from '@/modules/athlete-events/server'
import type { TicketOrderPaymentView } from '@/modules/athlete-events/types'

export const metadata: Metadata = { title: 'Pagamento dos ingressos | Arena Digital' }

type PageProps = { params: Promise<{ id: string }> }

async function loadPayment(orderId: string): Promise<{ view: TicketOrderPaymentView | null; error: string | null }> {
  try {
    return { view: await getMyTicketOrderPayment(orderId), error: null }
  } catch (error) {
    if (error instanceof AthleteEventsError) return { view: null, error: error.message }
    throw error
  }
}

export default async function TicketOrderPaymentPage({ params }: PageProps) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const { athlete } = await getAuthState()
  if (!athlete) redirect(signInPath(ticketOrderPaymentPath(id)))
  const { view, error } = await loadPayment(id)
  if (!view && !error) notFound()

  return (
    <div className={cn(pageContainer, 'max-w-lg space-y-6 py-10')}>
      <div className="space-y-2">
        <Link href={EVENTS_MY_REGISTRATIONS} className="inline-flex items-center gap-1.5 text-sm font-semibold text-arena-navy-800/70 hover:text-arena-navy-800">
          <ArrowLeft className="h-4 w-4" />
          Minhas inscrições e ingressos
        </Link>
        <h1 className="font-heading text-2xl font-bold text-arena-navy-800 sm:text-3xl">Pagamento dos ingressos</h1>
        {view && <p className={mutedText}>{view.order.championship.name}</p>}
      </div>
      {view ? <TicketOrderPayment initial={view} /> : <p className={cn(cardClass, 'p-8 text-center', mutedText)}>{error}</p>}
    </div>
  )
}
