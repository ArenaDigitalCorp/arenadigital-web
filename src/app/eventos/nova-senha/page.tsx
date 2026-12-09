import type { Metadata } from 'next'
import { AuthCard } from '@/modules/athlete-events/components/AuthCard'
import { NewPasswordForm, RecoveryLinkMissing } from '@/modules/athlete-events/components/PasswordRecoveryForms'
import { getAuthState } from '@/modules/athlete-events/server'

export const metadata: Metadata = { title: 'Nova senha | Campeonatos Arena Digital' }

export default async function EventsNewPasswordPage() {
  const { signedIn } = await getAuthState()
  return <AuthCard title="Criar nova senha">{signedIn ? <NewPasswordForm /> : <RecoveryLinkMissing />}</AuthCard>
}
