'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { arenaDataTable } from '@/lib/arena-data-table'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { listPendingRefundsAction, processChampionshipRefundsAction } from '../actions'
import { formatChampionshipDateTime } from '../datetime'
import { REFUND_REASON_LABEL, REFUND_STATE_LABEL } from '../labels'
import type { Championship, PendingRefund, ProcessRefundsResult } from '../types'

type Loaded = { key: string; refunds: PendingRefund[]; error: string | null }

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

export function PendingRefundsPanel({ arenaId, championship, onChanged }: { arenaId: string; championship: Championship; onChanged: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [processing, setProcessing] = useState(false)
  const requestRef = useRef(0)
  const loadKey = `${championship.id}:${championship.revision}:${championship.registrations.length}:${championship.registrations.map(item => item.payment_status).join(',')}`
  const labels = useMemo(() => new Map(championship.registrations.map(item => [item.id, item.label])), [championship.registrations])

  useEffect(() => {
    const request = ++requestRef.current
    void listPendingRefundsAction(arenaId, championship.id)
      .catch(() => null)
      .then(result => {
        if (request !== requestRef.current) return
        if (result?.success) setLoaded({ key: loadKey, refunds: result.data, error: null })
        else setLoaded({ key: loadKey, refunds: [], error: result ? result.error : 'Não foi possível carregar os estornos pendentes.' })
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
    setLoaded({ key: loadKey, refunds: result.data.refunds, error: null })
    if (result.data.failed > 0 || result.data.manualReviewRequired > 0) toast.warning(processRefundsSummary(result.data))
    else toast.success(processRefundsSummary(result.data))
    onChanged()
  }

  const refunds = loaded?.refunds ?? []
  if (loaded?.error) return <p className="text-xs text-red-600">{loaded.error}</p>
  if (refunds.length === 0) return null
  const total = refunds.reduce((sum, item) => sum + item.amount_cents, 0)

  return (
    <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-arena-navy-800">Estornos online pendentes</h3>
          <p className="text-xs text-arena-navy-800/70">
            {plural(refunds.length, 'estorno', 'estornos')} · {formatCurrency(total / 100)}. A fila também é processada automaticamente a cada poucos minutos.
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
              <th className={arenaDataTable.th}>Inscrição</th>
              <th className={arenaDataTable.th}>Motivo</th>
              <th className={arenaDataTable.th}>Valor</th>
              <th className={arenaDataTable.th}>Situação</th>
              <th className={arenaDataTable.th}>Pedido em</th>
            </tr>
          </thead>
          <tbody>
            {refunds.map(refund => (
              <tr key={refund.payment_id} className={arenaDataTable.tbodyRow}>
                <td className={arenaDataTable.td}>{labels.get(refund.registration_id) ?? '—'}</td>
                <td className={arenaDataTable.td}>{REFUND_REASON_LABEL[refund.reason]}</td>
                <td className={arenaDataTable.td}>{formatCurrency(refund.amount_cents / 100)}</td>
                <td className={arenaDataTable.td}>
                  <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', STATE_TONE[refund.state])}>{REFUND_STATE_LABEL[refund.state]}</span>
                  {refund.attempt_count > 1 && <div className="mt-1 text-xs text-arena-navy-800/60">{refund.attempt_count} tentativas</div>}
                  {refund.state === 'external_unknown' && <div className="mt-1 max-w-[240px] text-xs text-arena-navy-800/60">Resposta incerta do Asaas: confira o estorno no painel do Asaas.</div>}
                </td>
                <td className={arenaDataTable.td}>{formatChampionshipDateTime(refund.requested_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
