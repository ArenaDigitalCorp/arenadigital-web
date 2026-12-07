import { formatCurrency } from '@/lib/format'
import type { TicketFee } from './types'

const percentFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function toCents(value: number): number {
  return Math.round(value * 100)
}

export function ticketFeeCents(priceCents: number, fee: TicketFee | null | undefined): number {
  if (!fee || !Number.isFinite(priceCents) || priceCents <= 0) return 0
  if (fee.fee_mode === 'percent') {
    const basisPoints = toCents(Number(fee.fee_value) || 0)
    return Math.floor((priceCents * basisPoints + 5000) / 10000)
  }
  if (fee.fee_mode === 'fixed') return toCents(Number(fee.fee_value) || 0)
  return 0
}

export function buyerTotalCents(priceCents: number, fee: TicketFee | null | undefined): number {
  return Math.max(priceCents, 0) + ticketFeeCents(priceCents, fee)
}

export function feeLabel(fee: TicketFee | null | undefined): string {
  if (!fee || !(Number(fee.fee_value) > 0)) return 'Sem taxa'
  if (fee.fee_mode === 'percent') return `${percentFormatter.format(Number(fee.fee_value))}% sobre o valor do ingresso`
  return `${formatCurrency(Number(fee.fee_value))} por ingresso`
}

export function formatCents(cents: number): string {
  return formatCurrency(cents / 100)
}
