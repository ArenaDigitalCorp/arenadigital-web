import type { Metadata } from 'next'
import { AuthCard } from '@/modules/athlete-events/components/AuthCard'
import { SignUpForm } from '@/modules/athlete-events/components/SignUpForm'
import { singleParam } from '@/modules/athlete-events/paths'

export const metadata: Metadata = { title: 'Criar conta | Campeonatos Arena Digital' }

export default async function EventsSignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = singleParam((await searchParams).next)
  return (
    <AuthCard title="Criar conta de atleta" description="Com a conta você se inscreve em campeonatos e também acessa o aplicativo Arena Digital.">
      <SignUpForm next={next} />
    </AuthCard>
  )
}
