'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { Loader2, MailCheck } from 'lucide-react'
import { MaskedInput } from '@/components/ui/masked-input'
import { STRONG_PASSWORD_HELP } from '@/lib/password-policy'
import { cn } from '@/lib/utils'
import { ARENA_TERMS_URL } from '@/modules/terms/arena-terms'
import { signUpAthleteAction } from '../actions'
import { signInPath } from '../paths'
import { validateAthleteSignUp } from '../validation'
import { errorBox, inputClass, labelClass, mutedText, primaryButton } from './styles'
import { PasswordInput } from './PasswordInput'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'

export function SignUpForm({ next }: { next: string | null }) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [cpf, setCpf] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = { firstName, lastName, cpf, email, password, acceptedTerms, next }
    const validationError = validateAthleteSignUp(input)
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setPending(true)
    const result = await signUpAthleteAction(input).catch(() => null)
    if (!result) {
      setPending(false)
      setError(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      setPending(false)
      setError(result.error)
      return
    }
    if (result.data.status === 'confirm_email') {
      setPending(false)
      setConfirmEmail(email.trim().toLowerCase())
      return
    }
    window.location.replace(result.data.next)
  }

  if (confirmEmail) {
    return (
      <div className="space-y-4 text-center">
        <MailCheck className="mx-auto h-12 w-12 text-teal-600" />
        <p className="text-sm text-arena-navy-800">
          Enviamos um link de confirmação para <strong className="break-all">{confirmEmail}</strong>. Abra o e-mail e confirme para ativar sua conta.
        </p>
        <p className={mutedText}>Não recebeu? Confira a caixa de spam ou tente entrar depois de alguns minutos.</p>
        <Link href={signInPath(next)} className={cn(primaryButton, 'w-full')}>
          Ir para o login
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="sign-up-first-name" className={labelClass}>
            Nome
          </label>
          <input id="sign-up-first-name" autoComplete="given-name" value={firstName} onChange={event => setFirstName(event.target.value)} className={inputClass} maxLength={80} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="sign-up-last-name" className={labelClass}>
            Sobrenome
          </label>
          <input id="sign-up-last-name" autoComplete="family-name" value={lastName} onChange={event => setLastName(event.target.value)} className={inputClass} maxLength={80} />
        </div>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="sign-up-cpf" className={labelClass}>
          CPF
        </label>
        <MaskedInput id="sign-up-cpf" mask="cpf" inputMode="numeric" value={cpf} onChange={event => setCpf(event.target.value)} className={inputClass} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="sign-up-email" className={labelClass}>
          E-mail
        </label>
        <input id="sign-up-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className={inputClass} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="sign-up-password" className={labelClass}>
          Senha
        </label>
        <PasswordInput id="sign-up-password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} />
        <p className="text-xs text-arena-navy-800/60">{STRONG_PASSWORD_HELP}</p>
      </div>
      <label className="flex items-start gap-3 text-sm text-arena-navy-800/80">
        <input type="checkbox" checked={acceptedTerms} onChange={event => setAcceptedTerms(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-arena-navy-800" />
        <span>
          Li e aceito os{' '}
          <Link href={ARENA_TERMS_URL} target="_blank" className="font-semibold text-arena-navy-800 underline">
            Termos de Uso
          </Link>{' '}
          e a{' '}
          <Link href="/politica-de-privacidade" target="_blank" className="font-semibold text-arena-navy-800 underline">
            Política de Privacidade
          </Link>
          .
        </span>
      </label>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <button type="submit" className={cn(primaryButton, 'w-full')} disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Criar conta
      </button>
      <p className="text-center text-sm text-arena-navy-800/70">
        Já tem conta?{' '}
        <Link href={signInPath(next)} className="font-semibold text-arena-navy-800 hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  )
}
