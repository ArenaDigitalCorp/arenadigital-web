import type { Metadata } from 'next'
import { AuthCard } from '@/modules/athlete-events/components/AuthCard'
import { SignInForm } from '@/modules/athlete-events/components/SignInForm'
import { SIGN_IN_NOTICE_MESSAGE } from '@/modules/athlete-events/errors'
import { isSignInNotice, singleParam } from '@/modules/athlete-events/paths'

export const metadata: Metadata = { title: 'Entrar | Campeonatos Arena Digital' }

export default async function EventsSignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams
  const notice = singleParam(query.aviso)
  return (
    <AuthCard title="Entrar" description="Use sua conta de atleta da Arena Digital, a mesma do aplicativo.">
      <SignInForm next={singleParam(query.next)} notice={isSignInNotice(notice) ? SIGN_IN_NOTICE_MESSAGE[notice] : null} />
    </AuthCard>
  )
}
