import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { UserPlus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipDate } from '@/modules/championships/datetime'
import { REGISTRATION_STATUS_LABEL } from '@/modules/championships/labels'
import { AcceptGuestInvite } from '@/modules/athlete-events/components/AcceptGuestInvite'
import { cardClass, mutedText, pageContainer, primaryButton, secondaryButton } from '@/modules/athlete-events/components/styles'
import { EVENTS_MY_REGISTRATIONS, championshipPath, guestInvitePath, isUuid, signInPath, signUpPath } from '@/modules/athlete-events/paths'
import { getAuthState, getGuestInvite } from '@/modules/athlete-events/server'

export const metadata: Metadata = { title: 'Convite | Arena Digital', robots: { index: false, follow: false } }

type PageProps = { params: Promise<{ token: string }> }

const ACTIVE_STATUSES = new Set(['confirmed', 'pending_payment'])

export default async function GuestInvitePage({ params }: PageProps) {
  const { token } = await params
  if (!isUuid(token)) notFound()
  const [invite, auth] = await Promise.all([getGuestInvite(token), getAuthState()])

  if (!invite && auth.athlete) redirect(EVENTS_MY_REGISTRATIONS)
  if (!invite) {
    return (
      <div className={cn(pageContainer, 'max-w-xl py-10')}>
        <div className={cn(cardClass, 'space-y-4 p-6 text-center')}>
          <h1 className="font-heading text-xl font-bold text-arena-navy-800">Convite não encontrado</h1>
          <p className={mutedText}>O link pode estar errado ou a vaga já foi vinculada a uma conta. Se foi a sua, ela está em “Minhas inscrições”.</p>
          <div className="flex justify-center">
            <Link href={EVENTS_MY_REGISTRATIONS} className={secondaryButton}>
              Ver minhas inscrições
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const { championship, category } = invite
  const active = ACTIVE_STATUSES.has(invite.status)
  const date = formatChampionshipDate(championship.starts_at)
  const here = guestInvitePath(token)

  return (
    <div className={cn(pageContainer, 'max-w-xl py-10')}>
      <div className={cn(cardClass, 'space-y-5 p-6')}>
        <div className="space-y-2 text-center">
          <UserPlus className="mx-auto h-10 w-10 text-arena-button" />
          <h1 className="font-heading text-xl font-bold text-arena-navy-800">Você foi inscrito como convidado</h1>
          <p className={mutedText}>
            {invite.registrant_name ? `${invite.registrant_name} inscreveu ` : 'Você foi inscrito como '}
            <strong className="text-arena-navy-800">{invite.guest_name}</strong>
            {invite.registrant_name ? ' na inscrição abaixo.' : '.'}
          </p>
        </div>
        <dl className="space-y-2 rounded-lg bg-arena-navy-800/[0.03] p-4 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-arena-navy-800/60">Campeonato</dt>
            <dd className="text-right font-semibold text-arena-navy-800">
              <Link href={championshipPath(championship.id)} className="hover:text-arena-button">
                {championship.name}
              </Link>
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-arena-navy-800/60">Categoria</dt>
            <dd className="text-right font-semibold text-arena-navy-800">
              {category.name}
              {invite.team_name ? ` · ${invite.team_name}` : ''}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-arena-navy-800/60">Onde e quando</dt>
            <dd className="text-right font-semibold text-arena-navy-800">{[championship.arena_name, date].filter(Boolean).join(' · ')}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-arena-navy-800/60">Situação</dt>
            <dd className="text-right font-semibold text-arena-navy-800">{REGISTRATION_STATUS_LABEL[invite.status]}</dd>
          </div>
        </dl>
        {!active ? (
          <p className={cn(mutedText, 'text-center')}>Esta inscrição não está mais ativa.</p>
        ) : auth.athlete ? (
          <div className="space-y-3">
            <p className={mutedText}>Vincule a vaga à sua conta para acompanhar a chave, os horários e a credencial em “Minhas inscrições”.</p>
            <AcceptGuestInvite token={token} />
          </div>
        ) : (
          <div className="space-y-3">
            <p className={mutedText}>Você joga mesmo sem conta. Para acompanhar a chave e os horários pelo site, entre ou crie sua conta de atleta e vincule a vaga.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link href={signInPath(here)} className={cn(primaryButton, 'flex-1')}>
                Entrar
              </Link>
              <Link href={signUpPath(here)} className={cn(secondaryButton, 'flex-1')}>
                Criar conta
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
