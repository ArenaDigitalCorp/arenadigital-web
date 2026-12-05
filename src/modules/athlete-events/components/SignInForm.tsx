'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/browser'
import { cn } from '@/lib/utils'
import { activateAthleteProfileAction } from '../actions'
import { EVENTS_FORGOT_PASSWORD, postAuthPath, signUpPath } from '../paths'
import { errorBox, inputClass, labelClass, noticeBox, primaryButton } from './styles'
import { PasswordInput } from './PasswordInput'

const INVALID_CREDENTIALS = 'E-mail ou senha incorretos.'
const EMAIL_NOT_CONFIRMED = 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
const SIGN_IN_FAILED = 'Não foi possível entrar agora. Tente novamente.'

export function SignInForm({ next, notice }: { next: string | null; notice: string | null }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const destination = postAuthPath(next)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setPending(true)
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
      if (authError) {
        setError(authError.code === 'email_not_confirmed' ? EMAIL_NOT_CONFIRMED : authError.status === 400 ? INVALID_CREDENTIALS : SIGN_IN_FAILED)
        setPending(false)
        return
      }
      const profile = await activateAthleteProfileAction()
      if (!profile.success) {
        await supabase.auth.signOut()
        setError(profile.error)
        setPending(false)
        return
      }
      window.location.replace(destination)
    } catch {
      setError(SIGN_IN_FAILED)
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {notice && !error && <p className={noticeBox}>{notice}</p>}
      <div className="space-y-1.5">
        <label htmlFor="sign-in-email" className={labelClass}>
          E-mail
        </label>
        <input id="sign-in-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} className={inputClass} />
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="sign-in-password" className={labelClass}>
            Senha
          </label>
          <Link href={EVENTS_FORGOT_PASSWORD} className="text-xs font-semibold text-arena-navy-800/70 hover:underline">
            Esqueci minha senha
          </Link>
        </div>
        <PasswordInput id="sign-in-password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} />
      </div>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <button type="submit" className={cn(primaryButton, 'w-full')} disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Entrar
      </button>
      <p className="text-center text-sm text-arena-navy-800/70">
        Ainda não tem conta?{' '}
        <Link href={signUpPath(next)} className="font-semibold text-arena-navy-800 hover:underline">
          Criar conta de atleta
        </Link>
      </p>
    </form>
  )
}
