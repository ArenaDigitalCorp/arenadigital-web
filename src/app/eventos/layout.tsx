import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { EventsHeader } from '@/modules/athlete-events/components/EventsHeader'
import { pageContainer } from '@/modules/athlete-events/components/styles'
import { getAuthState } from '@/modules/athlete-events/server'
import { ARENA_TERMS_URL } from '@/modules/terms/arena-terms'

export const metadata: Metadata = {
  title: 'Campeonatos | Arena Digital',
  description: 'Encontre campeonatos nas arenas da Arena Digital e faça sua inscrição.',
}

export default async function EventsLayout({ children }: { children: ReactNode }) {
  const { athlete } = await getAuthState()
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <EventsHeader signedInAsAthlete={athlete !== null} />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-arena-navy-800/10 bg-white">
        <div className={`${pageContainer} flex flex-wrap items-center justify-between gap-3 py-6 text-xs text-arena-navy-800/60`}>
          <span>© {new Date().getFullYear()} Arena Digital</span>
          <nav className="flex gap-4">
            <Link href={ARENA_TERMS_URL} className="hover:underline">
              Termos de Uso
            </Link>
            <Link href="/politica-de-privacidade" className="hover:underline">
              Política de Privacidade
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
