'use client'

import { useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Clock, Loader2, UserPlus, UserRound, Wallet, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import { compositionLabel, entrySize, normalizedEmail, repeatedEmail, teamNameError } from '@/modules/championships/composition'
import { findPartnerAction, registerEntryAction } from '../actions'
import { categoryDetails, entryNames, feeAmount, formatFee } from '../format'
import { partnerFromLookup, type SlotPartner } from '../partner-lookup'
import { EVENTS_MY_REGISTRATIONS, championshipPath, paymentPath } from '../paths'
import { holdDurationLabel, onlinePaymentAvailable, paymentOptionsLabel, paysAtVenue } from '../payment-phase'
import type { EntryPartner, MyRegistration, PublicCategory, RegistrationWriteResult } from '../types'
import { validatePartnerEmail } from '../validation'
import { GuestInvites } from './GuestInvites'
import { cardClass, errorBox, inputClass, labelClass, mutedText, noticeBox, primaryButton, secondaryButton } from './styles'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'
const REPEATED_EMAIL = 'Cada integrante precisa de um e-mail diferente.'
const CIRCUIT_EMAIL_NOTE = ' Nesta etapa de circuito, é pelo e-mail que os pontos entram no ranking.'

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
  circuitStage,
}: {
  championshipId: string
  category: PublicCategory
  circuitStage: boolean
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
  const circuitNote = circuitStage ? CIRCUIT_EMAIL_NOTE : ''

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
            inputId="partner"
            nameLabel="Nome do parceiro"
            emailLabel="E-mail do parceiro"
            addLabel="Adicionar parceiro"
            partner={partners[0]}
            takenEmails={[]}
            disabled={submitting}
            onPlace={partner => placePartner(0, partner)}
            onClear={() => placePartner(0, null)}
            onError={setError}
          />
          <p className="text-xs text-arena-navy-800/60">
            Se o parceiro tiver conta de atleta com este e-mail, ele vê a inscrição em “Minhas inscrições” e pode recusá-la enquanto as inscrições estiverem abertas. Se não tiver, entra como convidado, e a inscrição aparece para ele quando entrar ou criar a conta com este e-mail.{circuitNote}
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
                inputId={`member-${index + 2}`}
                nameLabel={`Nome do integrante ${index + 2}`}
                emailLabel={`E-mail do integrante ${index + 2}`}
                addLabel="Adicionar integrante"
                partner={partner}
                takenEmails={emailsBesides(index)}
                disabled={submitting}
                onPlace={placed => placePartner(index, placed)}
                onClear={() => placePartner(index, null)}
                onError={setError}
              />
            </div>
          ))}
          <p className="text-xs text-arena-navy-800/60">
            Quem tiver conta de atleta com o e-mail informado vê a inscrição em “Minhas inscrições” e pode recusá-la enquanto as inscrições estiverem abertas. A recusa cancela a equipe inteira. Quem não tiver entra como convidado, e a inscrição aparece para ele quando entrar ou criar a conta com esse e-mail.{circuitNote}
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

function PartnerSlot({
  categoryId,
  inputId,
  nameLabel,
  emailLabel,
  addLabel,
  partner,
  takenEmails,
  disabled,
  onPlace,
  onClear,
  onError,
}: {
  categoryId: string
  inputId: string
  nameLabel: string
  emailLabel: string
  addLabel: string
  partner: SlotPartner | null
  takenEmails: string[]
  disabled: boolean
  onPlace: (partner: SlotPartner) => void
  onClear: () => void
  onError: (message: string | null) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [searching, setSearching] = useState(false)

  async function add(event: FormEvent) {
    event.preventDefault()
    onError(null)
    const emailError = validatePartnerEmail(email)
    if (emailError) {
      onError(emailError)
      return
    }
    const partnerEmail = normalizedEmail(email)
    if (repeatedEmail([...takenEmails, partnerEmail])) {
      onError(REPEATED_EMAIL)
      return
    }
    setSearching(true)
    const result = await findPartnerAction(categoryId, partnerEmail).catch(() => null)
    setSearching(false)
    if (!result) {
      onError(CONNECTION_ERROR)
      return
    }
    const placed = partnerFromLookup(result, name, partnerEmail)
    if (typeof placed === 'string') {
      onError(placed)
      return
    }
    onPlace(placed)
  }

  if (partner) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-3">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-teal-800">
          {partner.kind === 'guest' ? <UserPlus className="h-4 w-4 shrink-0" /> : <UserRound className="h-4 w-4 shrink-0" />}
          <span className="truncate">
            {partner.name}
            {partner.kind === 'guest' && <span className="font-normal text-teal-800/70"> · convidado ({partner.email})</span>}
          </span>
        </span>
        <button type="button" onClick={onClear} disabled={disabled} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline disabled:opacity-60">
          <X className="h-3.5 w-3.5" />
          Trocar
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={add} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={`${inputId}-name`} className="text-xs font-semibold text-arena-navy-800/70">
            {nameLabel}
          </label>
          <input
            id={`${inputId}-name`}
            type="text"
            autoComplete="off"
            placeholder="Nome e sobrenome"
            maxLength={80}
            value={name}
            onChange={event => setName(event.target.value)}
            className={inputClass}
            disabled={disabled || searching}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${inputId}-email`} className="text-xs font-semibold text-arena-navy-800/70">
            {emailLabel}
          </label>
          <input
            id={`${inputId}-email`}
            type="email"
            autoComplete="off"
            inputMode="email"
            placeholder="email@exemplo.com"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
            className={inputClass}
            disabled={disabled || searching}
          />
        </div>
      </div>
      <div className="flex justify-end">
        <button type="submit" className={cn(secondaryButton, 'w-full sm:w-auto')} disabled={disabled || searching || !email.trim()}>
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          {addLabel}
        </button>
      </div>
    </form>
  )
}
