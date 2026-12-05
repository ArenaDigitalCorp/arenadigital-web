'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { Loader2, MailCheck } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/browser'
import { STRONG_PASSWORD_HELP } from '@/lib/password-policy'
import { cn } from '@/lib/utils'
import { activateAthleteProfileAction } from '../actions'
import { EVENTS_FORGOT_PASSWORD, EVENTS_HOME, EVENTS_NEW_PASSWORD, EVENTS_SIGN_IN, authCallbackPath } from '../paths'
import { validateNewPassword, validatePartnerEmail } from '../validation'
import { errorBox, inputClass, labelClass, mutedText, noticeBox, primaryButton } from './styles'
import { PasswordInput } from './PasswordInput'

export function ForgotPasswordForm({ notice }: { notice: string | null }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const emailError = validatePartnerEmail(email)
    if (emailError) {
      setError(emailError)
      return
    }
    setError(null)
    setPending(true)
    const { error: resetError } = await supabase.auth
      .resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: new URL(authCallbackPath(EVENTS_NEW_PASSWORD), window.location.origin).toString(),
      })
      .catch(() => ({ error: new Error('network') }))
    setPending(false)
    if (resetError && resetError.message === 'network') {
      setError('Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.')
      return
    }
    setSent(true)
  }

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <MailCheck className="mx-auto h-12 w-12 text-teal-600" />
        <p className="text-sm text-arena-navy-800">Se houver uma conta com este e-mail, você vai receber um link para criar uma nova senha.</p>
        <Link href={EVENTS_SIGN_IN} className={cn(primaryButton, 'w-full')}>
          Voltar para o login
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {notice && !error && <p className={noticeBox}>{notice}</p>}
      <div className="space-y-1.5">
        <label htmlFor="forgot-email" className={labelClass}>
          E-mail
        </label>
        <input id="forgot-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className={inputClass} />
      </div>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <button type="submit" className={cn(primaryButton, 'w-full')} disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Enviar link
      </button>
      <p className="text-center text-sm text-arena-navy-800/70">
        <Link href={EVENTS_SIGN_IN} className="font-semibold text-arena-navy-800 hover:underline">
          Voltar para o login
        </Link>
      </p>
    </form>
  )
}

export function NewPasswordForm() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [backofficeAccount, setBackofficeAccount] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const validationError = validateNewPassword(password, confirmation)
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setPending(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) {
        setError(updateError.code === 'same_password' ? 'Escolha uma senha diferente da atual.' : 'Não foi possível salvar a nova senha. Peça um novo link e tente novamente.')
        setPending(false)
        return
      }
      const profile = await activateAthleteProfileAction()
      if (!profile.success) {
        await supabase.auth.signOut()
        setBackofficeAccount(profile.error)
        setPending(false)
        return
      }
      window.location.replace(EVENTS_HOME)
    } catch {
      setError('Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.')
      setPending(false)
    }
  }

  if (backofficeAccount) {
    return (
      <div className="space-y-4">
        <p className={noticeBox}>Sua senha foi alterada. {backofficeAccount}</p>
        <Link href={EVENTS_SIGN_IN} className={cn(primaryButton, 'w-full')}>
          Voltar para o login
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="new-password" className={labelClass}>
          Nova senha
        </label>
        <PasswordInput id="new-password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} />
        <p className="text-xs text-arena-navy-800/60">{STRONG_PASSWORD_HELP}</p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="new-password-confirmation" className={labelClass}>
          Confirme a nova senha
        </label>
        <PasswordInput id="new-password-confirmation" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} />
      </div>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <button type="submit" className={cn(primaryButton, 'w-full')} disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Salvar nova senha
      </button>
    </form>
  )
}

export function RecoveryLinkMissing() {
  return (
    <div className="space-y-4">
      <p className={mutedText}>Abra o link que enviamos por e-mail para criar uma nova senha. Se o link expirou, peça outro.</p>
      <Link href={EVENTS_FORGOT_PASSWORD} className={cn(primaryButton, 'w-full')}>
        Pedir novo link
      </Link>
    </div>
  )
}
