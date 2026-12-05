import Link from 'next/link'
import { Logo } from '@/components/shared/Logo'
import { EVENTS_HOME, EVENTS_MY_REGISTRATIONS, EVENTS_SIGN_IN, EVENTS_SIGN_UP } from '../paths'
import { SignOutButton } from './SignOutButton'
import { pageContainer } from './styles'

export function EventsHeader({ signedInAsAthlete }: { signedInAsAthlete: boolean }) {
  return (
    <header className="bg-arena-navy-800 text-white">
      <div className={`${pageContainer} flex flex-wrap items-center justify-between gap-4 py-4`}>
        <Link href={EVENTS_HOME} aria-label="Campeonatos Arena Digital" className="w-36 shrink-0">
          <Logo />
        </Link>
        <nav className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <Link href={EVENTS_HOME} className="rounded-lg px-3 py-2 text-white/80 transition hover:bg-white/10 hover:text-white">
            Campeonatos
          </Link>
          {signedInAsAthlete ? (
            <>
              <Link href={EVENTS_MY_REGISTRATIONS} className="rounded-lg px-3 py-2 text-white/80 transition hover:bg-white/10 hover:text-white">
                Minhas inscrições
              </Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href={EVENTS_SIGN_IN} className="rounded-lg px-3 py-2 text-white/80 transition hover:bg-white/10 hover:text-white">
                Entrar
              </Link>
              <Link href={EVENTS_SIGN_UP} className="rounded-lg bg-arena-button px-4 py-2 text-white transition hover:bg-arena-button-hover">
                Criar conta
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
