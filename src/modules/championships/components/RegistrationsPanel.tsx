'use client'

import { useMemo, useState } from 'react'
import { Ban, ChevronLeft, ChevronRight, CircleDollarSign, ClipboardList, Ellipsis, PenLine, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { arenaDataTable } from '@/lib/arena-data-table'
import { formatPhone } from '@/lib/brasil-document'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { paginationPages } from '@/modules/athletes/lib/pagination-pages'
import { categoryLocked } from '../competition'
import { formatChampionshipDateTime } from '../datetime'
import { finalEligibilityOf } from '../final-eligibility'
import {
  ONLINE_PAYMENT_STATUS_TONE,
  PAYMENT_DISPLAY_LABEL,
  PAYMENT_DISPLAY_TONE,
  REGISTRATION_STATUS_LABEL,
  REGISTRATION_STATUS_TONE,
  onlinePaymentStatusLabel,
} from '../labels'
import {
  clampPage,
  effectiveStatus,
  filterRegistrations,
  pageCount,
  pageItems,
  paymentDisplayStatus,
  REGISTRATION_PAGE_SIZES,
  REGISTRATION_PAYMENT_FILTERS,
  REGISTRATION_STATUS_FILTERS,
  registrationPeople,
  registrationRowActions,
  registrationsOperable,
  registrationStatusCounts,
  type RegistrationFilters,
  type RegistrationPageSize,
} from '../registrations'
import { SOURCE_LABEL } from '../reports'
import type { Championship, ChampionshipRegistration, ChampionshipStatus, PaymentDisplayStatus, PaymentMethodOption } from '../types'
import { activeCategories } from './CategoryManager'
import { PanelEmpty, SectionCard } from './panel-ui'
import { PendingRefundsPanel } from './PendingRefundsPanel'
import { CancelRegistrationDialog, ConfirmCashDialog, NewRegistrationDialog, RenameTeamDialog } from './RegistrationDialogs'

const primaryButton = 'h-10 bg-arena-button font-semibold text-white shadow-sm hover:bg-arena-button-hover'
const filterSelect = 'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-arena-navy-800 sm:w-52'
const badge = 'inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold'
const NO_FILTERS: RegistrationFilters = { term: '', status: null, categoryId: null, payment: null }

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
  const [filters, setFilters] = useState<RegistrationFilters>(NO_FILTERS)
  const [requestedPage, setRequestedPage] = useState(1)
  const [pageSize, setPageSize] = useState<RegistrationPageSize>(25)
  const [creating, setCreating] = useState(false)
  const [confirming, setConfirming] = useState<ChampionshipRegistration | null>(null)
  const [cancelling, setCancelling] = useState<ChampionshipRegistration | null>(null)
  const [renaming, setRenaming] = useState<ChampionshipRegistration | null>(null)

  const operable = registrationsOperable(championship.status)
  const openCategories = useMemo(() => activeCategories(championship).filter(category => !categoryLocked(category)), [championship])
  const canRegister = championship.status === 'published' && openCategories.length > 0
  const categoryName = useMemo(() => new Map(championship.categories.map(category => [category.id, category.name])), [championship.categories])
  const lockedCategories = useMemo(() => new Set(championship.categories.filter(categoryLocked).map(category => category.id)), [championship.categories])
  const counts = useMemo(() => registrationStatusCounts(championship.registrations), [championship.registrations])
  const filtered = useMemo(() => filterRegistrations(championship.registrations, filters), [championship.registrations, filters])
  const page = clampPage(requestedPage, filtered.length, pageSize)
  const rows = pageItems(filtered, page, pageSize)
  const hasCategoryColumn = championship.categories.length > 0

  function updateFilters(patch: Partial<RegistrationFilters>) {
    setFilters(current => ({ ...current, ...patch }))
    setRequestedPage(1)
  }

  return (
    <div className="space-y-6">
      <PendingRefundsPanel arenaId={arenaId} championship={championship} onChanged={onChanged} />
      <SectionCard
        title="Inscrições"
        description="Uma dupla ou equipe é uma única inscrição, com seus integrantes."
        actions={
          canRegister && (
            <Button type="button" className={primaryButton} onClick={() => setCreating(true)}>
              <Plus className="mr-1 h-4 w-4" /> Nova inscrição
            </Button>
          )
        }
      >
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por status">
          {REGISTRATION_STATUS_FILTERS.map(value => (
            <button
              key={value}
              type="button"
              aria-pressed={filters.status === value}
              onClick={() => updateFilters({ status: filters.status === value ? null : value })}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-semibold',
                filters.status === value ? 'border-arena-navy-800 bg-arena-navy-800 text-white' : 'border-slate-200 text-arena-navy-800/60 hover:bg-slate-50',
              )}
            >
              {REGISTRATION_STATUS_LABEL[value]} <span className="opacity-60">{counts[value]}</span>
            </button>
          ))}
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-xs">
            <Input
              placeholder="Buscar atleta, e-mail ou código"
              aria-label="Buscar inscrição"
              value={filters.term}
              onChange={event => updateFilters({ term: event.target.value })}
              className="h-10 border-slate-300 pr-10"
            />
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
          {hasCategoryColumn && (
            <NativeSelect
              aria-label="Filtrar por categoria"
              className={cn(filterSelect, 'sm:w-48')}
              value={filters.categoryId ?? ''}
              onChange={event => updateFilters({ categoryId: event.target.value || null })}
            >
              <option value="">Todas as categorias</option>
              {championship.categories.map(category => (
                <option key={category.id} value={category.id}>
                  {category.archived_at ? `${category.name} (removida)` : category.name}
                </option>
              ))}
            </NativeSelect>
          )}
          <NativeSelect
            aria-label="Filtrar por pagamento"
            className={filterSelect}
            value={filters.payment ?? ''}
            onChange={event => updateFilters({ payment: (event.target.value || null) as PaymentDisplayStatus | null })}
          >
            <option value="">Qualquer pagamento</option>
            {REGISTRATION_PAYMENT_FILTERS.map(value => (
              <option key={value} value={value}>
                {PAYMENT_DISPLAY_LABEL[value]}
              </option>
            ))}
          </NativeSelect>
        </div>

        {championship.registrations.length === 0 ? (
          <PanelEmpty icon={ClipboardList} title="Nenhuma inscrição ainda" text="As inscrições feitas pela página pública e pelo app aparecem aqui na hora." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={arenaDataTable.table}>
                <thead>
                  <tr className={arenaDataTable.theadRow}>
                    <th className={arenaDataTable.th}>Código</th>
                    <th className={arenaDataTable.th}>Atletas / equipe</th>
                    {hasCategoryColumn && <th className={arenaDataTable.th}>Categoria</th>}
                    <th className={arenaDataTable.th}>Data</th>
                    <th className={arenaDataTable.th}>Status</th>
                    <th className={arenaDataTable.th}>Pagamento</th>
                    {operable && <th className={arenaDataTable.thRight}>Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className={arenaDataTable.emptyCell}>
                        Nenhuma inscrição com esses filtros.
                      </td>
                    </tr>
                  ) : (
                    rows.map(registration => (
                      <RegistrationRow
                        key={registration.id}
                        registration={registration}
                        categoryName={hasCategoryColumn ? (categoryName.get(registration.category_id) ?? '—') : null}
                        championshipStatus={championship.status}
                        locked={lockedCategories.has(registration.category_id)}
                        onConfirmCash={() => setConfirming(registration)}
                        onCancel={() => setCancelling(registration)}
                        onRename={() => setRenaming(registration)}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pageSize={pageSize}
              total={filtered.length}
              onPage={setRequestedPage}
              onPageSize={size => {
                setPageSize(size)
                setRequestedPage(1)
              }}
            />
          </>
        )}
      </SectionCard>

      <NewRegistrationDialog
        open={creating}
        onOpenChange={setCreating}
        arenaId={arenaId}
        categories={openCategories}
        paymentMethods={paymentMethods}
        finalEligibility={championship.circuit_stage ? finalEligibilityOf(championship.circuit_stage) : null}
        onDone={onChanged}
      />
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
      <RenameTeamDialog
        registration={renaming}
        onOpenChange={open => {
          if (!open) setRenaming(null)
        }}
        arenaId={arenaId}
        onDone={onChanged}
      />
    </div>
  )
}

function RegistrationRow({
  registration,
  categoryName,
  championshipStatus,
  locked,
  onConfirmCash,
  onCancel,
  onRename,
}: {
  registration: ChampionshipRegistration
  categoryName: string | null
  championshipStatus: ChampionshipStatus
  locked: boolean
  onConfirmCash: () => void
  onCancel: () => void
  onRename: () => void
}) {
  const status = effectiveStatus(registration)
  const payment = paymentDisplayStatus(registration)
  const operable = registrationsOperable(championshipStatus)
  const actions = registrationRowActions(registration, championshipStatus, locked)
  const paid = registration.payment_status === 'paid'

  return (
    <tr className={cn(arenaDataTable.tbodyRow, registration.status === 'cancelled' && 'opacity-60')}>
      <td className={arenaDataTable.td}>
        <span className="font-mono text-[12px]">{registration.code}</span>
        <p className="text-[11px] text-arena-navy-800/40">{SOURCE_LABEL[registration.source]}</p>
      </td>
      <td className={arenaDataTable.td}>
        {registration.team_name && <p className="font-bold leading-tight text-arena-navy-950">{registration.team_name}</p>}
        {registrationPeople(registration).map(person => (
          <p key={person.key} className={cn('leading-tight', registration.team_name ? 'text-sm' : 'font-semibold')}>
            {person.name}{' '}
            {person.guest && <span className="text-xs font-normal text-arena-navy-800/45">(convidado) </span>}
            {(person.email || person.phone) && <span className="text-xs font-normal text-arena-navy-800/45">{person.email ?? formatPhone(person.phone)}</span>}
          </p>
        ))}
      </td>
      {categoryName !== null && <td className={cn(arenaDataTable.td, 'whitespace-nowrap')}>{categoryName}</td>}
      <td className={cn(arenaDataTable.td, 'whitespace-nowrap text-xs text-arena-navy-800/60')}>{formatChampionshipDateTime(registration.created_at)}</td>
      <td className={arenaDataTable.td}>
        <span className={cn(badge, REGISTRATION_STATUS_TONE[status])}>{REGISTRATION_STATUS_LABEL[status]}</span>
        {status === 'pending_payment' && registration.hold_expires_at && (
          <p className="mt-0.5 whitespace-nowrap text-xs text-arena-navy-800/50">até {formatChampionshipDateTime(registration.hold_expires_at)}</p>
        )}
        {registration.status === 'cancelled' && registration.cancel_reason && (
          <p className="mt-0.5 max-w-[220px] truncate text-xs text-arena-navy-800/50" title={registration.cancel_reason}>
            {registration.cancel_reason}
          </p>
        )}
      </td>
      <td className={arenaDataTable.td}>
        <span className={cn(badge, PAYMENT_DISPLAY_TONE[payment])}>{PAYMENT_DISPLAY_LABEL[payment]}</span>
        {Number(registration.fee) > 0 && <p className="mt-0.5 text-xs text-arena-navy-800/50">{formatCurrency(Number(registration.fee))}</p>}
        {registration.pix && (
          <span
            className={cn(badge, 'mt-1', ONLINE_PAYMENT_STATUS_TONE[registration.pix.status])}
            title={registration.pix.reconciliation_required ? 'Pagamento online em conciliação' : undefined}
          >
            {onlinePaymentStatusLabel(registration.pix)}
          </span>
        )}
      </td>
      {operable && (
        <td className={arenaDataTable.tdRight}>
          {(actions.confirmCash || actions.cancel || actions.rename) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Ações da inscrição ${registration.code}`}>
                  <Ellipsis className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate text-xs font-normal text-arena-navy-800/50">{registration.code}</DropdownMenuLabel>
                {actions.confirmCash && (
                  <DropdownMenuItem className="cursor-pointer" onSelect={onConfirmCash}>
                    <CircleDollarSign className="mr-2 h-4 w-4" /> Registrar pagamento
                  </DropdownMenuItem>
                )}
                {actions.rename && (
                  <DropdownMenuItem className="cursor-pointer" onSelect={onRename}>
                    <PenLine className="mr-2 h-4 w-4" /> Corrigir nome da equipe
                  </DropdownMenuItem>
                )}
                {actions.cancel && (
                  <>
                    {(actions.confirmCash || actions.rename) && <DropdownMenuSeparator />}
                    <DropdownMenuItem className="cursor-pointer text-red-600 focus:text-red-700" onSelect={onCancel}>
                      <Ban className="mr-2 h-4 w-4" /> Cancelar{paid ? ' e reembolsar' : ''}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </td>
      )}
    </tr>
  )
}

function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  page: number
  pageSize: RegistrationPageSize
  total: number
  onPage: (page: number) => void
  onPageSize: (size: RegistrationPageSize) => void
}) {
  const totalPages = pageCount(total, pageSize)
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p aria-live="polite" className="text-xs text-arena-navy-800/60">
          {`Exibindo ${total === 0 ? 0 : (page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} de ${total} ${total === 1 ? 'inscrição' : 'inscrições'}`}
        </p>
        <label className="flex items-center gap-2 text-xs text-arena-navy-800/60">
          Por página
          <NativeSelect
            aria-label="Inscrições por página"
            value={pageSize}
            onChange={event => onPageSize(Number(event.target.value) as RegistrationPageSize)}
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-arena-navy-800"
          >
            {REGISTRATION_PAGE_SIZES.map(size => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>
      {totalPages > 1 && (
        <nav aria-label="Paginação das inscrições" className="flex flex-wrap items-center gap-1">
          <Button type="button" variant="outline" size="icon" aria-label="Página anterior" className="h-8 w-8 bg-white" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {paginationPages(page, totalPages).map((value, index) =>
            value === 'ellipsis' ? (
              <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-slate-400">
                …
              </span>
            ) : (
              <Button
                key={value}
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Página ${value}`}
                aria-current={value === page ? 'page' : undefined}
                onClick={() => onPage(value)}
                className={cn(
                  'h-8 min-w-8 px-2 text-xs',
                  value === page ? 'border-transparent bg-arena-navy-800 text-white hover:bg-arena-navy-800/90 hover:text-white' : 'bg-white',
                )}
              >
                {value}
              </Button>
            ),
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Próxima página"
            className="h-8 w-8 bg-white"
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </nav>
      )}
    </div>
  )
}
