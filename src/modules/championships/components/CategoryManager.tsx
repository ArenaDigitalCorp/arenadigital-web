'use client'

import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmActionDialog } from '@/components/dashboard/ConfirmActionDialog'
import { Button } from '@/components/ui/button'
import { arenaDataTable } from '@/lib/arena-data-table'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { archiveChampionshipCategoryAction } from '../actions'
import { leagueLegs } from '../bracket/rules'
import { categoryLocked } from '../competition'
import { formatChampionshipDate } from '../datetime'
import { compositionLabel } from '../composition'
import { DIVISION_LABEL, formatLabel, REGISTRATION_STATE_LABEL, REGISTRATION_STATE_TONE, occupancyLabel } from '../labels'
import type { Championship, ChampionshipCategory, SportOption } from '../types'
import { CategoryDialog } from './CategoryDialog'

interface CategoryManagerProps {
  arenaId: string
  championship: Championship
  sports: SportOption[]
  onChange: (championship: Championship) => void
  showOccupancy?: boolean
}

const LOCKED_HINT = 'A chave desta categoria já foi gerada. Descarte a chave para editar.'

export function activeCategories(championship: Championship): ChampionshipCategory[] {
  return championship.categories.filter(category => !category.archived_at).sort((a, b) => a.position - b.position)
}

export function CategoryManager({ arenaId, championship, sports, onChange, showOccupancy = false }: CategoryManagerProps) {
  const [editing, setEditing] = useState<ChampionshipCategory | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [archiving, setArchiving] = useState<ChampionshipCategory | null>(null)
  const [archivePending, setArchivePending] = useState(false)
  const categories = activeCategories(championship)
  const circuitCategories = new Map((championship.circuit_stage?.categories ?? []).map(item => [item.id, item.name]))
  const circuitCategoryName = (category: ChampionshipCategory) =>
    category.circuit_category_id ? (circuitCategories.get(category.circuit_category_id) ?? null) : null
  const editable = championship.status === 'draft' || championship.status === 'published'
  const paid = championship.participation_mode === 'paid'

  function openDialog(category: ChampionshipCategory | null) {
    setEditing(category)
    setDialogOpen(true)
  }

  async function archive() {
    if (!archiving) return
    setArchivePending(true)
    const result = await archiveChampionshipCategoryAction(arenaId, archiving.id, archiving.revision)
    setArchivePending(false)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    toast.success('Categoria removida.')
    onChange(result.data)
    setArchiving(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-arena-navy-800/60">
          {categories.length === 0
            ? 'Nenhuma categoria cadastrada.'
            : categories.length === 1
              ? '1 categoria cadastrada.'
              : `${categories.length} categorias cadastradas.`}
        </p>
        {editable && (
          <Button type="button" onClick={() => openDialog(null)} className="bg-arena-button font-semibold text-white hover:bg-arena-button-hover">
            <Plus className="mr-2 h-4 w-4" />
            Nova categoria
          </Button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className={arenaDataTable.table}>
          <thead>
            <tr className={arenaDataTable.theadRow}>
              <th className={arenaDataTable.th}>Categoria</th>
              <th className={arenaDataTable.th}>Esporte</th>
              <th className={arenaDataTable.th}>Formato</th>
              <th className={arenaDataTable.th}>Inscrições</th>
              <th className={arenaDataTable.th}>Vagas</th>
              {paid && <th className={arenaDataTable.th}>Valor</th>}
              {editable && <th className={arenaDataTable.thRight}>Ações</th>}
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 ? (
              <tr>
                <td colSpan={7} className={arenaDataTable.emptyCell}>
                  {editable ? 'Adicione ao menos uma categoria para publicar o campeonato.' : 'Nenhuma categoria cadastrada.'}
                </td>
              </tr>
            ) : (
              categories.map(category => (
                <tr key={category.id} className={arenaDataTable.tbodyRow}>
                  <td className={arenaDataTable.td}>
                    <div className="font-semibold text-arena-navy-800">{category.name}</div>
                    <div className="text-xs text-arena-navy-800/60">
                      {[DIVISION_LABEL[category.division ?? 'open'], compositionLabel(category), category.level_name, ageLabel(category)]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    {circuitCategoryName(category) && (
                      <div className="mt-0.5 text-xs font-semibold text-amber-800">Ranking: {circuitCategoryName(category)}</div>
                    )}
                  </td>
                  <td className={arenaDataTable.td}>{category.sport_name ?? '—'}</td>
                  <td className={arenaDataTable.td}>{formatLabel(category.format, leagueLegs(category.format_config))}</td>
                  <td className={arenaDataTable.td}>
                    <div className="space-y-1">
                      <div className="text-sm">{registrationWindowLabel(category)}</div>
                      {showOccupancy && (
                        <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', REGISTRATION_STATE_TONE[category.registration_state])}>
                          {REGISTRATION_STATE_LABEL[category.registration_state]}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className={arenaDataTable.td}>
                    {showOccupancy ? occupancyLabel(category.occupied, category.capacity) : category.capacity ? `${category.capacity} vagas` : 'Sem limite'}
                  </td>
                  {paid && <td className={arenaDataTable.td}>{Number(category.fee) > 0 ? formatCurrency(Number(category.fee)) : 'Sem valor'}</td>}
                  {editable && (
                    <td className={arenaDataTable.tdRight}>
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Editar ${category.name}`}
                          title={categoryLocked(category) ? LOCKED_HINT : undefined}
                          disabled={categoryLocked(category)}
                          onClick={() => openDialog(category)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remover ${category.name}`}
                          title={categoryLocked(category) ? LOCKED_HINT : undefined}
                          disabled={categoryLocked(category)}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => setArchiving(category)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <CategoryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        arenaId={arenaId}
        championship={championship}
        category={editing}
        sports={sports}
        onSaved={onChange}
      />

      <ConfirmActionDialog
        open={archiving !== null}
        onOpenChange={open => {
          if (!open && !archivePending) setArchiving(null)
        }}
        title="Remover categoria?"
        description={`A categoria ${archiving?.name ?? ''} sai do campeonato. Se houver inscrições ativas, cancele-as antes.`}
        confirmLabel="Remover categoria"
        loadingLabel="Removendo…"
        loading={archivePending}
        onConfirm={() => void archive()}
      />
    </div>
  )
}

function ageLabel(category: ChampionshipCategory): string | null {
  if (category.min_age !== null && category.max_age !== null) return `${category.min_age} a ${category.max_age} anos`
  if (category.min_age !== null) return `a partir de ${category.min_age} anos`
  if (category.max_age !== null) return `até ${category.max_age} anos`
  return null
}

function registrationWindowLabel(category: ChampionshipCategory): string {
  const opens = category.registration_opens_at ? formatChampionshipDate(category.registration_opens_at) : 'Na publicação'
  if (!category.registration_closes_at) return `${opens} · sem prazo final`
  return `${opens} a ${formatChampionshipDate(category.registration_closes_at)}`
}
