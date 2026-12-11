import type { Metadata } from 'next'
import { cache, type ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatLabel } from '@/modules/championships/labels'
import { PublicBracket } from '@/modules/athlete-events/components/PublicBracket'
import { bracketMetadata } from '@/modules/athlete-events/metadata'
import { cardClass, mutedText, pageContainer, secondaryButton } from '@/modules/athlete-events/components/styles'
import { bracketPath, championshipPath, isUuid, publicBracketVisible, singleParam } from '@/modules/athlete-events/paths'
import { getPublicChampionship, getPublicCompetition } from '@/modules/athlete-events/server'

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const loadChampionship = cache(async (id: string) => (isUuid(id) ? getPublicChampionship(id) : null))

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return bracketMetadata(await loadChampionship((await params).id).catch(() => null))
}

function BracketShell({ championship, children }: { championship: { id: string; name: string }; children: ReactNode }) {
  return (
    <div className={cn(pageContainer, 'space-y-6 py-10')}>
      <div className="space-y-2">
        <Link href={championshipPath(championship.id)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-arena-navy-800/70 hover:text-arena-navy-800">
          <ArrowLeft className="h-4 w-4" />
          {championship.name}
        </Link>
        <h1 className="font-heading text-2xl font-bold text-arena-navy-800 sm:text-3xl">Chaves e resultados</h1>
      </div>
      {children}
    </div>
  )
}

export default async function BracketPage({ params, searchParams }: PageProps) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const championship = await loadChampionship(id)
  if (!championship) notFound()

  if (championship.status === 'cancelled') {
    return (
      <BracketShell championship={championship}>
        <div className={cn(cardClass, 'space-y-4 p-6 text-center')}>
          <div className="space-y-1">
            <p className="font-bold text-arena-navy-800">Este campeonato foi cancelado.</p>
            <p className={mutedText}>As chaves e os resultados não ficam disponíveis.</p>
          </div>
          <div className="flex justify-center">
            <Link href={championshipPath(championship.id)} className={secondaryButton}>
              Voltar ao campeonato
            </Link>
          </div>
        </div>
      </BracketShell>
    )
  }

  const requestedCategory = singleParam((await searchParams).categoria)
  const drawn = championship.categories.filter(category => publicBracketVisible(championship.status, category))
  const requested = championship.categories.find(category => category.id === requestedCategory) ?? null
  const selected = requested ?? drawn[0] ?? null
  const competition = selected && publicBracketVisible(championship.status, selected) ? await getPublicCompetition(selected.id) : null

  return (
    <BracketShell championship={championship}>
      {drawn.length > 0 && (drawn.length > 1 || selected?.draw_status === 'pending') && (
        <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Categorias">
          {drawn.map(category => (
            <Link
              key={category.id}
              href={bracketPath(championship.id, category.id)}
              aria-current={category.id === selected?.id ? 'page' : undefined}
              className={cn(
                'shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition',
                category.id === selected?.id ? 'bg-arena-navy-800 text-white' : 'bg-white text-arena-navy-800 ring-1 ring-arena-navy-800/15 hover:bg-arena-navy-800/5',
              )}
            >
              {category.name}
            </Link>
          ))}
        </nav>
      )}
      {selected && <p className={mutedText}>{[selected.sport_name, selected.name, formatLabel(selected.format, selected.legs)].filter(Boolean).join(' · ')}</p>}
      {competition ? (
        <PublicBracket competition={competition} />
      ) : (
        <p className={cn(cardClass, 'p-8 text-center', mutedText)}>
          {requested ? 'Esta categoria ainda não tem chave. Ela aparece aqui depois do sorteio.' : 'As chaves aparecem aqui depois do sorteio das categorias.'}
        </p>
      )}
    </BracketShell>
  )
}
