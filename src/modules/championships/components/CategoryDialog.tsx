'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DecimalInput } from '@/components/ui/decimal-input'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { StandardModal } from '@/components/ui/standard-modal'
import { saveChampionshipCategoryAction } from '../actions'
import { isSecondChanceFormat, MAX_RETURN_LEG_ENTRIES, MAX_ROUND_ROBIN_ENTRIES, MAX_SECOND_CHANCE_ENTRIES, MIN_SECOND_CHANCE_ENTRIES, SCORING_PRESETS, type LeagueLegs, type ScoringPreset } from '../bracket/rules'
import { TEAM_SIZE_MAX, TEAM_SIZE_MIN } from '../composition'
import { DIVISION_LABEL, formatLabel } from '../labels'
import { categoryDraftFrom, emptyCategoryDraft, keptRegistrationClocks, validateCategoryDraft, type CategoryDraft } from '../payload'
import { categorySportLocked } from '../registrations'
import type { Championship, ChampionshipCategory, ChampionshipFormat, Division, SportOption } from '../types'
import { ChoiceCards, Field, inputClass, selectClass } from './form'

const DIVISIONS: Division[] = ['open', 'male', 'female', 'mixed']
const FORMAT_CHOICES: { value: string; format: ChampionshipFormat; legs: LeagueLegs }[] = [
  { value: 'groups_knockout', format: 'groups_knockout', legs: 1 },
  { value: 'single_elimination', format: 'single_elimination', legs: 1 },
  { value: 'repechage', format: 'repechage', legs: 1 },
  { value: 'double_elimination', format: 'double_elimination', legs: 1 },
  { value: 'round_robin', format: 'round_robin', legs: 1 },
  { value: 'round_robin:2', format: 'round_robin', legs: 2 },
]
const STAGE_FORMATS: ChampionshipFormat[] = ['single_elimination', 'groups_knockout', 'round_robin']
const COMPOSITION_CHOICES = [
  { value: 'single', label: 'Individual', description: 'Um atleta por inscrição.' },
  { value: 'double', label: 'Dupla', description: 'Dois atletas por inscrição.' },
  { value: 'team', label: 'Equipe', description: `De ${TEAM_SIZE_MIN} a ${TEAM_SIZE_MAX} atletas, com nome da equipe.` },
] as const

const CIRCUIT_CATEGORY_LOCKED = 'Não muda depois que a categoria recebe inscrições, mesmo canceladas ou vencidas. Crie outra categoria.'

function categoryHasRegistrations(championship: Championship, category: ChampionshipCategory | null): boolean {
  if (!category) return false
  return category.occupied > 0 || championship.registrations.some(registration => registration.category_id === category.id)
}

function formatChoiceValue(draft: Pick<CategoryDraft, 'format' | 'legs'>): string {
  return draft.format === 'round_robin' && draft.legs === 2 ? 'round_robin:2' : draft.format
}

interface CategoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  arenaId: string
  championship: Championship
  category: ChampionshipCategory | null
  sports: SportOption[]
  onSaved: (championship: Championship) => void
}

function initialDraft(championship: Championship, category: ChampionshipCategory | null, sports: SportOption[]): CategoryDraft {
  if (category) return categoryDraftFrom(category)
  const draft = emptyCategoryDraft(championship.participation_mode, championship.categories.length)
  const stage = championship.circuit_stage
  if (stage) {
    const only = stage.categories.length === 1 ? stage.categories[0] : null
    return {
      ...draft,
      sportId: stage.sport_id,
      circuitCategoryId: only?.id ?? '',
      composition: only?.composition ?? draft.composition,
      name: only?.name ?? draft.name,
      format: STAGE_FORMATS.includes(draft.format) ? draft.format : 'single_elimination',
    }
  }
  const usedSports = championship.categories.filter(item => !item.archived_at).map(item => item.sport_id)
  const sportId = usedSports[usedSports.length - 1] ?? (sports.length === 1 ? sports[0].id : '')
  return { ...draft, sportId }
}

export function CategoryDialog(props: CategoryDialogProps) {
  return (
    <StandardModal
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={props.category ? 'Editar categoria' : 'Nova categoria'}
      description="Cada categoria tem suas vagas, valor, prazo de inscrição e formato de disputa."
      size="wide"
    >
      {props.open && <CategoryForm key={props.category?.id ?? 'new'} {...props} />}
    </StandardModal>
  )
}

function CategoryForm({ onOpenChange, arenaId, championship, category, sports, onSaved }: CategoryDialogProps) {
  const [draft, setDraft] = useState<CategoryDraft>(() => initialDraft(championship, category, sports))
  const [saving, setSaving] = useState(false)
  const paid = championship.participation_mode === 'paid'
  const secondChance = isSecondChanceFormat(draft.format)
  const returnLeg = formatChoiceValue(draft) === 'round_robin:2'
  const singleLeg = draft.format === 'round_robin' && !returnLeg
  const sport = sports.find(item => item.id === draft.sportId)
  const lockedByEntries = Boolean(category && category.occupied > 0)
  const sportLocked = Boolean(category && categorySportLocked(championship.registrations, category.id))
  const [circuitRefused, setCircuitRefused] = useState(false)
  const circuitLocked = circuitRefused || categoryHasRegistrations(championship, category)
  const stage = championship.circuit_stage ?? null
  const formatChoices = stage ? FORMAT_CHOICES.filter(item => STAGE_FORMATS.includes(item.format)) : FORMAT_CHOICES
  const compositionChoices = stage ? COMPOSITION_CHOICES.filter(item => item.value !== 'team') : COMPOSITION_CHOICES
  const change = (patch: Partial<CategoryDraft>) => setDraft(current => ({ ...current, ...patch }))
  const keptClocks = keptRegistrationClocks(draft)

  function chooseCircuitCategory(id: string) {
    const chosen = stage?.categories.find(item => item.id === id)
    if (!chosen) {
      change({ circuitCategoryId: '' })
      return
    }
    setDraft(current => ({
      ...current,
      circuitCategoryId: chosen.id,
      composition: chosen.composition,
      name: current.name.trim() ? current.name : chosen.name,
    }))
  }

  async function save() {
    if (stage && !draft.circuitCategoryId) {
      toast.error('Escolha a categoria do circuito.')
      return
    }
    const validation = validateCategoryDraft(draft)
    if (!validation.ok) {
      toast.error(validation.error)
      return
    }
    setSaving(true)
    const result = await saveChampionshipCategoryAction(arenaId, championship.id, category?.id ?? null, category?.revision ?? null, validation.payload)
    setSaving(false)
    if (!result.success) {
      toast.error(result.error)
      if (category && result.code === 'circuit_category_has_registrations') {
        const original = categoryDraftFrom(category)
        change({ circuitCategoryId: original.circuitCategoryId, composition: original.composition })
        setCircuitRefused(true)
      }
      return
    }
    toast.success(category ? 'Categoria atualizada.' : 'Categoria criada.')
    onSaved(result.data)
    onOpenChange(false)
  }

  return (
    <form
      className="space-y-6"
      onSubmit={event => {
        event.preventDefault()
        void save()
      }}
    >
      {stage && (
        <Field
          label="Categoria do circuito"
          htmlFor="category-circuit-category"
          className="max-w-md"
          hint={circuitLocked ? CIRCUIT_CATEGORY_LOCKED : 'Os pontos desta categoria entram no ranking escolhido.'}
        >
          <NativeSelect
            id="category-circuit-category"
            value={draft.circuitCategoryId}
            disabled={saving || circuitLocked}
            onChange={event => chooseCircuitCategory(event.target.value)}
            className={selectClass}
          >
            <option value="">Escolha a categoria do circuito</option>
            {stage.categories.map(item => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.composition === 'single' ? 'Individual' : 'Dupla'}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <Field
          label="Esporte"
          htmlFor="category-sport"
          hint={stage ? 'Toda etapa usa a modalidade do circuito.' : sportLocked ? 'Não muda com inscrições, mesmo vencidas.' : undefined}
        >
          <NativeSelect
            id="category-sport"
            value={draft.sportId}
            disabled={saving || sportLocked || stage !== null}
            onChange={event => change({ sportId: event.target.value, levelId: '' })}
            className={selectClass}
          >
            <option value="">Escolha o esporte</option>
            {sports.map(item => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Nome da categoria" htmlFor="category-name">
          <Input
            id="category-name"
            value={draft.name}
            maxLength={80}
            disabled={saving}
            onChange={event => change({ name: event.target.value })}
            placeholder="Ex.: Masculino B"
            className={inputClass}
          />
        </Field>
        <Field label="Divisão" htmlFor="category-division" hint="Autodeclarada pelo atleta e conferida pela organização.">
          <NativeSelect
            id="category-division"
            value={draft.division}
            disabled={saving}
            onChange={event => change({ division: event.target.value as Division })}
            className={selectClass}
          >
            {DIVISIONS.map(item => (
              <option key={item} value={item}>
                {DIVISION_LABEL[item]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Nível" htmlFor="category-level" hint="Opcional e informativo.">
          <NativeSelect
            id="category-level"
            value={draft.levelId}
            disabled={saving || !sport || sport.levels.length === 0}
            onChange={event => change({ levelId: event.target.value })}
            className={selectClass}
          >
            <option value="">Todos os níveis</option>
            {sport?.levels.map(level => (
              <option key={level.id} value={level.id}>
                {level.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <Field
        label="Composição"
        hint={stage ? 'Segue a categoria do circuito.' : lockedByEntries ? 'Não muda com inscrições ativas.' : undefined}
      >
        <ChoiceCards
          name="Composição"
          columns={stage ? 2 : 3}
          value={draft.composition}
          disabled={saving || lockedByEntries || stage !== null}
          onChange={composition => change({ composition })}
          options={[...compositionChoices]}
        />
      </Field>

      {draft.composition === 'team' && (
        <Field
          label="Atletas por equipe"
          htmlFor="category-team-size"
          className="max-w-xs"
          hint={lockedByEntries ? 'Não muda com inscrições ativas.' : `Fixo para todas as equipes, de ${TEAM_SIZE_MIN} a ${TEAM_SIZE_MAX}, sem reservas.`}
        >
          <Input
            id="category-team-size"
            type="number"
            inputMode="numeric"
            min={TEAM_SIZE_MIN}
            max={TEAM_SIZE_MAX}
            required
            value={draft.teamSize}
            disabled={saving || lockedByEntries}
            onChange={event => change({ teamSize: event.target.value })}
            className={inputClass}
          />
        </Field>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Idade mínima" htmlFor="category-min-age" hint="Opcional.">
          <Input id="category-min-age" type="number" inputMode="numeric" min={0} max={120} value={draft.minAge} disabled={saving} onChange={event => change({ minAge: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Idade máxima" htmlFor="category-max-age" hint="Opcional.">
          <Input id="category-max-age" type="number" inputMode="numeric" min={0} max={120} value={draft.maxAge} disabled={saving} onChange={event => change({ maxAge: event.target.value })} className={inputClass} />
        </Field>
        <Field
          label="Vagas"
          htmlFor="category-capacity"
          hint={secondChance
            ? `Obrigatório neste formato: de ${MIN_SECOND_CHANCE_ENTRIES} a ${MAX_SECOND_CHANCE_ENTRIES}.`
            : returnLeg ? `Obrigatório com turno e returno: de 2 a ${MAX_RETURN_LEG_ENTRIES}.`
              : singleLeg ? `Obrigatório com turno único: de 2 a ${MAX_ROUND_ROBIN_ENTRIES}.` : 'Em branco: sem limite.'}
        >
          <Input
            id="category-capacity"
            type="number"
            inputMode="numeric"
            min={secondChance ? MIN_SECOND_CHANCE_ENTRIES : 2}
            max={secondChance ? MAX_SECOND_CHANCE_ENTRIES : returnLeg ? MAX_RETURN_LEG_ENTRIES : singleLeg ? MAX_ROUND_ROBIN_ENTRIES : 1024}
            required={secondChance || returnLeg || singleLeg}
            value={draft.capacity} disabled={saving} onChange={event => change({ capacity: event.target.value })} className={inputClass} />
        </Field>
        <Field label="Mínimo de inscrições" htmlFor="category-min-entries" hint="Opcional.">
          <Input id="category-min-entries" type="number" inputMode="numeric" min={2} max={1024} value={draft.minEntries} disabled={saving} onChange={event => change({ minEntries: event.target.value })} className={inputClass} />
        </Field>
      </div>

      {paid && (
        <div className="grid gap-5 sm:grid-cols-2 lg:max-w-2xl">
          <Field label="Valor da inscrição (R$)" htmlFor="category-fee" hint="Por inscrição (atleta, dupla ou equipe).">
            <DecimalInput id="category-fee" value={draft.fee} disabled={saving} onChange={event => change({ fee: event.target.value })} placeholder="0,00" className={inputClass} />
          </Field>
          <Field
            label="Prazo para pagar no caixa (horas)"
            htmlFor="category-hold"
            hint={draft.payAtVenueEnabled ? 'Depois disso, a vaga da inscrição pendente é liberada.' : 'Vale para a inscrição feita no balcão e para arena sem Pix e cartão ativos. Depois disso, a vaga é liberada.'}
          >
            <Input id="category-hold" type="number" inputMode="numeric" min={1} max={720} value={draft.cashHoldHours} disabled={saving} onChange={event => change({ cashHoldHours: event.target.value })} className={inputClass} />
          </Field>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="flex items-center gap-3 text-sm text-arena-navy-800">
              <Checkbox checked={draft.payAtVenueEnabled} disabled={saving} onCheckedChange={value => change({ payAtVenueEnabled: value === true })} aria-label="Aceitar pagamento na arena" />
              Aceitar pagamento na arena
            </label>
            <p className="text-xs text-arena-navy-800/60">
              {draft.payAtVenueEnabled
                ? 'Quem se inscreve pelo site pode reservar e pagar na arena dentro do prazo acima.'
                : 'Quem se inscreve pelo site paga com Pix ou cartão em até 1 hora, ou a vaga volta para a venda.'}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:max-w-2xl">
        <Field
          label="Abertura das inscrições"
          htmlFor="category-opens"
          hint={keptClocks.opens ? `Mantém o horário salvo: abre às ${keptClocks.opens}. Trocando a data, abre no começo do dia.` : 'Abre no começo do dia. Em branco: abre na publicação.'}
        >
          <Input id="category-opens" type="date" value={draft.registrationOpensOn} disabled={saving} onChange={event => change({ registrationOpensOn: event.target.value })} className={inputClass} />
        </Field>
        <Field
          label="Encerramento das inscrições"
          htmlFor="category-closes"
          hint={keptClocks.closes ? `Mantém o horário salvo: encerra às ${keptClocks.closes}. Trocando a data, vai até o fim do dia.` : 'Aceita inscrições até o fim do dia. Em branco: sem prazo final.'}
        >
          <Input id="category-closes" type="date" value={draft.registrationClosesOn} min={draft.registrationOpensOn || undefined} disabled={saving} onChange={event => change({ registrationClosesOn: event.target.value })} className={inputClass} />
        </Field>
      </div>

      <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
        <Field
          label="Formato de disputa"
          htmlFor="category-format"
          className="max-w-sm"
          hint={returnLeg ? `Até ${MAX_RETURN_LEG_ENTRIES} inscrições. O returno repete os jogos do turno com os lados trocados.` : undefined}
        >
          <NativeSelect
            id="category-format"
            value={formatChoiceValue(draft)}
            disabled={saving}
            onChange={event => {
              const choice = FORMAT_CHOICES.find(item => item.value === event.target.value)
              if (choice) change({ format: choice.format, legs: choice.legs })
            }}
            className={selectClass}
          >
            {formatChoices.map(item => (
              <option key={item.value} value={item.value}>
                {formatLabel(item.format, item.legs)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {draft.format === 'groups_knockout' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:max-w-xl">
            <Field label="Inscrições por grupo" htmlFor="category-group-size">
              <Input id="category-group-size" type="number" inputMode="numeric" min={3} max={16} value={draft.groupSize} disabled={saving} onChange={event => change({ groupSize: event.target.value })} className={inputClass} />
            </Field>
            <Field label="Classificados por grupo" htmlFor="category-qualifiers">
              <Input id="category-qualifiers" type="number" inputMode="numeric" min={1} max={8} value={draft.qualifiersPerGroup} disabled={saving} onChange={event => change({ qualifiersPerGroup: event.target.value })} className={inputClass} />
            </Field>
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2 lg:max-w-xl">
          <Field label="Placar" htmlFor="category-scoring">
            <NativeSelect
              id="category-scoring"
              value={draft.scoring}
              disabled={saving}
              onChange={event => change({ scoring: event.target.value as ScoringPreset })}
              className={selectClass}
            >
              {SCORING_PRESETS.map(item => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Games por set" htmlFor="category-games" hint="Vence o set quem chegar primeiro, com 2 de vantagem.">
            <Input id="category-games" type="number" inputMode="numeric" min={1} max={9} value={draft.gamesPerSet} disabled={saving} onChange={event => change({ gamesPerSet: event.target.value })} className={inputClass} />
          </Field>
        </div>
        {draft.format !== 'round_robin' && !secondChance && (
          <label className="flex items-center gap-3 text-sm text-arena-navy-800">
            <Checkbox checked={draft.thirdPlace} disabled={saving} onCheckedChange={value => change({ thirdPlace: value === true })} aria-label="Disputa de 3º lugar" />
            Disputa de 3º lugar
          </label>
        )}
        <p className="text-xs text-arena-navy-800/60">O formato e o placar valem para a chave gerada depois do fim das inscrições.</p>
      </div>

      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
        <Button type="button" variant="outline" className="h-11 px-5" disabled={saving} onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving} className="h-11 bg-arena-button px-5 font-semibold text-white hover:bg-arena-button-hover">
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {category ? 'Salvar categoria' : 'Adicionar categoria'}
        </Button>
      </div>
    </form>
  )
}
