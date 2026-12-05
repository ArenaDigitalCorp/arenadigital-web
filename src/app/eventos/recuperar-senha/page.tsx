import type { Metadata } from 'next'
import { AuthCard } from '@/modules/athlete-events/components/AuthCard'
import { ForgotPasswordForm } from '@/modules/athlete-events/components/PasswordRecoveryForms'
import { singleParam } from '@/modules/athlete-events/paths'

export const metadata: Metadata = { title: 'Recuperar senha | Campeonatos Arena Digital' }

const RECOVERY_LINK_NOTICE = 'O link expirou ou já foi usado. Peça um novo link abaixo.'

export default async function EventsForgotPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const notice = singleParam((await searchParams).aviso) === 'link' ? RECOVERY_LINK_NOTICE : null
  return (
    <AuthCard title="Recuperar senha" description="Informe o e-mail da sua conta para receber um link de nova senha.">
      <ForgotPasswordForm notice={notice} />
    </AuthCard>
  )
}
