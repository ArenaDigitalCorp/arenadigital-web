'use client'

import { useEffect, useState } from 'react'
import { Loader2, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { StandardModal } from '@/components/ui/standard-modal'
import { Textarea } from '@/components/ui/textarea'
import { formatPhone } from '@/lib/brasil-document'
import { formatCurrency } from '@/lib/format'
import { cancelChampionshipRegistrationAction, confirmChampionshipCashAction, registerChampionshipEntryAction, renameChampionshipTeamAction } from '../actions'
import { searchChampionshipAthletesAction } from '../catalog'
import type { FinalEligibility } from '../circuit-types'
import { compositionLabel, entrySize, teamNameError } from '../composition'
import { finalEligibilityRule } from '../final-eligibility'
import { REGISTRATION_STATE_LABEL } from '../labels'
import { isPaidOnline, onlineRefundChannel, refundableAmount } from '../payments'
import { registrationPeopleNames } from '../registrations'
import type { AthleteOption, ChampionshipCategory, ChampionshipRegistration, PaymentMethodOption } from '../types'
import { DialogActions, Field, inputClass, selectClass, textareaClass } from './form'

const LATER = 'later'

function slotCount(category: ChampionshipCategory | undefined): number {
  return category ? entrySize(category) : 1
}

function slotLabel(category: ChampionshipCategory, index: number): string {
  if (category.composition === 'team') return index === 0 ? 'Integrante 1 (responsável)' : `Integrante ${index + 1}`
  return category.composition === 'double' ? `Atleta ${index + 1}` : 'Atleta'
}

function missingAthletesMessage(category: ChampionshipCategory): string {
  if (category.composition === 'team') return `Escolha os ${entrySize(category)} integrantes da equipe.`
  return category.composition === 'double' ? 'Escolha os dois atletas da dupla.' : 'Escolha o atleta.'
}

export function NewRegistrationDialog({
  open,
  onOpenChange,
  arenaId,
  categories,
  paymentMethods,
  finalEligibility = null,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  arenaId: string
  categories: ChampionshipCategory[]
  paymentMethods: PaymentMethodOption[]
  finalEligibility?: FinalEligibility | null
  onDone: () => void
}) {
  return (
    <StandardModal
      open={open}
      onOpenChange={onOpenChange}
      title="Nova inscrição"
      description="Inscrição feita pela arena. Ela vale mesmo fora da janela de inscrições, desde que haja vaga."
      size="wide"
    >
      {open && (
        <NewRegistrationForm
          onOpenChange={onOpenChange}
          arenaId={arenaId}
          categories={categories}
          paymentMethods={paymentMethods}
          finalEligibility={finalEligibility}
          onDone={onDone}
        />
      )}
    </StandardModal>
  )
}

function NewRegistrationForm({
  onOpenChange,
  arenaId,
  categories,
  paymentMethods,
  finalEligibility,
  onDone,
}: {
  onOpenChange: (open: boolean) => void
  arenaId: string
  categories: ChampionshipCategory[]
  paymentMethods: PaymentMethodOption[]
  finalEligibility: FinalEligibility | null
  onDone: () => void
}) {
  const [categoryId, setCategoryId] = useState(categories.length === 1 ? categories[0].id : '')
  const [athletes, setAthletes] = useState<AthleteOption[]>([])
  const [teamName, setTeamName] = useState('')
  const [paymentMethodId, setPaymentMethodId] = useState(LATER)
  const [operationId] = useState(() => crypto.randomUUID())
  const [pending, setPending] = useState(false)
  const category = categories.find(item => item.id === categoryId)
  const slots = slotCount(category)
  const team = category?.composition === 'team'
  const paid = Boolean(category && Number(category.fee) > 0)

  function chooseCategory(value: string) {
    setCategoryId(value)
    const next = categories.find(item => item.id === value)
    setAthletes(current => current.slice(0, slotCount(next)))
  }

  async function submit() {
    if (!category) {
      toast.error('Escolha a categoria.')
      return
    }
    const nameError = team ? teamNameError(teamName) : null
    if (nameError) {
      toast.error(nameError)
      return
    }
    if (athletes.length !== slots) {
      toast.error(missingAthletesMessage(category))
      return
    }
    setPending(true)
    const result = await registerChampionshipEntryAction(arenaId, {
      categoryId: category.id,
      athleteIds: athletes.map(athlete => athlete.id),
      teamName: team ? teamName.trim() : null,
      operationId,
      paymentMethodId: paid && paymentMethodId !== LATER ? paymentMethodId : null,
    })
    setPending(false)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    toast.success(result.data.status === 'confirmed' ? 'Inscrição confirmada.' : 'Inscrição criada. Aguardando pagamento no caixa.')
    onDone()
    onOpenChange(false)
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      {finalEligibility && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Grande final: só entram {finalEligibilityRule(finalEligibility)}. A inscrição pela arena segue o mesmo critério; quem empata no corte também
          entra, e na dupla os dois atletas precisam atender.
        </p>
      )}
      <Field label="Categoria" htmlFor="registration-category">
        <NativeSelect id="registration-category" className={selectClass} value={categoryId} disabled={pending} onChange={event => chooseCategory(event.target.value)}>
          <option value="">Escolha a categoria</option>
          {categories.map(item => (
            <option key={item.id} value={item.id}>
              {`${item.name} · ${compositionLabel(item)} · ${REGISTRATION_STATE_LABEL[item.registration_state]}`}
            </option>
          ))}
        </NativeSelect>
      </Field>

      {category && team && (
        <Field label="Nome da equipe" htmlFor="registration-team-name" hint="Aparece na chave, na programação e nos resultados.">
          <Input id="registration-team-name" className={inputClass} value={teamName} disabled={pending} onChange={event => setTeamName(event.target.value)} />
        </Field>
      )}

      {category && (
        <div className="grid gap-5 sm:grid-cols-2">
          {Array.from({ length: slots }, (_, index) => (
            <AthletePicker
              key={`${category.id}-${index}`}
              arenaId={arenaId}
              inputId={`registration-athlete-${index + 1}`}
              label={slotLabel(category, index)}
              value={athletes[index] ?? null}
              excluded={athletes.filter((_, position) => position !== index).map(athlete => athlete.id)}
              disabled={pending}
              onChange={athlete =>
                setAthletes(current => {
                  const next = [...current]
                  if (athlete) next[index] = athlete
                  else next.splice(index, 1)
                  return next.filter(Boolean)
                })
              }
            />
          ))}
        </div>
      )}

      {category && paid && (
        <div className="grid gap-5 rounded-lg border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-arena-navy-800/50">Valor da inscrição</p>
            <p className="text-lg font-bold text-arena-navy-800">{formatCurrency(Number(category.fee))}</p>
          </div>
          <Field
            label="Pagamento"
            htmlFor="registration-payment"
            hint={paymentMethodId === LATER ? `A vaga fica reservada por ${category.cash_hold_hours} h aguardando o pagamento.` : 'O valor entra no caixa e a inscrição já fica confirmada.'}
          >
            <NativeSelect id="registration-payment" className={selectClass} value={paymentMethodId} disabled={pending} onChange={event => setPaymentMethodId(event.target.value)}>
              <option value={LATER}>Pagar depois no caixa</option>
              {paymentMethods.map(method => (
                <option key={method.id} value={method.id}>
                  {`Pago agora · ${method.name}`}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
      )}

      <DialogActions pending={pending} onCancel={() => onOpenChange(false)} label="Inscrever" />
    </form>
  )
}

function AthletePicker({
  arenaId,
  inputId,
  label,
  value,
  excluded,
  disabled,
  onChange,
}: {
  arenaId: string
  inputId: string
  label: string
  value: AthleteOption | null
  excluded: string[]
  disabled: boolean
  onChange: (athlete: AthleteOption | null) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<AthleteOption[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const term = query.trim()

  useEffect(() => {
    if (value || term.length < 2) return
    let active = true
    const timer = setTimeout(async () => {
      setSearching(true)
      const result = await searchChampionshipAthletesAction(arenaId, term)
      if (!active) return
      setSearching(false)
      if (result.success) {
        setResults(result.data)
        setSearchError(null)
      } else {
        setResults([])
        setSearchError(result.error)
      }
    }, 300)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [arenaId, term, value])

  if (value) {
    return (
      <Field label={label}>
        <div className="flex h-11 items-center justify-between gap-3 rounded-lg border border-arena-button/40 bg-arena-button/5 px-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-arena-navy-800">{value.name}</p>
            {value.phone && <p className="truncate text-xs text-arena-navy-800/60">{formatPhone(value.phone)}</p>}
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label={`Remover ${value.name}`} disabled={disabled} onClick={() => onChange(null)}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </Field>
    )
  }

  const visible = term.length < 2 ? [] : results.filter(athlete => !excluded.includes(athlete.id))
  return (
    <Field label={label} htmlFor={inputId} hint="Busque pelo nome de um atleta da arena.">
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-arena-navy-800/40" />
          <Input id={inputId} className={`${inputClass} pl-9`} value={query} disabled={disabled} placeholder="Digite ao menos 2 letras" onChange={event => setQuery(event.target.value)} />
          {searching && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-arena-navy-800/40" />}
        </div>
        {term.length >= 2 && !searching && (
          <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200" role="listbox" aria-label={`Resultados para ${label}`}>
            {searchError ? (
              <li className="px-3 py-2.5 text-sm text-red-600">{searchError}</li>
            ) : visible.length === 0 ? (
              <li className="px-3 py-2.5 text-sm text-arena-navy-800/60">Nenhum atleta encontrado.</li>
            ) : (
              visible.map(athlete => (
                <li key={athlete.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50"
                    onClick={() => {
                      onChange(athlete)
                      setQuery('')
                    }}
                  >
                    <span className="font-semibold text-arena-navy-800">{athlete.name}</span>
                    {athlete.phone && <span className="text-xs text-arena-navy-800/60">{formatPhone(athlete.phone)}</span>}
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </Field>
  )
}

export function ConfirmCashDialog({
  registration,
  onOpenChange,
  arenaId,
  paymentMethods,
  onDone,
}: {
  registration: ChampionshipRegistration | null
  onOpenChange: (open: boolean) => void
  arenaId: string
  paymentMethods: PaymentMethodOption[]
  onDone: () => void
}) {
  return (
    <StandardModal
      open={registration !== null}
      onOpenChange={onOpenChange}
      title="Confirmar pagamento"
      description="Registra o valor no caixa da arena e confirma a inscrição."
    >
      {registration && <ConfirmCashForm key={registration.id} registration={registration} onOpenChange={onOpenChange} arenaId={arenaId} paymentMethods={paymentMethods} onDone={onDone} />}
    </StandardModal>
  )
}

function ConfirmCashForm({
  registration,
  onOpenChange,
  arenaId,
  paymentMethods,
  onDone,
}: {
  registration: ChampionshipRegistration
  onOpenChange: (open: boolean) => void
  arenaId: string
  paymentMethods: PaymentMethodOption[]
  onDone: () => void
}) {
  const [paymentMethodId, setPaymentMethodId] = useState('')
  const [pending, setPending] = useState(false)

  async function submit() {
    if (!paymentMethodId) {
      toast.error('Escolha a forma de pagamento.')
      return
    }
    setPending(true)
    const result = await confirmChampionshipCashAction(arenaId, registration.id, paymentMethodId)
    setPending(false)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    toast.success('Pagamento confirmado.')
    onDone()
    onOpenChange(false)
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
        <p className="text-sm font-semibold text-arena-navy-800">{registration.label}</p>
        <p className="text-lg font-bold text-arena-navy-800">{formatCurrency(Number(registration.fee))}</p>
        {registration.status === 'expired' && (
          <p className="mt-1 text-xs text-amber-700">O prazo de reserva venceu. A confirmação só passa se ainda houver vaga na categoria.</p>
        )}
      </div>
      <Field label="Forma de pagamento" htmlFor="cash-payment-method">
        <NativeSelect id="cash-payment-method" className={selectClass} value={paymentMethodId} disabled={pending} onChange={event => setPaymentMethodId(event.target.value)}>
          <option value="">Escolha a forma de pagamento</option>
          {paymentMethods.map(method => (
            <option key={method.id} value={method.id}>
              {method.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <DialogActions pending={pending} onCancel={() => onOpenChange(false)} label="Confirmar pagamento" />
    </form>
  )
}

export function CancelRegistrationDialog({
  registration,
  onOpenChange,
  arenaId,
  onDone,
}: {
  registration: ChampionshipRegistration | null
  onOpenChange: (open: boolean) => void
  arenaId: string
  onDone: () => void
}) {
  return (
    <StandardModal open={registration !== null} onOpenChange={onOpenChange} title="Cancelar inscrição" description="A vaga é liberada na hora e o histórico da inscrição fica registrado.">
      {registration && <CancelRegistrationForm key={registration.id} registration={registration} onOpenChange={onOpenChange} arenaId={arenaId} onDone={onDone} />}
    </StandardModal>
  )
}

function CancelRegistrationForm({
  registration,
  onOpenChange,
  arenaId,
  onDone,
}: {
  registration: ChampionshipRegistration
  onOpenChange: (open: boolean) => void
  arenaId: string
  onDone: () => void
}) {
  const paid = registration.payment_status === 'paid'
  const paidOnline = isPaidOnline(registration)
  const [reason, setReason] = useState('')
  const [refund, setRefund] = useState(paid)
  const [pending, setPending] = useState(false)

  async function submit() {
    setPending(true)
    const result = await cancelChampionshipRegistrationAction(arenaId, { registrationId: registration.id, reason, refund: paid && refund })
    setPending(false)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    if (!paid || !refund) toast.success('Inscrição cancelada.')
    else toast.success(paidOnline ? `Inscrição cancelada. O estorno ${onlineRefundChannel(registration)} foi pedido ao Asaas.` : 'Inscrição cancelada e valor estornado no caixa.')
    onDone()
    onOpenChange(false)
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      <p className="text-sm font-semibold text-arena-navy-800">{registration.label}</p>
      <Field label="Motivo" htmlFor="registration-cancel-reason">
        <Textarea
          id="registration-cancel-reason"
          className={textareaClass}
          value={reason}
          maxLength={500}
          disabled={pending}
          placeholder="Ex.: desistência do atleta"
          onChange={event => setReason(event.target.value)}
        />
      </Field>
      {paid && (
        <label className="flex items-start gap-3 text-sm text-arena-navy-800">
          <Checkbox checked={refund} disabled={pending} onCheckedChange={checked => setRefund(checked === true)} className="mt-0.5" />
          {paidOnline ? (
            <span>
              Estornar {formatCurrency(refundableAmount(registration))} {onlineRefundChannel(registration)}
              <span className="block text-xs text-arena-navy-800/60">O valor volta ao atleta pela conta Asaas da arena. Fica em Estornos online pendentes até o Asaas confirmar.</span>
            </span>
          ) : (
            <span>
              Estornar {formatCurrency(Number(registration.fee))} no caixa
              <span className="block text-xs text-arena-navy-800/60">Lança a saída no financeiro da arena. A devolução ao atleta é feita pela própria arena.</span>
            </span>
          )}
        </label>
      )}
      <DialogActions pending={pending} onCancel={() => onOpenChange(false)} label="Cancelar inscrição" destructive />
    </form>
  )
}

export function RenameTeamDialog({
  registration,
  onOpenChange,
  arenaId,
  onDone,
}: {
  registration: ChampionshipRegistration | null
  onOpenChange: (open: boolean) => void
  arenaId: string
  onDone: () => void
}) {
  return (
    <StandardModal
      open={registration !== null}
      onOpenChange={onOpenChange}
      title="Corrigir nome da equipe"
      description="O novo nome aparece na chave, na programação, nos resultados e no pódio. Lançamentos financeiros já feitos mantêm o nome antigo."
    >
      {registration && <RenameTeamForm key={registration.id} registration={registration} onOpenChange={onOpenChange} arenaId={arenaId} onDone={onDone} />}
    </StandardModal>
  )
}

function RenameTeamForm({
  registration,
  onOpenChange,
  arenaId,
  onDone,
}: {
  registration: ChampionshipRegistration
  onOpenChange: (open: boolean) => void
  arenaId: string
  onDone: () => void
}) {
  const [teamName, setTeamName] = useState(registration.team_name ?? '')
  const [pending, setPending] = useState(false)

  async function submit() {
    const nameError = teamNameError(teamName)
    if (nameError) {
      toast.error(nameError)
      return
    }
    if (teamName.trim() === registration.team_name) {
      onOpenChange(false)
      return
    }
    setPending(true)
    const result = await renameChampionshipTeamAction(arenaId, {
      registrationId: registration.id,
      expectedRevision: registration.revision,
      teamName: teamName.trim(),
    })
    setPending(false)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    toast.success('Nome da equipe corrigido.')
    onDone()
    onOpenChange(false)
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      <p className="text-sm text-arena-navy-800/70">
        {registration.code} · {registrationPeopleNames(registration).join(', ')}
      </p>
      <Field label="Nome da equipe" htmlFor="registration-rename-team">
        <Input id="registration-rename-team" className={inputClass} value={teamName} disabled={pending} onChange={event => setTeamName(event.target.value)} />
      </Field>
      <DialogActions pending={pending} onCancel={() => onOpenChange(false)} label="Salvar nome" />
    </form>
  )
}
