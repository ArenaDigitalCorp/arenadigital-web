'use client'

import { useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Clock, Loader2, Search, UserPlus, UserRound, Wallet, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import { compositionLabel, entrySize, normalizedEmail, repeatedEmail, teamNameError } from '@/modules/championships/composition'
import { findPartnerAction, registerEntryAction } from '../actions'
import { PARTNER_NOT_FOUND } from '../errors'
import { categoryDetails, entryNames, feeAmount, formatFee } from '../format'
import { EVENTS_MY_REGISTRATIONS, championshipPath, paymentPath } from '../paths'
import { holdDurationLabel, onlinePaymentAvailable, paymentOptionsLabel, paysAtVenue } from '../payment-phase'
import type { EntryPartner, MyRegistration, PublicCategory, RegistrationWriteResult } from '../types'
import { normalizeGuestName, validateGuestName, validatePartnerEmail } from '../validation'
import { GuestInvites } from './GuestInvites'
import { cardClass, errorBox, inputClass, labelClass, mutedText, noticeBox, primaryButton, secondaryButton } from './styles'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'
const REPEATED_EMAIL = 'Cada integrante precisa de um e-mail diferente.'
const GUEST_EMAIL_REQUIRED = 'Nesta etapa de circuito, informe o e-mail do convidado. É por ele que os pontos entram no ranking.'

type AccountPartner = { kind: 'account'; athlete_id: string; name: string; email: string }
type GuestPartner = { kind: 'guest'; name: string; email: string | null }
type SlotPartner = AccountPartner | GuestPartner

function entryPartner(partner: SlotPartner): EntryPartner {
  return partner.kind === 'account' ? { athlete_id: partner.athlete_id } : { name: partner.name, email: partner.email }
}

function newOperationId() {
  return crypto.randomUUID()
}

export function RegistrationStatusCard({ championshipId, registration: initial }: { championshipId: string; registration: MyRegistration }) {
  const [registration, setRegistration] = useState(initial)
  const pending = registration.status === 'pending_payment'
  const payOnline = pending && onlinePaymentAvailable(registration)
  return (
    <div className={cn(cardClass, 'space-y-5 p-6 text-center')}>
      {pending ? <Clock className="mx-auto h-12 w-12 text-amber-600" /> : <CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />}
      <div className="space-y-2">
        <h2 className="font-heading text-xl font-bold text-arena-navy-800">{pending ? 'Vaga reservada' : 'Inscrição confirmada'}</h2>
        <p className={mutedText}>
          {pending
            ? `Pague ${formatFee(registration.fee)} ${paymentOptionsLabel(registration)}${registration.hold_expires_at ? ` até ${formatChampionshipDateTime(registration.hold_expires_at)}` : ''} para confirmar. Depois desse prazo a vaga é liberada.`
            : `${registration.category.name} · ${registration.team_name ?? entryNames(registration).join(' e ')}`}
        </p>
      </div>
      <GuestInvites registration={registration} onUpdated={setRegistration} />
      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        {payOnline && (
          <Link href={paymentPath(registration.id)} className={primaryButton}>
            <Wallet className="h-4 w-4" /> Pagar agora
          </Link>
        )}
        <Link href={EVENTS_MY_REGISTRATIONS} className={payOnline ? secondaryButton : primaryButton}>
          Ver minhas inscrições
        </Link>
        <Link href={championshipPath(championshipId)} className={secondaryButton}>
          Voltar ao campeonato
        </Link>
      </div>
    </div>
  )
}

export function RegistrationForm({
  championshipId,
  category,
  guestEmailRequired,
}: {
  championshipId: string
  category: PublicCategory
  guestEmailRequired: boolean
}) {
  const router = useRouter()
  const operationId = useRef<string>('')
  const team = category.composition === 'team'
  const partnerSlots = Math.max(entrySize(category) - 1, 0)
  const [partners, setPartners] = useState<(SlotPartner | null)[]>(() => new Array<SlotPartner | null>(partnerSlots).fill(null))
  const [teamName, setTeamName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<RegistrationWriteResult | null>(null)
  const complete = partners.every(Boolean)
  const paid = feeAmount(category.fee) > 0
  const holdDuration = holdDurationLabel(category)
  const guestHelp = guestEmailRequired
    ? 'Sem conta? Busque pelo e-mail e inscreva como convidado. Nesta etapa de circuito o e-mail é obrigatório: é por ele que os pontos entram no ranking.'
    : 'Sem conta? Inscreva como convidado, com nome e e-mail. O e-mail é opcional, mas é por ele que a inscrição aparece na conta do convidado.'

  function resetOperation() {
    operationId.current = ''
  }

  function emailsBesides(index: number) {
    return partners.flatMap((other, position) => (other?.email && position !== index ? [other.email] : []))
  }

  function placePartner(index: number, partner: SlotPartner | null) {
    if (partner?.kind === 'account' && partners.some((current, position) => position !== index && current?.kind === 'account' && current.athlete_id === partner.athlete_id)) {
      setError(REPEATED_EMAIL)
      return
    }
    if (partner?.email && emailsBesides(index).includes(partner.email)) {
      setError(REPEATED_EMAIL)
      return
    }
    resetOperation()
    setError(null)
    setPartners(current => current.map((item, position) => (position === index ? partner : item)))
  }

  async function submit() {
    const nameError = team ? teamNameError(teamName) : null
    if (nameError) {
      setError(nameError)
      return
    }
    if (!complete) {
      setError(team ? 'Preencha todos os integrantes antes de confirmar.' : 'Informe o parceiro antes de confirmar.')
      return
    }
    setError(null)
    setSubmitting(true)
    if (!operationId.current) operationId.current = newOperationId()
    const result = await registerEntryAction({
      championshipId,
      categoryId: category.id,
      partners: partners.flatMap(partner => (partner ? [entryPartner(partner)] : [])),
      teamName: team ? teamName.trim() : null,
      operationId: operationId.current,
    }).catch(() => null)
    setSubmitting(false)
    if (!result) {
      setError(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      if (result.code) resetOperation()
      setError(result.error)
      return
    }
    if (result.data.status === 'pending_payment' && onlinePaymentAvailable(result.data)) {
      router.push(paymentPath(result.data.id))
      return
    }
    setDone(result.data)
  }

  if (done) return <RegistrationStatusCard championshipId={championshipId} registration={done} />

  const details = categoryDetails(category)

  return (
    <div className={cn(cardClass, 'space-y-6 p-6')}>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">{compositionLabel(category)}</p>
        <h2 className="font-heading text-xl font-bold text-arena-navy-800">{category.name}</h2>
        {details.length > 0 && <p className={mutedText}>{details.join(' · ')}</p>}
      </div>

      {team && (
        <div className="space-y-2">
          <label htmlFor="team-name" className={labelClass}>
            Nome da equipe
          </label>
          <input
            id="team-name"
            type="text"
            autoComplete="off"
            placeholder="Como a equipe vai aparecer na chave"
            value={teamName}
            onChange={event => {
              resetOperation()
              setTeamName(event.target.value)
            }}
            className={inputClass}
            disabled={submitting}
          />
          <p className="text-xs text-arena-navy-800/60">Depois de enviar, só a arena pode corrigir o nome.</p>
        </div>
      )}

      {partnerSlots === 1 && !team && (
        <div className="space-y-3">
          <p className={labelClass}>Parceiro da dupla</p>
          <PartnerSlot
            categoryId={category.id}
            inputId="partner-email"
            emailLabel="E-mail do parceiro"
            placeholder="E-mail do parceiro"
            partner={partners[0]}
            takenEmails={[]}
            guestEmailRequired={guestEmailRequired}
            disabled={submitting}
            onPlace={partner => placePartner(0, partner)}
            onClear={() => placePartner(0, null)}
            onError={setError}
          />
          <p className="text-xs text-arena-navy-800/60">
            Com conta de atleta, o parceiro vê a inscrição em “Minhas inscrições” e pode recusá-la enquanto as inscrições estiverem abertas. {guestHelp}
          </p>
        </div>
      )}

      {team && (
        <div className="space-y-3">
          <p className={labelClass}>Integrantes da equipe</p>
          <p className="text-sm text-arena-navy-800/70">Você é o Integrante 1, responsável pela inscrição.</p>
          {partners.map((partner, index) => (
            <div key={index} className="space-y-1.5">
              <p className="text-xs font-semibold text-arena-navy-800/60">{`Integrante ${index + 2}`}</p>
              <PartnerSlot
                categoryId={category.id}
                inputId={`member-email-${index + 2}`}
                emailLabel={`E-mail do integrante ${index + 2}`}
                placeholder="E-mail do integrante"
                partner={partner}
                takenEmails={emailsBesides(index)}
                guestEmailRequired={guestEmailRequired}
                disabled={submitting}
                onPlace={placed => placePartner(index, placed)}
                onClear={() => placePartner(index, null)}
                onError={setError}
              />
            </div>
          ))}
          <p className="text-xs text-arena-navy-800/60">
            Integrantes com conta de atleta veem a inscrição em “Minhas inscrições” e qualquer um pode recusá-la enquanto as inscrições estiverem abertas. A recusa cancela a equipe inteira. {guestHelp}
          </p>
        </div>
      )}

      <dl className="space-y-2 rounded-lg bg-arena-navy-800/[0.03] p-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-arena-navy-800/60">Valor da inscrição</dt>
          <dd className="font-semibold text-arena-navy-800">{formatFee(category.fee)}</dd>
        </div>
        {paid && (
          <div className="flex justify-between gap-3">
            <dt className="text-arena-navy-800/60">Pagamento</dt>
            <dd className="text-right font-semibold text-arena-navy-800">
              Depois da reserva{holdDuration ? `, em até ${holdDuration}` : ''}
            </dd>
          </div>
        )}
      </dl>

      {paid && (
        <p className={noticeBox}>
          {paysAtVenue(category)
            ? 'A vaga fica reservada até o prazo de pagamento. Pague online, com Pix ou cartão, logo após reservar, quando a arena aceitar, ou na arena. Sem pagamento no prazo, a vaga é liberada automaticamente.'
            : `A vaga fica reservada por ${holdDuration ?? '1 h'}. Pague online, com Pix ou cartão, logo após reservar. Esta categoria não aceita pagamento na arena: sem pagamento no prazo, a vaga é liberada automaticamente.`}
        </p>
      )}

      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}

      <button type="button" onClick={submit} className={cn(primaryButton, 'w-full')} disabled={submitting || !complete}>
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {paid ? 'Reservar vaga' : 'Confirmar inscrição'}
      </button>
    </div>
  )
}

type GuestDraft = { name: string; email: string; notFoundEmail: string | null }

function PartnerSlot({
  categoryId,
  inputId,
  emailLabel,
  placeholder,
  partner,
  takenEmails,
  guestEmailRequired,
  disabled,
  onPlace,
  onClear,
  onError,
}: {
  categoryId: string
  inputId: string
  emailLabel: string
  placeholder: string
  partner: SlotPartner | null
  takenEmails: string[]
  guestEmailRequired: boolean
  disabled: boolean
  onPlace: (partner: SlotPartner) => void
  onClear: () => void
  onError: (message: string | null) => void
}) {
  const [email, setEmail] = useState('')
  const [searching, setSearching] = useState(false)
  const [guest, setGuest] = useState<GuestDraft | null>(null)

  async function search(event: FormEvent) {
    event.preventDefault()
    onError(null)
    const emailError = validatePartnerEmail(email)
    if (emailError) {
      onError(emailError)
      return
    }
    if (repeatedEmail([...takenEmails, email])) {
      onError(REPEATED_EMAIL)
      return
    }
    setSearching(true)
    const result = await findPartnerAction(categoryId, email).catch(() => null)
    setSearching(false)
    if (!result) {
      onError(CONNECTION_ERROR)
      return
    }
    if (!result.success) {
      if (result.code === PARTNER_NOT_FOUND) {
        setGuest({ name: '', email: normalizedEmail(email), notFoundEmail: normalizedEmail(email) })
        return
      }
      onError(result.error)
      return
    }
    onPlace({ kind: 'account', ...result.data, email: normalizedEmail(email) })
  }

  function placeGuest(name: string, guestEmail: string | null) {
    onError(null)
    onPlace({ kind: 'guest', name: normalizeGuestName(name), email: guestEmail })
    setGuest(null)
  }

  async function addGuest(event: FormEvent) {
    event.preventDefault()
    if (!guest) return
    const nameError = validateGuestName(guest.name)
    if (nameError) {
      onError(nameError)
      return
    }
    if (!guest.email.trim()) {
      if (guestEmailRequired) {
        onError(GUEST_EMAIL_REQUIRED)
        return
      }
      placeGuest(guest.name, null)
      return
    }
    const emailError = validatePartnerEmail(guest.email)
    if (emailError) {
      onError(emailError)
      return
    }
    const guestEmail = normalizedEmail(guest.email)
    if (repeatedEmail([...takenEmails, guestEmail])) {
      onError(REPEATED_EMAIL)
      return
    }
    if (guestEmail === guest.notFoundEmail) {
      placeGuest(guest.name, guestEmail)
      return
    }
    onError(null)
    setSearching(true)
    const result = await findPartnerAction(categoryId, guestEmail).catch(() => null)
    setSearching(false)
    if (!result) {
      onError(CONNECTION_ERROR)
      return
    }
    if (result.success) {
      onPlace({ kind: 'account', ...result.data, email: guestEmail })
      setGuest(null)
      return
    }
    if (result.code !== PARTNER_NOT_FOUND) {
      onError(result.error)
      return
    }
    placeGuest(guest.name, guestEmail)
  }

  function clear() {
    setGuest(null)
    onClear()
  }

  if (partner) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-3">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-teal-800">
          {partner.kind === 'guest' ? <UserPlus className="h-4 w-4 shrink-0" /> : <UserRound className="h-4 w-4 shrink-0" />}
          <span className="truncate">
            {partner.name}
            {partner.kind === 'guest' && (
              <span className="font-normal text-teal-800/70"> · convidado{partner.email ? ` (${partner.email})` : ''}</span>
            )}
          </span>
        </span>
        <button type="button" onClick={clear} disabled={disabled} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline disabled:opacity-60">
          <X className="h-3.5 w-3.5" />
          Trocar
        </button>
      </div>
    )
  }

  if (guest) {
    const notFound = guest.notFoundEmail !== null && normalizedEmail(guest.email) === guest.notFoundEmail
    return (
      <form onSubmit={addGuest} className="space-y-3 rounded-lg border border-arena-navy-800/10 p-3">
        <p className="text-sm text-arena-navy-800/80">
          {notFound ? (
            <>
              Não há conta de atleta com <strong>{guest.notFoundEmail}</strong>. Inscreva como convidado: ele joga normalmente e, se criar a conta com este e-mail, a inscrição aparece para ele.
            </>
          ) : guestEmailRequired ? (
            'Inscreva quem ainda não tem conta de atleta. Nesta etapa de circuito o e-mail é obrigatório: é por ele que os pontos entram no ranking.'
          ) : (
            'Inscreva quem ainda não tem conta de atleta. Com o e-mail, a inscrição aparece na conta dele quando entrar ou criar a conta com esse e-mail. Sem e-mail, mande o link do convite depois.'
          )}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor={`${inputId}-guest-name`} className="text-xs font-semibold text-arena-navy-800/70">
              Nome do convidado
            </label>
            <input
              id={`${inputId}-guest-name`}
              type="text"
              autoComplete="off"
              placeholder="Nome e sobrenome"
              maxLength={80}
              value={guest.name}
              onChange={event => setGuest({ ...guest, name: event.target.value })}
              className={inputClass}
              disabled={disabled || searching}
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${inputId}-guest-email`} className="text-xs font-semibold text-arena-navy-800/70">
              {guestEmailRequired ? 'E-mail do convidado' : 'E-mail do convidado (opcional)'}
            </label>
            <input
              id={`${inputId}-guest-email`}
              type="email"
              autoComplete="off"
              inputMode="email"
              placeholder="email@exemplo.com"
              value={guest.email}
              onChange={event => setGuest({ ...guest, email: event.target.value })}
              className={inputClass}
              disabled={disabled || searching}
            />
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => {
              onError(null)
              setGuest(null)
            }}
            disabled={disabled || searching}
            className="text-xs font-semibold text-arena-button hover:underline disabled:opacity-60"
          >
            Voltar para a busca por e-mail
          </button>
          <button type="submit" className={cn(secondaryButton, 'shrink-0')} disabled={disabled || searching || !guest.name.trim()}>
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            Adicionar convidado
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="space-y-1.5">
      <form onSubmit={search} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          {emailLabel}
        </label>
        <input
          id={inputId}
          type="email"
          autoComplete="off"
          inputMode="email"
          placeholder={placeholder}
          value={email}
          onChange={event => setEmail(event.target.value)}
          className={inputClass}
          disabled={searching || disabled}
        />
        <button type="submit" className={cn(secondaryButton, 'shrink-0')} disabled={searching || disabled || !email.trim()}>
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Buscar
        </button>
      </form>
      {!guestEmailRequired && (
        <button
          type="button"
          onClick={() => {
            onError(null)
            setGuest({ name: '', email: '', notFoundEmail: null })
          }}
          disabled={searching || disabled}
          className="text-xs font-semibold text-arena-button hover:underline disabled:opacity-60"
        >
          Sem conta de atleta? Inscrever como convidado
        </button>
      )}
    </div>
  )
}
