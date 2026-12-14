import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { hasDoubleCategory } from '@/modules/championships/final-eligibility'
import { REGISTRATION_STATE_LABEL } from '@/modules/championships/labels'
import { FinalEligibilityNotice } from '@/modules/athlete-events/components/FinalEligibilityNotice'
import { RegistrationForm, RegistrationStatusCard } from '@/modules/athlete-events/components/RegistrationForm'
import { cardClass, mutedText, pageContainer, secondaryButton } from '@/modules/athlete-events/components/styles'
import { activeCategoryIds, categoryDetails, formatFee, isActiveRegistration, registrationsForChampionship } from '@/modules/athlete-events/format'
import { championshipPath, circuitPath, isUuid, registrationPath, signInPath, singleParam } from '@/modules/athlete-events/paths'
import { getAuthState, getPublicChampionship, listMyRegistrations } from '@/modules/athlete-events/server'

export const metadata: Metadata = { title: 'Inscrição | Arena Digital' }

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function Notice({ championshipId, children }: { championshipId: string; children: ReactNode }) {
  return (
    <div className={cn(cardClass, 'space-y-4 p-6 text-center')}>
      <div className="text-sm text-arena-navy-800">{children}</div>
      <div className="flex justify-center">
        <Link href={championshipPath(championshipId)} className={secondaryButton}>
          Voltar ao campeonato
        </Link>
      </div>
    </div>
  )
}

export default async function RegistrationPage({ params, searchParams }: PageProps) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const requestedCategory = singleParam((await searchParams).categoria)
  const categoryId = isUuid(requestedCategory) ? requestedCategory : null
  const { athlete } = await getAuthState()
  if (!athlete) redirect(signInPath(registrationPath(id, categoryId)))

  const championship = await getPublicChampionship(id)
  if (!championship) notFound()
  const registrations = registrationsForChampionship(await listMyRegistrations(), championship.id)
  const registered = activeCategoryIds(registrations)
  const category = championship.categories.find(item => item.id === categoryId) ?? null
  const activeRegistration = category ? registrations.find(item => item.category.id === category.id && isActiveRegistration(item)) : undefined
  const openCategories = championship.status === 'published' ? championship.categories.filter(item => item.registration_state === 'open') : []

  const cancelled = championship.status === 'cancelled'
  let content: ReactNode
  if (cancelled) {
    content = <Notice championshipId={championship.id}>Este campeonato foi cancelado.</Notice>
  } else if (!category) {
    content = openCategories.length ? (
      <div className={cn(cardClass, 'space-y-4 p-6')}>
        <p className="text-sm font-semibold text-arena-navy-800">Escolha a categoria</p>
        <ul className="space-y-2">
          {openCategories.map(item => (
            <li key={item.id}>
              <Link
                href={registrationPath(championship.id, item.id)}
                className="flex items-center justify-between gap-3 rounded-lg border border-arena-navy-800/10 px-4 py-3 transition hover:bg-arena-navy-800/[0.03]"
              >
                <span className="min-w-0">
                  <span className="block font-semibold text-arena-navy-800">{item.name}</span>
                  <span className="block truncate text-xs text-arena-navy-800/60">{categoryDetails(item).join(' · ')}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-arena-navy-800">{registered.has(item.id) ? 'Inscrito' : formatFee(item.fee)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    ) : (
      <Notice championshipId={championship.id}>Nenhuma categoria deste campeonato está com inscrições abertas.</Notice>
    )
  } else if (activeRegistration) {
    content = <RegistrationStatusCard championshipId={championship.id} registration={activeRegistration} />
  } else if (championship.status !== 'published' || category.registration_state !== 'open') {
    content = (
      <Notice championshipId={championship.id}>
        <strong>{category.name}</strong>: {championship.status === 'published' ? REGISTRATION_STATE_LABEL[category.registration_state].toLowerCase() : 'inscrições encerradas'}.
      </Notice>
    )
  } else {
    content = <RegistrationForm championshipId={championship.id} category={category} guestEmailRequired={Boolean(championship.circuit)} />
  }

  return (
    <div className={cn(pageContainer, 'max-w-2xl space-y-6 py-10')}>
      <div className="space-y-2">
        <Link href={championshipPath(championship.id)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-arena-navy-800/70 hover:text-arena-navy-800">
          <ArrowLeft className="h-4 w-4" />
          {championship.name}
        </Link>
        <h1 className="font-heading text-2xl font-bold text-arena-navy-800 sm:text-3xl">Inscrição</h1>
        <p className={mutedText}>Confira a categoria e confirme sua participação.</p>
      </div>
      {championship.final_eligibility && !activeRegistration && !cancelled && (
        <FinalEligibilityNotice
          eligibility={championship.final_eligibility}
          hasDouble={hasDoubleCategory(championship.categories)}
          rankingHref={championship.circuit ? circuitPath(championship.circuit.id) : null}
        />
      )}
      {content}
    </div>
  )
}
