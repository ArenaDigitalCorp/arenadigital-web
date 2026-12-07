'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { arenaDataTable } from '@/lib/arena-data-table'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { listPendingRefundsAction, processChampionshipRefundsAction } from '../actions'
import { pendingRefundRows } from '../payments'
import { listPendingTicketRefundsAction } from '../ticketing-actions'
import { formatChampionshipDateTime } from '../datetime'
import { REFUND_STATE_LABEL } from '../labels'
import type { Championship, PendingRefund, PendingTicketRefund, ProcessRefundsResult } from '../types'

type Loaded = { key: string; refunds: PendingRefund[]; ticketRefunds: PendingTicketRefund[]; error: string | null }

const LOAD_ERROR = 'Não foi possível carregar os estornos pendentes.'

const STATE_TONE: Record<PendingRefund['state'], string> = {
  requested: 'bg-sky-50 text-sky-700',
  claimed: 'bg-sky-50 text-sky-700',
  retryable: 'bg-amber-50 text-amber-700',
  external_unknown: 'bg-red-50 text-red-600',
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

export function processRefundsSummary(result: ProcessRefundsResult): string {
  if (result.processed === 0) return 'Nenhum estorno na fila para processar.'
  const parts = [plural(result.refunded, 'estorno concluído', 'estornos concluídos')]
  if (result.pending > 0) parts.push(plural(result.pending, 'aguardando o Asaas', 'aguardando o Asaas'))
  if (result.manualReviewRequired > 0) parts.push(plural(result.manualReviewRequired, 'para conferir no Asaas', 'para conferir no Asaas'))
  if (result.failed > 0) parts.push(plural(result.failed, 'com falha, nova tentativa automática', 'com falha, nova tentativa automática'))
  return `${parts.join(' · ')}.`
}

export function PendingRefundsPanel({
  arenaId,
  championship,
  onChanged,
  refreshKey = 0,
}: {
  arenaId: string
  championship: Championship
  onChanged: () => void
  refreshKey?: number
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [processing, setProcessing] = useState(false)
  const requestRef = useRef(0)
  const loadKey = `${championship.id}:${championship.revision}:${refreshKey}:${championship.registrations.length}:${championship.registrations.map(item => item.payment_status).join(',')}`
  const labels = useMemo(() => new Map(championship.registrations.map(item => [item.id, item.label])), [championship.registrations])

  useEffect(() => {
    const request = ++requestRef.current
    void Promise.all([
      listPendingRefundsAction(arenaId, championship.id).catch(() => null),
      listPendingTicketRefundsAction(arenaId, championship.id).catch(() => null),
    ]).then(([registrations, tickets]) => {
      if (request !== requestRef.current) return
      if (registrations?.success && tickets?.success) {
        setLoaded({ key: loadKey, refunds: registrations.data, ticketRefunds: tickets.data, error: null })
        return
      }
      const failure = [registrations, tickets].find(result => result && !result.success)
      setLoaded({ key: loadKey, refunds: [], ticketRefunds: [], error: failure && !failure.success ? failure.error : LOAD_ERROR })
    })
  }, [arenaId, championship.id, loadKey])

  async function processRefunds() {
    setProcessing(true)
    const result = await processChampionshipRefundsAction(arenaId, championship.id).catch(() => null)
    setProcessing(false)
    if (!result) {
      toast.error('Não foi possível falar com o servidor. Tente novamente.')
      return
    }
    if (!result.success) {
      toast.error(result.error)
      return
    }
    requestRef.current++
    setLoaded({ key: loadKey, refunds: result.data.refunds, ticketRefunds: result.data.ticketRefunds, error: null })
    if (result.data.failed > 0 || result.data.manualReviewRequired > 0) toast.warning(processRefundsSummary(result.data))
    else toast.success(processRefundsSummary(result.data))
    onChanged()
  }

  const rows = loaded ? pendingRefundRows(loaded.refunds, loaded.ticketRefunds, labels) : []
  if (loaded?.error) return <p className="text-xs text-red-600">{loaded.error}</p>
  if (rows.length === 0) return null
  const total = rows.reduce((sum, row) => sum + row.amountCents, 0)

  return (
    <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-arena-navy-800">Estornos online pendentes</h3>
          <p className="text-xs text-arena-navy-800/70">
            {plural(rows.length, 'estorno', 'estornos')} · {formatCurrency(total / 100)}. A fila também é processada automaticamente a cada poucos minutos.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={processRefunds} disabled={processing}>
          {processing ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-1 h-4 w-4" />}
          Processar estornos
        </Button>
      </div>
      <div className="overflow-x-auto rounded-lg bg-white">
        <table className={arenaDataTable.table}>
          <thead>
            <tr className={arenaDataTable.theadRow}>
              <th className={arenaDataTable.th}>Inscrição ou pedido</th>
              <th className={arenaDataTable.th}>Motivo</th>
              <th className={arenaDataTable.th}>Valor</th>
              <th className={arenaDataTable.th}>Situação</th>
              <th className={arenaDataTable.th}>Pedido em</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.key} className={arenaDataTable.tbodyRow}>
                <td className={arenaDataTable.td}>{row.subject}</td>
                <td className={arenaDataTable.td}>{row.reason}</td>
                <td className={arenaDataTable.td}>{formatCurrency(row.amountCents / 100)}</td>
                <td className={arenaDataTable.td}>
                  <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', STATE_TONE[row.state])}>{REFUND_STATE_LABEL[row.state]}</span>
                  {row.attemptCount > 1 && <div className="mt-1 text-xs text-arena-navy-800/60">{row.attemptCount} tentativas</div>}
                  {row.state === 'external_unknown' && <div className="mt-1 max-w-[240px] text-xs text-arena-navy-800/60">Resposta incerta do Asaas: confira o estorno no painel do Asaas.</div>}
                </td>
                <td className={arenaDataTable.td}>{formatChampionshipDateTime(row.requestedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
