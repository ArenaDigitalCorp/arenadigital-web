'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Medal, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { arenaDataTable } from '@/lib/arena-data-table'
import { cn } from '@/lib/utils'
import type { Circuit, CircuitListItem } from '../circuit-types'
import { CIRCUIT_SITUATION_LABEL, CIRCUIT_SITUATION_TONE, circuitSituation, seasonLabel } from '../circuit-view'
import type { SportOption } from '../types'
import { badgeClass } from './ChampionshipStatusBadge'
import { CircuitDialog } from './CircuitDialog'

const primaryButton = 'bg-arena-button hover:bg-arena-button-hover text-white font-semibold shadow-sm'

export function CircuitsPageClient({ arenaId, circuits, sports }: { arenaId: string; circuits: CircuitListItem[]; sports: SportOption[] }) {
  const router = useRouter()
  const [creating, setCreating] = useState(false)
  const base = `/dashboard/campeonatos/${arenaId}`

  function closeDialog(created: Circuit | null) {
    setCreating(false)
    if (created) router.push(`${base}/circuitos/${created.id}`)
  }

  const newButton = (
    <Button type="button" size="sm" className={primaryButton} onClick={() => setCreating(true)}>
      <Plus className="mr-1 h-4 w-4" /> Novo circuito
    </Button>
  )

  return (
    <div className="space-y-6">
      <Link href={base} className="inline-flex items-center gap-2 text-xs text-slate-500 hover:text-arena-navy-800">
        <ArrowLeft className="h-4 w-4" />
        Campeonatos
      </Link>
      <div className="space-y-1">
        <h1 className="text-3xl font-bold text-arena-navy-800">Circuitos</h1>
        <p className="text-muted-foreground">Temporadas com várias etapas e um ranking acumulado por categoria.</p>
      </div>

      <Card className="gap-0 rounded-lg border border-slate-100 bg-white px-6 py-6 shadow-sm">
        <div className="mb-6 flex w-full flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-heading text-xl font-bold text-arena-navy-800">Circuitos cadastrados</h3>
          {newButton}
        </div>
        {circuits.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-arena-navy-800/5 text-arena-navy-800/50">
              <Medal className="h-6 w-6" />
            </span>
            <p className="font-heading text-lg font-bold text-arena-navy-800">Nenhum circuito cadastrado ainda</p>
            <p className="max-w-md text-sm text-arena-navy-800/55">
              Crie um circuito, cadastre as categorias do ranking e depois as etapas. Cada etapa é um campeonato com inscrições e chaves próprias.
            </p>
            {newButton}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className={arenaDataTable.table}>
              <thead>
                <tr className={arenaDataTable.theadRow}>
                  <th className={arenaDataTable.th}>Código</th>
                  <th className={arenaDataTable.th}>Nome</th>
                  <th className={arenaDataTable.th}>Modalidade</th>
                  <th className={arenaDataTable.th}>Temporada</th>
                  <th className={arenaDataTable.th}>Categorias</th>
                  <th className={arenaDataTable.th}>Etapas concluídas</th>
                  <th className={arenaDataTable.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {circuits.map(circuit => {
                  const situation = circuitSituation(circuit)
                  return (
                    <tr key={circuit.id} className={cn(arenaDataTable.tbodyRow, situation === 'archived' && 'text-arena-navy-800/60')}>
                      <td className={arenaDataTable.td}>
                        <span className="whitespace-nowrap font-mono text-[12px] tracking-tight text-arena-navy-800/70">{circuit.code}</span>
                      </td>
                      <td className={arenaDataTable.td}>
                        <Link
                          href={`${base}/circuitos/${circuit.id}`}
                          className="line-clamp-2 min-w-[200px] font-bold text-arena-navy-800 hover:text-arena-button hover:underline"
                        >
                          {circuit.name}
                        </Link>
                      </td>
                      <td className={arenaDataTable.td}>{circuit.sport_name ?? '—'}</td>
                      <td className={cn(arenaDataTable.td, 'whitespace-nowrap')}>{seasonLabel(circuit)}</td>
                      <td className={arenaDataTable.td}>{circuit.categories_count}</td>
                      <td className={cn(arenaDataTable.td, 'whitespace-nowrap')}>
                        {circuit.finished_stages_count} de {circuit.stages_count}
                      </td>
                      <td className={arenaDataTable.td}>
                        <span className={cn(badgeClass, CIRCUIT_SITUATION_TONE[situation])}>{CIRCUIT_SITUATION_LABEL[situation]}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {creating && <CircuitDialog arenaId={arenaId} sports={sports} initial={null} onSaved={() => undefined} onClose={closeDialog} />}
    </div>
  )
}
