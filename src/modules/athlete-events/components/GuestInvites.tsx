'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, Loader2, MessageCircle, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { updateGuestAction } from '../actions'
import { guestInvitePath } from '../paths'
import type { MyRegistration, MyRegistrationGuest } from '../types'
import { normalizeGuestName, validateGuestName, validatePartnerEmail } from '../validation'
import { errorBox, inputClass, primaryButton, secondaryButton } from './styles'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'
const GUEST_EMAIL_MISSING = 'Informe o e-mail do convidado.'
const smallButton = 'h-9 px-3 text-xs'
const fieldLabel = 'text-xs font-semibold text-arena-navy-800/70'

function inviteUrl(token: string) {
  return `${window.location.origin}${guestInvitePath(token)}`
}

function inviteText(guest: MyRegistrationGuest, championshipName: string, token: string) {
  return `${guest.name}, sua inscrição em ${championshipName} está feita. Para acompanhar pela sua conta: ${inviteUrl(token)}`
}

export function GuestInvites({
  registration,
  onUpdated,
}: {
  registration: MyRegistration
  onUpdated?: (registration: MyRegistration) => void
}) {
  const [editing, setEditing] = useState<number | null>(null)
  const invited = (registration.guests ?? []).flatMap(guest => (guest.invite_token ? [{ guest, token: guest.invite_token }] : []))
  if (invited.length === 0) return null
  const editable = registration.can_edit_guests === true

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
    window.open(`https://wa.me/?text=${encodeURIComponent(inviteText(guest, registration.championship.name, token))}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-2 rounded-lg bg-arena-navy-800/[0.03] p-3 text-left">
      <p className="text-xs text-arena-navy-800/70">
        Quem entrou como convidado joga normalmente. Se quiser acompanhar pela conta, mande o link: ao entrar ou criar a conta por ele, a vaga passa para o nome dele.
      </p>
      <ul className="space-y-2">
        {invited.map(({ guest, token }) => (
          <li key={token} className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0 truncate text-sm font-semibold text-arena-navy-800">
                {guest.name}
                <span className="font-normal text-arena-navy-800/50"> · {guest.email || 'sem e-mail'}</span>
              </span>
              <span className="flex shrink-0 flex-wrap gap-2">
                <button type="button" onClick={() => copy(token)} className={cn(secondaryButton, smallButton)}>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar convite
                </button>
                <button type="button" onClick={() => sendOnWhatsApp(guest, token)} className={cn(secondaryButton, smallButton)}>
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </button>
                {editable && editing !== guest.position && (
                  <button type="button" onClick={() => setEditing(guest.position)} className={cn(secondaryButton, smallButton)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                )}
              </span>
            </div>
            {editable && editing === guest.position && (
              <GuestEditForm registration={registration} guest={guest} onClose={() => setEditing(null)} onUpdated={onUpdated} />
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function GuestEditForm({
  registration,
  guest,
  onClose,
  onUpdated,
}: {
  registration: MyRegistration
  guest: MyRegistrationGuest
  onClose: () => void
  onUpdated?: (registration: MyRegistration) => void
}) {
  const router = useRouter()
  const [name, setName] = useState(guest.name)
  const [email, setEmail] = useState(guest.email ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fieldId = `guest-${registration.id}-${guest.position}`

  async function save(event: FormEvent) {
    event.preventDefault()
    const invalid = validateGuestName(name) ?? (email.trim() ? validatePartnerEmail(email) : GUEST_EMAIL_MISSING)
    if (invalid) {
      setError(invalid)
      return
    }
    setError(null)
    setSaving(true)
    const result = await updateGuestAction({
      registrationId: registration.id,
      position: guest.position,
      name: normalizeGuestName(name),
      email: email.trim(),
    }).catch(() => null)
    setSaving(false)
    if (!result) {
      setError(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      setError(result.error)
      return
    }
    const updated = result.data.registration
    if (result.data.linked) {
      const member = updated.members.find(item => item.position === guest.position)
      toast.success(`A vaga passou para a conta de ${member?.name ?? 'quem usa este e-mail'}.`, {
        description: 'A inscrição já aparece em “Minhas inscrições” dessa conta.',
      })
    } else {
      toast.success('Convidado atualizado.')
    }
    onClose()
    onUpdated?.(updated)
    router.refresh()
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-lg border border-arena-navy-800/10 bg-white p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={`${fieldId}-name`} className={fieldLabel}>
            Nome do convidado
          </label>
          <input
            id={`${fieldId}-name`}
            type="text"
            autoComplete="off"
            maxLength={80}
            value={name}
            onChange={event => setName(event.target.value)}
            className={inputClass}
            disabled={saving}
            autoFocus
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${fieldId}-email`} className={fieldLabel}>
            E-mail do convidado
          </label>
          <input
            id={`${fieldId}-email`}
            type="email"
            inputMode="email"
            autoComplete="off"
            placeholder="email@exemplo.com"
            value={email}
            onChange={event => setEmail(event.target.value)}
            className={inputClass}
            disabled={saving}
            required
          />
        </div>
      </div>
      <p className="text-xs text-arena-navy-800/60">
        A inscrição aparece na conta do convidado quando ele entrar ou criar a conta com esse e-mail. Se o e-mail já for de uma conta de atleta, a vaga passa na hora para essa conta e não volta a ser de convidado: confira antes de salvar.
      </p>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={cn(primaryButton, smallButton)} disabled={saving || !name.trim() || !email.trim()}>
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Salvar
        </button>
        <button type="button" onClick={onClose} className={cn(secondaryButton, smallButton)} disabled={saving}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
