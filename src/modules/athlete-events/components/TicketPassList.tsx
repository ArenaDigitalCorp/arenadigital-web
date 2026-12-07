'use client'

import { useState, type ComponentType } from 'react'
import { CheckCircle2, QrCode, Ticket, UserRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import { ticketTypeLabel, ticketValidity, type TicketValidity } from '../ticket-orders'
import type { BuyerTicketOrder, RegistrantCredential } from '../types'
import { TicketQr } from './TicketQr'

const PASS_BORDER: Record<TicketValidity, string> = {
  checked_in: 'border-emerald-200',
  valid: 'border-slate-200',
  pending: 'border-amber-200',
  void: 'border-slate-200',
}

interface PassView {
  code: string
  qr: string
  title: string
  subtitle: string
  validity: TicketValidity
  checkedInAt: string | null
  voidLabel: string
  pendingText: string
}

function PassIndicator({ validity, voidLabel }: { validity: TicketValidity; voidLabel: string }) {
  if (validity === 'checked_in') {
    return (
      <span className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" /> Entrada validada
      </span>
    )
  }
  if (validity === 'valid') return <QrCode className="h-4 w-4 shrink-0 text-arena-navy-800/40" />
  if (validity === 'pending') return <span className="shrink-0 text-[11px] font-bold text-amber-700">Aguardando</span>
  return <span className="shrink-0 text-[11px] font-bold text-slate-500">{voidLabel}</span>
}

function CredentialPass({ pass, icon: Icon, iconClassName, compact }: { pass: PassView; icon: ComponentType<{ className?: string }>; iconClassName: string; compact: boolean }) {
  const [open, setOpen] = useState(!compact)
  const showsQr = pass.validity === 'valid' || pass.validity === 'checked_in'
  return (
    <li className={cn('overflow-hidden rounded-xl border bg-white text-left', PASS_BORDER[pass.validity])}>
      <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <Icon className={cn('h-4 w-4 shrink-0', iconClassName)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-arena-navy-800">{pass.title}</span>
          <span className="block truncate text-[11px] text-arena-navy-800/55">{pass.subtitle}</span>
        </span>
        <PassIndicator validity={pass.validity} voidLabel={pass.voidLabel} />
      </button>
      {open && (
        <div className="flex flex-col items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-3 py-4">
          {showsQr ? (
            <>
              <TicketQr value={pass.qr} size={compact ? 150 : 176} label={`QR Code do ingresso ${pass.code}`} />
              <p className="font-mono text-sm font-black tracking-widest text-arena-navy-800">{pass.code}</p>
              <p className="text-center text-[11px] text-arena-navy-800/50">
                {pass.validity === 'checked_in' ? `Utilizado em ${formatChampionshipDateTime(pass.checkedInAt)}` : 'Apresente na entrada. O QR vale para uma única entrada.'}
              </p>
            </>
          ) : (
            <p className={cn('py-4 text-center text-xs font-semibold', pass.validity === 'pending' ? 'text-amber-700' : 'text-slate-500')}>
              {pass.validity === 'pending' ? pass.pendingText : 'Este ingresso não vale mais para entrada.'}
            </p>
          )}
        </div>
      )}
    </li>
  )
}

export function TicketPassList({ order, compact }: { order: Pick<BuyerTicketOrder, 'status' | 'buyer_name' | 'tickets'>; compact?: boolean }) {
  if (order.tickets.length === 0) return null
  const tickets = [...order.tickets].sort((a, b) => a.position - b.position)
  const compactCards = compact ?? tickets.length > 1
  const voidLabel = order.status === 'expired' ? 'Expirado' : 'Cancelado'
  return (
    <ul className="space-y-2 text-left">
      {tickets.map(ticket => (
        <CredentialPass
          key={ticket.id}
          icon={Ticket}
          iconClassName="text-arena-button"
          compact={compactCards}
          pass={{
            code: ticket.code,
            qr: ticket.qr,
            title: ticket.holder_name || order.buyer_name,
            subtitle: ticketTypeLabel(ticket),
            validity: ticketValidity(ticket, order.status),
            checkedInAt: ticket.checked_in_at,
            voidLabel,
            pendingText: 'Aguardando pagamento. O QR Code é liberado assim que for confirmado.',
          }}
        />
      ))}
    </ul>
  )
}

export function RegistrantPass({ credential, holder, category }: { credential: RegistrantCredential; holder: string; category: string }) {
  return (
    <ul className="space-y-2 text-left">
      <CredentialPass
        icon={UserRound}
        iconClassName="text-[#007793]"
        compact
        pass={{
          code: credential.code,
          qr: credential.qr,
          title: holder,
          subtitle: `Ingresso de atleta · ${category}`,
          validity: credential.checked_in_at ? 'checked_in' : 'valid',
          checkedInAt: credential.checked_in_at,
          voidLabel: 'Cancelado',
          pendingText: '',
        }}
      />
    </ul>
  )
}
