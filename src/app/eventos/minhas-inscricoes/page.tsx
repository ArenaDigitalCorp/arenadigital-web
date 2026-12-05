import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { cn } from '@/lib/utils'
import { MyRegistrationsList } from '@/modules/athlete-events/components/MyRegistrationsList'
import { cardClass, mutedText, pageContainer } from '@/modules/athlete-events/components/styles'
import { AthleteEventsError } from '@/modules/athlete-events/errors'
import { EVENTS_MY_REGISTRATIONS, signInPath } from '@/modules/athlete-events/paths'
import { getAuthState, listMyRegistrations } from '@/modules/athlete-events/server'
import type { MyRegistration } from '@/modules/athlete-events/types'

export const metadata: Metadata = { title: 'Minhas inscrições | Arena Digital' }

async function loadRegistrations(): Promise<{ registrations: MyRegistration[]; error: string | null }> {
  try {
    return { registrations: await listMyRegistrations(), error: null }
  } catch (error) {
    if (error instanceof AthleteEventsError) return { registrations: [], error: error.message }
    throw error
  }
}

export default async function MyRegistrationsPage() {
  const { athlete } = await getAuthState()
  if (!athlete) redirect(signInPath(EVENTS_MY_REGISTRATIONS))
  const { registrations, error } = await loadRegistrations()
  return (
    <div className={cn(pageContainer, 'max-w-3xl space-y-6 py-10')}>
      <div className="space-y-2">
        <h1 className="font-heading text-2xl font-bold text-arena-navy-800 sm:text-3xl">Minhas inscrições</h1>
        <p className={mutedText}>Acompanhe suas inscrições, prazos de pagamento e chaves.</p>
      </div>
      {error ? <p className={cn(cardClass, 'p-8 text-center', mutedText)}>{error}</p> : <MyRegistrationsList registrations={registrations} />}
    </div>
  )
}
