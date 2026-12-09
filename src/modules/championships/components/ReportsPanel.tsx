'use client'

import { useMemo } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/format'
import {
  dailyRegistrations,
  financialSummary,
  paymentsByStatus,
  registrationsByCategory,
  registrationsBySource,
  registrationsByStatus,
  registrationsCsv,
  registrationsCsvFileName,
  type ReportBar,
} from '../reports'
import type { Championship } from '../types'
import { SectionCard } from './panel-ui'

function downloadRegistrationsCsv(championship: Championship) {
  const blob = new Blob([registrationsCsv(championship)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = registrationsCsvFileName(championship)
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function ReportsPanel({ championship }: { championship: Championship }) {
  const paid = championship.participation_mode === 'paid'
  const report = useMemo(
    () => ({
      daily: dailyRegistrations(championship.registrations),
      byCategory: registrationsByCategory(championship),
      byStatus: registrationsByStatus(championship.registrations),
      byPayment: paymentsByStatus(championship.registrations),
      bySource: registrationsBySource(championship.registrations),
      financial: financialSummary(championship),
    }),
    [championship],
  )
  const peak = Math.max(1, ...report.daily.map(point => point.value))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-arena-navy-800/60">Relatórios calculados a partir dos mesmos dados das outras telas.</p>
        <Button type="button" variant="outline" className="h-10" onClick={() => downloadRegistrationsCsv(championship)} disabled={championship.registrations.length === 0}>
          <Download className="mr-1 h-4 w-4" /> Inscrições (CSV)
        </Button>
      </div>

      <SectionCard title="Movimento dos últimos 14 dias" description="Inscrições por dia.">
        <div className="flex h-36 items-end gap-1.5" role="list" aria-label="Inscrições por dia nos últimos 14 dias">
          {report.daily.map(point => (
            <div key={point.day} role="listitem" className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${point.label}: ${point.value}`}>
              <span className="text-[10px] font-bold text-arena-navy-800/60">{point.value || ''}</span>
              <span
                className="w-full rounded-t bg-[#20B2AA]/80"
                style={{ height: `${(point.value / peak) * 100}px`, minHeight: point.value ? 4 : 1 }}
              />
              <span className="text-[9px] text-arena-navy-800/40">{point.label}</span>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        {report.byCategory.length > 0 && (
          <SectionCard title="Inscrições por categoria">
            <BarList items={report.byCategory} />
          </SectionCard>
        )}
        <SectionCard title="Inscrições por status">
          <BarList items={report.byStatus} />
        </SectionCard>
        {paid && report.byPayment.length > 0 && (
          <SectionCard title="Pagamentos de inscrição">
            <BarList items={report.byPayment} format={formatCurrency} />
          </SectionCard>
        )}
        <SectionCard title="Canal de origem">
          <BarList items={report.bySource} />
        </SectionCard>
        {paid && (
          <SectionCard title="Resumo financeiro">
            <dl className="space-y-2 text-sm">
              {[
                ['Receita de inscrições', formatCurrency(report.financial.revenue)],
                ['A receber (pendente)', formatCurrency(report.financial.pending)],
                ['Reembolsado', formatCurrency(report.financial.refunded)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between border-b border-slate-100 pb-1.5 last:border-0">
                  <dt className="text-arena-navy-800/60">{label}</dt>
                  <dd className="font-bold text-arena-navy-800">{value}</dd>
                </div>
              ))}
            </dl>
          </SectionCard>
        )}
      </div>
    </div>
  )
}

function BarList({ items, format = value => String(value) }: { items: ReportBar[]; format?: (value: number) => string }) {
  const peak = Math.max(1, ...items.map(item => item.value))
  if (items.length === 0) return <p className="text-sm text-arena-navy-800/45">Sem dados.</p>
  return (
    <ul className="space-y-2">
      {items.map(item => (
        <li key={item.label} className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)_80px] items-center gap-3 text-sm">
          <span className="truncate text-arena-navy-800/70" title={item.label}>
            {item.label}
          </span>
          <span className="h-2.5 rounded-full bg-slate-100">
            <span className="block h-2.5 rounded-full bg-[#20B2AA]" style={{ width: `${(item.value / peak) * 100}%` }} />
          </span>
          <span className="text-right font-bold text-arena-navy-800">
            {format(item.value)}
            {item.detail && <span className="block text-[10px] font-normal text-arena-navy-800/45">{item.detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
