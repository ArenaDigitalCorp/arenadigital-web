'use client'

import { Copy, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { guestInvitePath } from '../paths'
import type { MyRegistrationGuest } from '../types'
import { secondaryButton } from './styles'

function inviteUrl(token: string) {
  return `${window.location.origin}${guestInvitePath(token)}`
}

function inviteText(guest: MyRegistrationGuest, championshipName: string, token: string) {
  return `${guest.name}, sua inscrição em ${championshipName} está feita. Para acompanhar pela sua conta: ${inviteUrl(token)}`
}

export function GuestInvites({ guests, championshipName }: { guests: MyRegistrationGuest[] | undefined; championshipName: string }) {
  const invited = (guests ?? []).flatMap(guest => (guest.invite_token ? [{ guest, token: guest.invite_token }] : []))
  if (invited.length === 0) return null

  async function copy(token: string) {
    const url = inviteUrl(token)
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link do convite copiado!', { description: url })
    } catch {
      toast.message('Copie o link do convite:', { description: url })
    }
  }

  function sendOnWhatsApp(guest: MyRegistrationGuest, token: string) {
    window.open(`https://wa.me/?text=${encodeURIComponent(inviteText(guest, championshipName, token))}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-2 rounded-lg bg-arena-navy-800/[0.03] p-3 text-left">
      <p className="text-xs text-arena-navy-800/70">
        Quem entrou como convidado joga normalmente. Se quiser acompanhar pela conta, mande o link: ao entrar ou criar a conta por ele, a vaga passa para o nome dele.
      </p>
      <ul className="space-y-2">
        {invited.map(({ guest, token }) => (
          <li key={token} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="min-w-0 truncate text-sm font-semibold text-arena-navy-800">
              {guest.name}
              {guest.email && <span className="font-normal text-arena-navy-800/50"> · {guest.email}</span>}
            </span>
            <span className="flex shrink-0 gap-2">
              <button type="button" onClick={() => copy(token)} className={cn(secondaryButton, 'h-9 px-3 text-xs')}>
                <Copy className="h-3.5 w-3.5" />
                Copiar convite
              </button>
              <button type="button" onClick={() => sendOnWhatsApp(guest, token)} className={cn(secondaryButton, 'h-9 px-3 text-xs')}>
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
