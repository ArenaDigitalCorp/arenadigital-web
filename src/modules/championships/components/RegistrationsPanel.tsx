'use client'

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { arenaDataTable } from '@/lib/arena-data-table'
import { formatCurrency } from '@/lib/format'
import { cn, normalizeString } from '@/lib/utils'
import { categoryLocked } from '../competition'
import { formatChampionshipDateTime } from '../datetime'
import { PAYMENT_STATUS_LABEL, PIX_STATUS_LABEL, PIX_STATUS_TONE, REGISTRATION_STATUS_LABEL, REGISTRATION_STATUS_TONE } from '../labels'
import type { Championship, ChampionshipRegistration, PaymentMethodOption, RegistrationStatus } from '../types'
import { PendingRefundsPanel } from './PendingRefundsPanel'
import { CancelRegistrationDialog, ConfirmCashDialog } from './RegistrationDialogs'
import { inputClass, selectClass } from './form'

type StatusFilter = 'active' | 'all' | RegistrationStatus

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'active', label: 'Ativas' },
  { value: 'confirmed', label: 'Confirmadas' },
  { value: 'pending_payment', label: 'Aguardando pagamento' },
  { value: 'expired', label: 'Prazo vencido' },
  { value: 'cancelled', label: 'Canceladas' },
  { value: 'all', label: 'Todas' },
]

const ACTIVE: RegistrationStatus[] = ['confirmed', 'pending_payment']

function matchesStatus(registration: ChampionshipRegistration, filter: StatusFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'active') return ACTIVE.includes(registration.status)
  return registration.status === filter
}

export function RegistrationsPanel({
  arenaId,
  championship,
  paymentMethods,
  onChanged,
}: {
  arenaId: string
  championship: Championship
  paymentMethods: PaymentMethodOption[]
  onChanged: () => void
}) {
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active')
  const [query, setQuery] = useState('')
  const [confirming, setConfirming] = useState<ChampionshipRegistration | null>(null)
  const [cancelling, setCancelling] = useState<ChampionshipRegistration | null>(null)
  const categoryName = useMemo(() => new Map(championship.categories.map(category => [category.id, category.name])), [championship.categories])
  const operable = championship.status === 'published' || championship.status === 'in_progress'
  const lockedCategories = useMemo(() => new Set(championship.categories.filter(categoryLocked).map(category => category.id)), [championship.categories])

  const rows = useMemo(() => {
    const term = normalizeString(query.trim())
    return championship.registrations
      .filter(registration => !categoryFilter || registration.category_id === categoryFilter)
      .filter(registration => matchesStatus(registration, statusFilter))
      .filter(registration => !term || normalizeString(registration.label).includes(term) || registration.members.some(member => normalizeString(member.name ?? '').includes(term)))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [championship.registrations, categoryFilter, statusFilter, query])

  return (
    <div className="space-y-5">
      <PendingRefundsPanel arenaId={arenaId} championship={championship} onChanged={onChanged} />
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-arena-navy-800/40" />
          <Input aria-label="Buscar inscrição" className={cn(inputClass, 'w-64 pl-9')} placeholder="Buscar atleta" value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <NativeSelect aria-label="Filtrar por categoria" className={cn(selectClass, 'w-56')} value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}>
          <option value="">Todas as categorias</option>
          {championship.categories.map(category => (
            <option key={category.id} value={category.id}>
              {category.archived_at ? `${category.name} (removida)` : category.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Filtrar por situação" className={cn(selectClass, 'w-52')} value={statusFilter} onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
          {STATUS_FILTERS.map(filter => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="overflow-x-auto">
        <table className={arenaDataTable.table}>
          <thead>
            <tr className={arenaDataTable.theadRow}>
              <th className={arenaDataTable.th}>Inscrição</th>
              <th className={arenaDataTable.th}>Categoria</th>
              <th className={arenaDataTable.th}>Situação</th>
              <th className={arenaDataTable.th}>Pagamento</th>
              <th className={arenaDataTable.th}>Origem</th>
              <th className={arenaDataTable.th}>Data</th>
              {operable && <th className={arenaDataTable.thRight}>Ações</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className={arenaDataTable.emptyCell}>
                  {championship.registrations.length === 0 ? 'Nenhuma inscrição ainda.' : 'Nenhuma inscrição com esses filtros.'}
                </td>
              </tr>
            ) : (
              rows.map(registration => {
                const locked = lockedCategories.has(registration.category_id)
                const awaitingCash = !locked && registration.payment_status === 'pending' && (registration.status === 'pending_payment' || registration.status === 'expired')
                const cancellable = !locked && ACTIVE.includes(registration.status)
                return (
                  <tr key={registration.id} className={arenaDataTable.tbodyRow}>
                    <td className={arenaDataTable.td}>
                      <div className="space-y-0.5">
                        {registration.members.map(member => (
                          <div key={member.athlete_id} className="flex flex-wrap items-baseline gap-x-2">
                            <span className="font-semibold text-arena-navy-800">{member.name}</span>
                            {member.phone && <span className="text-xs text-arena-navy-800/60">{member.phone}</span>}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className={arenaDataTable.td}>{categoryName.get(registration.category_id) ?? '—'}</td>
                    <td className={arenaDataTable.td}>
                      <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', REGISTRATION_STATUS_TONE[registration.status])}>
                        {REGISTRATION_STATUS_LABEL[registration.status]}
                      </span>
                      {registration.status === 'pending_payment' && registration.hold_expires_at && (
                        <div className="mt-1 text-xs text-arena-navy-800/60">até {formatChampionshipDateTime(registration.hold_expires_at)}</div>
                      )}
                      {registration.status === 'cancelled' && registration.cancel_reason && (
                        <div className="mt-1 max-w-[220px] truncate text-xs text-arena-navy-800/60" title={registration.cancel_reason}>
                          {registration.cancel_reason}
                        </div>
                      )}
                    </td>
                    <td className={arenaDataTable.td}>
                      {registration.payment_status === 'not_required' ? (
                        PAYMENT_STATUS_LABEL.not_required
                      ) : (
                        <div>
                          <div>{formatCurrency(Number(registration.fee))}</div>
                          <div className="text-xs text-arena-navy-800/60">{PAYMENT_STATUS_LABEL[registration.payment_status]}</div>
                          {registration.pix && (
                            <span
                              className={cn('mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', PIX_STATUS_TONE[registration.pix.status])}
                              title={registration.pix.reconciliation_required ? 'Pagamento Pix em conciliação' : undefined}
                            >
                              {PIX_STATUS_LABEL[registration.pix.status]}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className={arenaDataTable.td}>{registration.source === 'app' ? 'App' : 'Arena'}</td>
                    <td className={arenaDataTable.td}>{formatChampionshipDateTime(registration.created_at)}</td>
                    {operable && (
                      <td className={arenaDataTable.tdRight}>
                        <div className="flex justify-end gap-2">
                          {awaitingCash && (
                            <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(registration)}>
                              Confirmar pagamento
                            </Button>
                          )}
                          {cancellable && (
                            <Button type="button" variant="ghost" size="sm" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setCancelling(registration)}>
                              Cancelar
                            </Button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <ConfirmCashDialog
        registration={confirming}
        onOpenChange={open => {
          if (!open) setConfirming(null)
        }}
        arenaId={arenaId}
        paymentMethods={paymentMethods}
        onDone={onChanged}
      />
      <CancelRegistrationDialog
        registration={cancelling}
        onOpenChange={open => {
          if (!open) setCancelling(null)
        }}
        arenaId={arenaId}
        onDone={onChanged}
      />
    </div>
  )
}
