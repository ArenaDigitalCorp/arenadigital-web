'use client'

import { useMemo, useState } from 'react'
import { Search, Trophy, UserRound, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { arenaDataTable } from '@/lib/arena-data-table'
import { formatPhone } from '@/lib/brasil-document'
import { cn } from '@/lib/utils'
import { setRegistrationSeedAction } from '../actions'
import { compositionLabel } from '../composition'
import { reloadedFailureMessage } from '../errors'
import { REGISTRATION_STATUS_LABEL, REGISTRATION_STATUS_TONE } from '../labels'
import {
  categoryParticipants,
  confirmedCount,
  participantColumnLabel,
  participantsSummary,
  seedLockReason,
  seedOptions,
} from '../participants'
import { registrationPeople } from '../registrations'
import type { Championship, ChampionshipCategory, ChampionshipRegistration } from '../types'
import { KpiCard, PanelEmpty, SectionCard } from './panel-ui'

const seedSelectClass = 'h-8 w-16 rounded-md border border-slate-200 bg-white px-1 text-xs disabled:opacity-50'

export function ParticipantsPanel({
  arenaId,
  championship,
  onChange,
  onReload,
}: {
  arenaId: string
  championship: Championship
  onChange: (next: Championship) => void
  onReload: () => void
}) {
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState<string | null>(null)
  const summary = useMemo(() => participantsSummary(championship), [championship])
  const categories = championship.categories.filter(category => !category.archived_at)
  const searching = query.trim().length > 0
  const sections = categories
    .map(category => ({ category, rows: categoryParticipants(championship, category.id, query) }))
    .filter(section => !searching || section.rows.length > 0)

  async function changeSeed(registration: ChampionshipRegistration, value: string) {
    setSaving(registration.id)
    const result = await setRegistrationSeedAction(arenaId, {
      registrationId: registration.id,
      expectedRevision: registration.revision,
      seed: value ? Number(value) : null,
    })
    setSaving(null)
    if (result.success) {
      onChange(result.data)
      toast.success(value ? `Cabeça de chave ${value}º salvo.` : 'Cabeça de chave removido.')
      return
    }
    toast.error(reloadedFailureMessage(result))
    if (result.code === 'stale') onReload()
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiCard label="Inscrições ativas" value={summary.active} detail="Atletas, duplas e equipes" icon={Users} />
        <KpiCard label="Atletas únicos" value={summary.athletes} icon={UserRound} />
        <KpiCard
          label="Em mais de uma categoria"
          value={summary.multiCategory}
          detail={championship.max_entries_per_athlete ? `Limite: ${championship.max_entries_per_athlete} por atleta` : 'Sem limite por atleta'}
          icon={UserRound}
        />
      </div>
      <SectionCard
        title="Participantes por categoria"
        description="Defina cabeças de chave antes de montar as chaves: elas ficam em lados opostos e só se cruzam no fim."
        actions={
          <div className="relative w-64">
            <Input
              placeholder="Buscar atleta"
              aria-label="Buscar atleta"
              value={query}
              onChange={event => setQuery(event.target.value)}
              className="h-9 border-slate-300 pr-9"
            />
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        }
      >
        {categories.length === 0 ? (
          <PanelEmpty icon={Trophy} title="Nenhuma categoria" text="Cadastre categorias para receber inscrições." />
        ) : sections.length === 0 ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-arena-navy-800/45">Nenhum atleta encontrado.</p>
        ) : (
          <div className="space-y-6">
            {sections.map(({ category, rows }) => (
              <CategoryParticipants
                key={category.id}
                championship={championship}
                category={category}
                rows={rows}
                saving={saving}
                onSeedChange={changeSeed}
              />
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  )
}

function CategoryParticipants({
  championship,
  category,
  rows,
  saving,
  onSeedChange,
}: {
  championship: Championship
  category: ChampionshipCategory
  rows: ChampionshipRegistration[]
  saving: string | null
  onSeedChange: (registration: ChampionshipRegistration, value: string) => void
}) {
  const confirmed = confirmedCount(championship, category.id)
  const drawn = category.draw_status !== 'pending'

  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-sm font-bold text-arena-navy-800">
        {category.name}{' '}
        <span className="text-xs font-medium text-arena-navy-800/45">
          {compositionLabel(category)} · {rows.length} inscrição(ões)
        </span>
      </p>
      {rows.length === 0 ? (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-arena-navy-800/45">Sem inscritos.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={arenaDataTable.table}>
            <thead>
              <tr className={arenaDataTable.theadRow}>
                <th className={cn(arenaDataTable.th, 'py-2')}>Cabeça</th>
                <th className={cn(arenaDataTable.th, 'py-2')}>{participantColumnLabel(category)}</th>
                <th className={cn(arenaDataTable.th, 'py-2')}>Integrantes</th>
                <th className={cn(arenaDataTable.th, 'py-2')}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(registration => (
                <tr key={registration.id} className={arenaDataTable.tbodyRow}>
                  <td className={cn(arenaDataTable.td, 'py-2')}>
                    <select
                      aria-label={`Cabeça de chave de ${registration.label}`}
                      disabled={saving !== null || seedLockReason(championship, category, registration) !== null}
                      value={registration.seed ?? ''}
                      onChange={event => onSeedChange(registration, event.target.value)}
                      className={seedSelectClass}
                    >
                      <option value="">—</option>
                      {seedOptions(confirmed, registration.seed).map(seed => (
                        <option key={seed} value={seed}>
                          {seed}º
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className={cn(arenaDataTable.tdBold, 'py-2')}>{registration.label}</td>
                  <td className={cn(arenaDataTable.td, 'py-2 text-xs')}>
                    {registrationPeople(registration).map(person => (
                      <span key={person.key} className="mr-3 inline-block">
                        {person.name}
                        {person.guest && <span className="text-arena-navy-800/40"> (convidado)</span>}
                        {person.phone && <span className="text-arena-navy-800/40"> · {formatPhone(person.phone)}</span>}
                      </span>
                    ))}
                  </td>
                  <td className={cn(arenaDataTable.td, 'py-2')}>
                    <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', REGISTRATION_STATUS_TONE[registration.status])}>
                      {REGISTRATION_STATUS_LABEL[registration.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {drawn && rows.length > 0 && (
        <p className="mt-1 text-[11px] text-arena-navy-800/40">Chaves já montadas: para mudar cabeças, descarte a chave na aba Chaves.</p>
      )}
    </div>
  )
}
