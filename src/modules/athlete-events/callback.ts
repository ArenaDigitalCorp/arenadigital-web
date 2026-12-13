import 'server-only'
import { NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import type { observeHttpRequest } from '@/lib/observability/server'
import { EVENTS_FORGOT_PASSWORD, EVENTS_NEW_PASSWORD, postAuthPath, signInPath } from './paths'
import { claimGuestEntries, ensureAthleteProfile } from './server'

type CallbackObservation = Pick<ReturnType<typeof observeHttpRequest>, 'log'>

function pathnameOf(path: string) {
  return path.split(/[?#]/, 1)[0]
}

export async function completeAthleteEventsCallback(url: URL, rawNext: string | null, observation: CallbackObservation) {
  const next = postAuthPath(rawNext)
  const recovery = pathnameOf(next) === EVENTS_NEW_PASSWORD
  const redirect = (path: string) => NextResponse.redirect(new URL(path, url.origin))
  const linkFailed = () => redirect(recovery ? `${EVENTS_FORGOT_PASSWORD}?aviso=link` : signInPath(next, 'link'))

  if (url.searchParams.get('error_description') || url.searchParams.get('error')) {
    observation.log('warn', 'athlete_events.callback.provider_rejected')
    return linkFailed()
  }

  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type') as EmailOtpType | null
  const supabase = await createSupabaseServerClient()
  const { error } = tokenHash && type
    ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    : code
      ? await supabase.auth.exchangeCodeForSession(code)
      : { error: new Error('Missing auth callback token') }

  if (error) {
    observation.log('warn', 'athlete_events.callback.verification_failed')
    return linkFailed()
  }

  if (recovery) return redirect(EVENTS_NEW_PASSWORD)

  const profile = await ensureAthleteProfile(supabase)
  if (!profile.success) {
    observation.log('warn', 'athlete_events.callback.profile_rejected', { code: profile.code })
    await supabase.auth.signOut()
    return redirect(signInPath(next, profile.code === '42501' ? 'gestor' : 'perfil'))
  }

  await claimGuestEntries(supabase)
  return redirect(next)
}
