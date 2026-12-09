'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, ChevronLeft, ChevronRight, Ellipsis, Loader2, Pencil, Plus, Receipt, Search, Ticket, Users, Wallet, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { arenaDataTable as t } from '@/lib/arena-data-table'
import { cn } from '@/lib/utils'
import { shortLocalDate, TICKET_STATE_CLASS, TICKET_STATE_LABEL } from '@/modules/athlete-events/ticket-cart'
import { paginationPages } from '@/modules/athletes/lib/pagination-pages'
import { formatChampionshipDateTime } from '../datetime'
import { feeLabel, formatCents } from '../ticket-fee'
import { listTicketOrdersAction } from '../ticketing-actions'
import { TICKET_ORDERS_PAGE_SIZE } from '../ticketing-payload'
import {
  counterSaleOpen,
  MANAGER_ORDER_STATUS_CLASS,
  MANAGER_ORDER_STATUS_LABEL,
  orderChips,
  orderItemLines,
  orderMoney,
  orderStatusAt,
  peopleLabel,
  ticketingKpis,
  ticketOrderRowActions,
  ticketRefundRoute,
  ticketTypeRow,
  type OrderFilter,
} from '../ticketing-view'
import type { ArenaTicketOrder, Championship, ChampionshipTicketing, PaymentMethodOption, PaymentStatus, TicketOrdersPage } from '../types'
import { KpiCard, PanelEmpty, SectionCard } from './panel-ui'
import { PendingRefundsPanel } from './PendingRefundsPanel'
import { CancelTicketOrderDialog, ConfirmTicketCashDialog, CounterSaleDialog } from './TicketOrderDialogs'
import { TicketTypesDialog } from './TicketTypesDialog'

const badge = 'inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold'
const primaryButton = 'h-9 bg-arena-button font-semibold text-white shadow-sm hover:bg-arena-button-hover'
const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Tente novamente.'

const REFUND_NOTE: Partial<Record<PaymentStatus, string>> = {
  refund_pending: 'Estorno em andamento',
  refunded: 'Reembolsado',
}

interface LoadedOrders {
  key: string
  data: TicketOrdersPage | null
  error: string | null
  now: number
}

export function TicketingPanel({
  arenaId,
  championship,
  paymentMethods,
  wizardHref,
  onChange,
  onChanged,
}: {
  arenaId: string
  championship: Championship
  paymentMethods: PaymentMethodOption[]
  wizardHref: string
  onChange: (championship: Championship) => void
  onChanged: () => void
}) {
  const ticketing = championship.ticketing
  if (!ticketing?.enabled) {
    return (
      <Card className="rounded-lg border border-slate-100 bg-white shadow-sm">
        <PanelEmpty icon={Ticket} title="Bilheteria desativada" text="Ligue a venda de ingressos no formato de participação do campeonato." />
      </Card>
    )
  }
  return (
    <TicketingContent
      arenaId={arenaId}
      championship={championship}
      ticketing={ticketing}
      paymentMethods={paymentMethods}
      wizardHref={wizardHref}
      onChange={onChange}
      onChanged={onChanged}
    />
  )
}

function TicketingContent({
  arenaId,
  championship,
  ticketing,
  paymentMethods,
  wizardHref,
  onChange,
  onChanged,
}: {
  arenaId: string
  championship: Championship
  ticketing: ChampionshipTicketing
  paymentMethods: PaymentMethodOption[]
  wizardHref: string
  onChange: (championship: Championship) => void
  onChanged: () => void
}) {
  const [version, setVersion] = useState(0)
  const kpis = ticketingKpis(ticketing)

  function changed() {
    setVersion(current => current + 1)
    onChanged()
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard label="Ingressos vendidos" value={kpis.sold} detail={`${kpis.available} disponíveis`} icon={Ticket} />
        <KpiCard label="Pedidos" value={kpis.orders} detail="Compras realizadas" icon={Receipt} />
        <KpiCard label="Compradores" value={kpis.buyers} detail={peopleLabel(kpis.people)} icon={Users} />
        <KpiCard label="Cancelados" value={kpis.cancelled} icon={XCircle} />
        <KpiCard label="Receita da arena" value={formatCents(kpis.arenaRevenueCents)} detail={`Pagos pelos compradores: ${formatCents(kpis.buyerPaidCents)}`} icon={Wallet} />
      </div>
      <FeeStrip ticketing={ticketing} platformFeeCents={kpis.platformFeeCents} pendingArenaCents={kpis.pendingArenaCents} />
      <PendingRefundsPanel arenaId={arenaId} championship={championship} onChanged={changed} refreshKey={version} />
      <TicketTypesSection arenaId={arenaId} championship={championship} ticketing={ticketing} wizardHref={wizardHref} onChange={onChange} />
      <OrdersSection
        arenaId={arenaId}
        championship={championship}
        ticketing={ticketing}
        paymentMethods={paymentMethods}
        refreshKey={version}
        onChanged={changed}
      />
    </div>
  )
}

function FeeStrip({ ticketing, platformFeeCents, pendingArenaCents }: { ticketing: ChampionshipTicketing; platformFeeCents: number; pendingArenaCents: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm">
      {ticketing.online_payment ? (
        <>
          <span className="text-arena-navy-800/60">
            Taxa Arena Digital: <strong className="text-arena-navy-800">{feeLabel(ticketing.fee)}</strong> (definida pela plataforma, paga pelo comprador)
          </span>
          <span className="text-arena-navy-800/60">
            Retido pela plataforma: <strong className="text-arena-navy-800">{formatCents(platformFeeCents)}</strong>
          </span>
        </>
      ) : (
        <span className="text-arena-navy-800/60">
          Sem pagamento online: os pedidos ficam reservados e são pagos no caixa da arena, pelo valor do ingresso, <strong className="text-arena-navy-800">sem taxa</strong>.
        </span>
      )}
      <span className="text-arena-navy-800/60">
        Pendente: <strong className="text-arena-navy-800">{formatCents(pendingArenaCents)}</strong> para a arena
      </span>
    </div>
  )
}

function TicketTypesSection({
  arenaId,
  championship,
  ticketing,
  wizardHref,
  onChange,
}: {
  arenaId: string
  championship: Championship
  ticketing: ChampionshipTicketing
  wizardHref: string
  onChange: (championship: Championship) => void
}) {
  const [editing, setEditing] = useState(false)
  const editable = championship.status !== 'finished' && championship.status !== 'cancelled'
  const editLabel = (
    <>
      <Pencil className="mr-1 h-4 w-4" /> Editar ingressos e lotes
    </>
  )
  const action = !editable ? null : championship.status === 'draft' ? (
    <Button asChild variant="outline" size="sm">
      <Link href={`${wizardHref}&passo=participacao`}>{editLabel}</Link>
    </Button>
  ) : (
    <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
      {editLabel}
    </Button>
  )

  return (
    <SectionCard title="Tipos de ingresso" actions={action}>
      {ticketing.types.length === 0 ? (
        <PanelEmpty icon={Ticket} title="Nenhum ingresso configurado" />
      ) : (
        <div className="overflow-x-auto">
          <table className={t.table}>
            <thead>
              <tr className={t.theadRow}>
                <th className={t.th}>Ingresso</th>
                <th className={t.th}>Você recebe</th>
                <th className={t.th}>Cliente paga</th>
                <th className={t.th}>Vendas</th>
                <th className={t.th}>Vendidos</th>
                <th className={t.th}>Receita da arena</th>
                <th className={t.th}>Situação</th>
              </tr>
            </thead>
            <tbody>
              {ticketing.types.map(type => {
                const row = ticketTypeRow(type, ticketing)
                const details = [type.category_label, type.lot_label, type.requires_holder_name ? 'nominal' : null].filter(Boolean).join(' · ')
                return (
                  <tr key={type.id} className={t.tbodyRow}>
                    <td className={t.tdBold}>
                      {type.name}
                      {details && <p className="text-xs font-normal text-arena-navy-800/50">{details}</p>}
                    </td>
                    <td className={t.td}>{formatCents(row.arenaCents)}</td>
                    <td className={t.td}>
                      {formatCents(row.buyerCents)}
                      <p className="text-[11px] font-normal text-arena-navy-800/45">{ticketing.online_payment ? `taxa ${formatCents(row.feeCents)}` : 'sem taxa'}</p>
                    </td>
                    <td className={cn(t.td, 'whitespace-nowrap text-xs')}>
                      {shortLocalDate(type.sales_starts_on)} a {shortLocalDate(type.sales_ends_on)}
                    </td>
                    <td className={t.td}>
                      <div className="w-32">
                        <p className="text-xs font-semibold">
                          {row.taken} / {type.quantity} <span className="text-arena-navy-800/40">({row.free} livres)</span>
                        </p>
                        <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                          <div className={cn('h-1.5 rounded-full', row.barClass)} style={{ width: `${row.percent}%` }} />
                        </div>
                      </div>
                    </td>
                    <td className={t.td}>{formatCents(row.revenueCents)}</td>
                    <td className={t.td}>
                      <span className={cn(badge, TICKET_STATE_CLASS[type.state])}>{TICKET_STATE_LABEL[type.state]}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {editable && championship.status !== 'draft' && (
        <TicketTypesDialog open={editing} onOpenChange={setEditing} arenaId={arenaId} championship={championship} onSaved={onChange} />
      )}
    </SectionCard>
  )
}

function OrdersSection({
  arenaId,
  championship,
  ticketing,
  paymentMethods,
  refreshKey,
  onChanged,
}: {
  arenaId: string
  championship: Championship
  ticketing: ChampionshipTicketing
  paymentMethods: PaymentMethodOption[]
  refreshKey: number
  onChanged: () => void
}) {
  const [filter, setFilter] = useState<OrderFilter>('all')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [loaded, setLoaded] = useState<LoadedOrders | null>(null)
  const [confirming, setConfirming] = useState<ArenaTicketOrder | null>(null)
  const [cancelling, setCancelling] = useState<ArenaTicketOrder | null>(null)
  const [selling, setSelling] = useState(false)
  const requestRef = useRef(0)
  const loadKey = `${championship.id}:${filter}:${query}:${page}:${refreshKey}:${retry}`

  useEffect(() => {
    const next = search.trim()
    if (next === query) return
    const handle = window.setTimeout(() => {
      setQuery(next)
      setPage(1)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [search, query])

  useEffect(() => {
    const request = ++requestRef.current
    void listTicketOrdersAction(arenaId, {
      championshipId: championship.id,
      search: query || null,
      status: filter === 'all' ? null : filter,
      page: page - 1,
    })
      .catch(() => null)
      .then(result => {
        if (request !== requestRef.current) return
        if (result?.success && result.data.items.length === 0 && result.data.total > 0 && page > 1) {
          setPage(Math.max(1, Math.ceil(result.data.total / TICKET_ORDERS_PAGE_SIZE)))
          return
        }
        setLoaded({
          key: loadKey,
          data: result?.success ? result.data : null,
          error: !result ? CONNECTION_ERROR : result.success ? null : result.error,
          now: Date.now(),
        })
      })
  }, [arenaId, championship.id, filter, query, page, loadKey])

  const data = loaded?.data ?? null
  const stale = loaded?.key !== loadKey
  const now = loaded?.now ?? 0
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / TICKET_ORDERS_PAGE_SIZE))
  const anyOrders = (data?.counts.all ?? 0) > 0
  const showCounter = counterSaleOpen(championship)

  function selectFilter(next: OrderFilter) {
    setFilter(next)
    setPage(1)
  }

  return (
    <SectionCard
      title="Pedidos"
      description="Um pedido pode ter vários ingressos — inclusive para outras pessoas (portadores)."
      actions={
        showCounter && (
          <Button type="button" className={primaryButton} onClick={() => setSelling(true)}>
            <Plus className="mr-1 h-4 w-4" /> Venda no balcão
          </Button>
        )
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {orderChips(data?.counts ?? null, filter).map(chip => (
          <button
            key={chip.value}
            type="button"
            aria-pressed={filter === chip.value}
            onClick={() => selectFilter(chip.value)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-semibold',
              filter === chip.value ? 'border-arena-navy-800 bg-arena-navy-800 text-white' : 'border-slate-200 text-arena-navy-800/60 hover:bg-slate-50',
            )}
          >
            {chip.label}
            {chip.count !== null && <span className="ml-1 opacity-60">{chip.count}</span>}
          </button>
        ))}
        <div className="relative w-full sm:ml-auto sm:w-64">
          <Input
            placeholder="Comprador, portador ou código"
            aria-label="Buscar pedido"
            value={search}
            maxLength={120}
            onChange={event => setSearch(event.target.value)}
            className="h-9 border-slate-300 pr-9"
          />
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </div>
      </div>

      {!loaded ? (
        <div className="flex items-center justify-center gap-2 py-14 text-sm text-arena-navy-800/50" role="status">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando pedidos…
        </div>
      ) : loaded.error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{loaded.error}</span>
          <Button type="button" variant="outline" size="sm" className="bg-white" disabled={stale} onClick={() => setRetry(current => current + 1)}>
            Tentar novamente
          </Button>
        </div>
      ) : !anyOrders ? (
        <PanelEmpty icon={Receipt} title="Nenhuma venda ainda" text="Compras pela página pública e pelo app aparecem aqui." />
      ) : (
        <div aria-busy={stale} className={cn('transition-opacity', stale && 'opacity-60')}>
          <div className="overflow-x-auto">
            <table className={t.table}>
              <thead>
                <tr className={t.theadRow}>
                  <th className={t.th}>Pedido</th>
                  <th className={t.th}>Comprador</th>
                  <th className={t.th}>Ingressos</th>
                  <th className={t.th}>Pago pelo comprador</th>
                  <th className={t.th}>Status</th>
                  <th className={t.thRight}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map(order => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    championship={championship}
                    now={now}
                    onConfirm={() => setConfirming(order)}
                    onCancel={() => setCancelling(order)}
                  />
                ))}
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className={t.emptyCell}>
                      Nenhum pedido com esses filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <OrdersPagination page={page} total={total} totalPages={totalPages} onPage={setPage} />
        </div>
      )}

      <ConfirmTicketCashDialog
        order={confirming}
        now={now}
        onOpenChange={open => !open && setConfirming(null)}
        arenaId={arenaId}
        paymentMethods={paymentMethods}
        onDone={onChanged}
      />
      <CancelTicketOrderDialog order={cancelling} onOpenChange={open => !open && setCancelling(null)} arenaId={arenaId} onDone={onChanged} />
      {showCounter && (
        <CounterSaleDialog
          open={selling}
          onOpenChange={setSelling}
          arenaId={arenaId}
          championship={{ id: championship.id, name: championship.name }}
          types={ticketing.types}
          paymentMethods={paymentMethods}
          onDone={onChanged}
        />
      )}
    </SectionCard>
  )
}

function OrderRow({
  order,
  championship,
  now,
  onConfirm,
  onCancel,
}: {
  order: ArenaTicketOrder
  championship: Championship
  now: number
  onConfirm: () => void
  onCancel: () => void
}) {
  const status = orderStatusAt(order, now)
  const money = orderMoney(order)
  const actions = ticketOrderRowActions(order, championship.status, now)
  const refundNote = REFUND_NOTE[order.payment_status]
  const refundLabel = ticketRefundRoute(order) === 'none' ? 'Cancelar' : 'Cancelar e reembolsar'

  return (
    <tr className={cn(t.tbodyRow, status === 'cancelled' && 'opacity-60')}>
      <td className={t.td}>
        <p className="font-mono text-[12px]">{order.code}</p>
        <p className="text-[11px] text-arena-navy-800/45">
          {formatChampionshipDateTime(order.created_at)}
          {order.source === 'counter' && ' · balcão'}
        </p>
      </td>
      <td className={t.td}>
        <p className="font-semibold">{order.buyer_name}</p>
        {order.buyer_email && <p className="text-xs text-arena-navy-800/50">{order.buyer_email}</p>}
      </td>
      <td className={cn(t.td, 'text-xs')}>
        {orderItemLines(order).map(line => (
          <p key={line.key}>
            <strong>{line.quantity}×</strong> {line.name}
            {line.holders.length > 0 && <span className="text-arena-navy-800/45"> — {line.holders.join(', ')}</span>}
          </p>
        ))}
      </td>
      <td className={t.tdBold}>
        {formatCents(money.buyerCents)}
        <p className="text-[11px] font-normal text-arena-navy-800/45">
          arena {formatCents(money.arenaCents)} · taxa {formatCents(money.feeCents)}
        </p>
      </td>
      <td className={t.td}>
        <span className={cn(badge, MANAGER_ORDER_STATUS_CLASS[status])}>{MANAGER_ORDER_STATUS_LABEL[status]}</span>
        {refundNote && <p className="mt-1 text-[11px] text-arena-navy-800/50">{refundNote}</p>}
      </td>
      <td className={t.tdRight}>
        {actions.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Ações do pedido ${order.code}`}>
                <Ellipsis className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-mono text-xs">{order.code}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {actions.includes('confirm') && (
                <DropdownMenuItem className="cursor-pointer" onSelect={onConfirm}>
                  <CheckCircle2 className="mr-2 h-4 w-4" /> Confirmar pagamento
                </DropdownMenuItem>
              )}
              {(actions.includes('cancel') || actions.includes('refund')) && (
                <DropdownMenuItem className="cursor-pointer text-red-600 focus:text-red-700" onSelect={onCancel}>
                  <XCircle className="mr-2 h-4 w-4" /> {actions.includes('refund') ? refundLabel : 'Cancelar'}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </td>
    </tr>
  )
}

function OrdersPagination({ page, total, totalPages, onPage }: { page: number; total: number; totalPages: number; onPage: (page: number) => void }) {
  const first = total === 0 ? 0 : (page - 1) * TICKET_ORDERS_PAGE_SIZE + 1
  const last = Math.min(page * TICKET_ORDERS_PAGE_SIZE, total)
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
      <p aria-live="polite" className="text-xs text-arena-navy-800/60">
        {`Exibindo ${first}–${last} de ${total} ${total === 1 ? 'pedido' : 'pedidos'}`}
      </p>
      {totalPages > 1 && (
        <nav aria-label="Paginação dos pedidos" className="flex flex-wrap items-center gap-1">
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
