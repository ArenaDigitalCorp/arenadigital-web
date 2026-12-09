'use client'

import { useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Clock, Loader2, Search, UserRound, Wallet, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import { compositionLabel, entrySize, normalizedEmail, repeatedEmail, teamNameError } from '@/modules/championships/composition'
import { findPartnerAction, registerEntryAction } from '../actions'
import { categoryDetails, feeAmount, formatFee } from '../format'
import { EVENTS_MY_REGISTRATIONS, championshipPath, paymentPath } from '../paths'
import { onlinePaymentAvailable, paymentOptionsLabel } from '../payment-phase'
import type { ChampionshipPartner, MyRegistration, PublicCategory, RegistrationWriteResult } from '../types'
import { validatePartnerEmail } from '../validation'
import { cardClass, errorBox, inputClass, labelClass, mutedText, noticeBox, primaryButton, secondaryButton } from './styles'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'
const REPEATED_EMAIL = 'Cada integrante precisa de um e-mail diferente.'

type FoundPartner = ChampionshipPartner & { email: string }

function newOperationId() {
  return crypto.randomUUID()
}

export function RegistrationStatusCard({ championshipId, registration }: { championshipId: string; registration: MyRegistration }) {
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
            : `${registration.category.name} · ${registration.team_name ?? registration.members.map(member => member.name).join(' e ')}`}
        </p>
      </div>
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

export function RegistrationForm({ championshipId, category }: { championshipId: string; category: PublicCategory }) {
  const router = useRouter()
  const operationId = useRef<string>('')
  const team = category.composition === 'team'
  const partnerSlots = Math.max(entrySize(category) - 1, 0)
  const [partners, setPartners] = useState<(FoundPartner | null)[]>(() => new Array<FoundPartner | null>(partnerSlots).fill(null))
  const [teamName, setTeamName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<RegistrationWriteResult | null>(null)
  const complete = partners.every(Boolean)
  const paid = feeAmount(category.fee) > 0

  function resetOperation() {
    operationId.current = ''
  }

  function placePartner(index: number, partner: FoundPartner | null) {
    if (partner && partners.some((current, position) => position !== index && current?.athlete_id === partner.athlete_id)) {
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
      setError(team ? 'Busque todos os integrantes pelo e-mail antes de confirmar.' : 'Busque o parceiro pelo e-mail antes de confirmar.')
      return
    }
    setError(null)
    setSubmitting(true)
    if (!operationId.current) operationId.current = newOperationId()
    const result = await registerEntryAction({
      championshipId,
      categoryId: category.id,
      partnerIds: partners.flatMap(partner => (partner ? [partner.athlete_id] : [])),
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
            placeholder="E-mail da conta do parceiro"
            partner={partners[0]}
            takenEmails={[]}
            disabled={submitting}
            onFound={partner => placePartner(0, partner)}
            onClear={() => placePartner(0, null)}
            onError={setError}
          />
          <p className="text-xs text-arena-navy-800/60">
            O parceiro precisa ter conta de atleta na Arena Digital. Ele verá a inscrição em “Minhas inscrições” e pode recusá-la enquanto as inscrições estiverem abertas.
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
                placeholder="E-mail da conta do integrante"
                partner={partner}
                takenEmails={partners.flatMap((other, position) => (other && position !== index ? [other.email] : []))}
                disabled={submitting}
                onFound={found => placePartner(index, found)}
                onClear={() => placePartner(index, null)}
                onError={setError}
              />
            </div>
          ))}
          <p className="text-xs text-arena-navy-800/60">
            Todos os integrantes precisam ter conta de atleta na Arena Digital. Eles verão a inscrição em “Minhas inscrições” e qualquer um pode recusá-la enquanto as inscrições estiverem abertas. A recusa cancela a equipe inteira.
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
              Depois da reserva{category.cash_hold_hours ? `, em até ${category.cash_hold_hours} h` : ''}
            </dd>
          </div>
        )}
      </dl>

      {paid && <p className={noticeBox}>A vaga fica reservada até o prazo de pagamento. Pague online, com Pix ou cartão, logo após reservar, quando a arena aceitar, ou na arena. Sem pagamento no prazo, a vaga é liberada automaticamente.</p>}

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
  emailLabel,
  placeholder,
  partner,
  takenEmails,
  disabled,
  onFound,
  onClear,
  onError,
}: {
  categoryId: string
  inputId: string
  emailLabel: string
  placeholder: string
  partner: FoundPartner | null
  takenEmails: string[]
  disabled: boolean
  onFound: (partner: FoundPartner) => void
  onClear: () => void
  onError: (message: string | null) => void
}) {
  const [email, setEmail] = useState('')
  const [searching, setSearching] = useState(false)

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
      onError(result.error)
      return
    }
    onFound({ ...result.data, email: normalizedEmail(email) })
  }

  if (partner) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-3">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-teal-800">
          <UserRound className="h-4 w-4 shrink-0" />
          <span className="truncate">{partner.name}</span>
        </span>
        <button type="button" onClick={onClear} disabled={disabled} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline disabled:opacity-60">
          <X className="h-3.5 w-3.5" />
          Trocar
        </button>
      </div>
    )
  }

  return (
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
  )
}
