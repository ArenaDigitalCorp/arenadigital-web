'use client'

import type { ReactNode } from 'react'
import { GroupBlock, KnockoutBracket, Podium, type MatchActions } from '@/modules/championships/components/CompetitionViews'
import type { CategoryCompetition } from '@/modules/championships/types'
import type { PublicCompetition } from '../types'
import { cardClass, mutedText } from './styles'

const READ_ONLY_ACTIONS: MatchActions = {
  canRecord: false,
  onRecord: () => undefined,
  onReopen: () => undefined,
}

export function toCategoryCompetition(competition: PublicCompetition): CategoryCompetition {
  return {
    ...competition,
    entries: competition.entries.map(entry => ({
      ...entry,
      members: entry.members.map(member => ({ athlete_id: '', name: member.name, photo_url: member.photo_url })),
    })),
  }
}

function BracketSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${cardClass} space-y-4 p-5`}>
      <h2 className="font-heading text-lg font-bold text-arena-navy-800">{title}</h2>
      {children}
    </section>
  )
}

export function PublicBracket({ competition }: { competition: PublicCompetition }) {
  if (competition.category.draw_status === 'pending') {
    return <p className={`${cardClass} p-8 text-center ${mutedText}`}>Esta categoria ainda não tem chave.</p>
  }
  const view = toCategoryCompetition(competition)
  const hasKnockout = view.matches.some(match => match.stage === 'knockout')
  const groupsTitle = view.category.format === 'round_robin' ? 'Classificação' : 'Fase de grupos'
  return (
    <div className="space-y-5">
      <BracketSection title="Pódio">
        <Podium competition={view} />
      </BracketSection>
      {view.groups.length > 0 && (
        <BracketSection title={groupsTitle}>
          <div className="space-y-4">
            {view.groups.map(group => (
              <GroupBlock key={group.id} competition={view} group={group} highlightId={null} actions={READ_ONLY_ACTIONS} />
            ))}
          </div>
        </BracketSection>
      )}
      {hasKnockout && (
        <BracketSection title="Mata-mata">
          <KnockoutBracket competition={view} highlightId={null} actions={READ_ONLY_ACTIONS} />
        </BracketSection>
      )}
    </div>
  )
}
