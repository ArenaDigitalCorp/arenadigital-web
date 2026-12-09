'use client'

import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ImageUpload } from '@/components/ui/image-upload'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Circuit } from '../circuit-types'
import { seasonLabel } from '../circuit-view'
import type { ChampionshipDraft } from '../payload'
import { PARTICIPATION_CHOICE_LABEL, type ParticipationChoice } from '../labels'
import type { LocationKind } from '../types'
import { ChoiceCards, Field, Section, inputClass, textareaClass } from './form'

export type DraftChange = (patch: Partial<ChampionshipDraft>) => void

interface FieldsProps {
  draft: ChampionshipDraft
  onChange: DraftChange
  disabled?: boolean
}

export function BasicFields({
  draft,
  onChange,
  disabled,
  bannerFile,
  onBannerFile,
  descriptionRequired = false,
}: FieldsProps & { bannerFile: File | null; onBannerFile: (file: File | null) => void; descriptionRequired?: boolean }) {
  const hasBanner = Boolean(bannerFile || draft.bannerUrl)
  return (
    <div className="space-y-8">
      <Section title="Informações do campeonato" description="Nome, descrição e contato aparecem para os atletas no app.">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <Field label="Nome do campeonato" htmlFor="championship-name">
              <Input
                id="championship-name"
                value={draft.name}
                maxLength={120}
                disabled={disabled}
                onChange={event => onChange({ name: event.target.value })}
                placeholder="Ex.: Copa de Verão de Beach Tennis"
                className={inputClass}
              />
            </Field>
            <Field
              label="Descrição"
              htmlFor="championship-description"
              hint={descriptionRequired
                ? 'Obrigatória, com pelo menos 10 caracteres. Conte o que o atleta precisa saber antes de se inscrever.'
                : 'Opcional. Conte o que o atleta precisa saber antes de se inscrever.'}
            >
              <Textarea
                id="championship-description"
                value={draft.description}
                maxLength={5000}
                disabled={disabled}
                onChange={event => onChange({ description: event.target.value })}
                className={textareaClass}
              />
            </Field>
          </div>
          <Field label="Imagem de capa" hint="Opcional. JPG, PNG ou WebP.">
            <ImageUpload
              label="Imagem de capa do campeonato"
              value={draft.bannerUrl || undefined}
              file={bannerFile}
              disabled={disabled}
              onChange={onBannerFile}
              className="h-[180px]"
            />
            {hasBanner && !disabled && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => {
                  onBannerFile(null)
                  onChange({ bannerUrl: '' })
                }}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Remover imagem
              </Button>
            )}
          </Field>
        </div>
      </Section>

      <Section title="Organização e público">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Organizador exibido" htmlFor="championship-organizer" hint="Por padrão, o nome da arena.">
            <Input
              id="championship-organizer"
              value={draft.organizerDisplayName}
              maxLength={120}
              disabled={disabled}
              onChange={event => onChange({ organizerDisplayName: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Público-alvo" htmlFor="championship-audience" hint="Opcional.">
            <Input
              id="championship-audience"
              value={draft.targetAudience}
              maxLength={200}
              disabled={disabled}
              onChange={event => onChange({ targetAudience: event.target.value })}
              placeholder="Ex.: atletas amadores"
              className={inputClass}
            />
          </Field>
          <Field label="Faixa etária" htmlFor="championship-age" hint="Opcional. Texto exibido; a idade de cada categoria é validada na inscrição.">
            <Input
              id="championship-age"
              value={draft.ageRangeLabel}
              maxLength={60}
              disabled={disabled}
              onChange={event => onChange({ ageRangeLabel: event.target.value })}
              placeholder="Ex.: a partir de 16 anos"
              className={inputClass}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Telefone de contato" htmlFor="championship-phone" hint="Opcional.">
              <Input
                id="championship-phone"
                value={draft.contactPhone}
                maxLength={30}
                disabled={disabled}
                onChange={event => onChange({ contactPhone: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="E-mail de contato" htmlFor="championship-email" hint="Opcional.">
              <Input
                id="championship-email"
                type="email"
                value={draft.contactEmail}
                maxLength={200}
                disabled={disabled}
                onChange={event => onChange({ contactEmail: event.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        </div>
      </Section>
    </div>
  )
}

const LOCATION_OPTIONS: { value: LocationKind; label: string; description: string }[] = [
  { value: 'arena', label: 'Na arena', description: 'Usa o endereço cadastrado da arena.' },
  { value: 'other', label: 'Outro local', description: 'Informe o endereço completo.' },
  { value: 'to_confirm', label: 'A confirmar', description: 'Publica sem endereço definido.' },
]

export function ScheduleFields({
  draft,
  onChange,
  disabled,
  season = null,
}: FieldsProps & { season?: Pick<Circuit, 'season_starts_on' | 'season_ends_on'> | null }) {
  return (
    <div className="space-y-8">
      <Section title="Data e horário" description="Horário de Brasília. A data de início é obrigatória para publicar.">
        <div className="grid gap-5 sm:grid-cols-2 lg:max-w-2xl">
          <Field label="Início" htmlFor="championship-starts" hint={season ? `Dentro da temporada: ${seasonLabel(season)}.` : undefined}>
            <Input
              id="championship-starts"
              type="datetime-local"
              value={draft.startsAt}
              min={season ? `${season.season_starts_on}T00:00` : undefined}
              max={season ? `${season.season_ends_on}T23:59` : undefined}
              disabled={disabled}
              onChange={event => onChange({ startsAt: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Término" htmlFor="championship-ends" hint="Opcional.">
            <Input
              id="championship-ends"
              type="datetime-local"
              value={draft.endsAt}
              min={draft.startsAt || undefined}
              disabled={disabled}
              onChange={event => onChange({ endsAt: event.target.value })}
              className={inputClass}
            />
          </Field>
        </div>
      </Section>

      <Section title="Local">
        <ChoiceCards
          name="Local do campeonato"
          value={draft.locationKind}
          options={LOCATION_OPTIONS}
          disabled={disabled}
          onChange={locationKind => onChange({ locationKind })}
        />
        {draft.locationKind !== 'to_confirm' && (
          <Field
            label={draft.locationKind === 'other' ? 'Endereço' : 'Observações do local'}
            htmlFor="championship-location"
            hint={draft.locationKind === 'other' ? 'Obrigatório para publicar.' : 'Opcional. Ex.: quadras 1 a 4.'}
          >
            <Textarea
              id="championship-location"
              value={draft.locationDetails}
              maxLength={500}
              disabled={disabled}
              onChange={event => onChange({ locationDetails: event.target.value })}
              className="min-h-[80px] rounded-lg border-arena-navy-800/15"
            />
          </Field>
        )}
      </Section>
    </div>
  )
}

const PARTICIPATION_OPTIONS: { value: ParticipationChoice; label: string; description: string }[] = [
  { value: 'free', label: PARTICIPATION_CHOICE_LABEL.free, description: 'Nenhuma categoria cobra valor.' },
  { value: 'paid', label: PARTICIPATION_CHOICE_LABEL.paid, description: 'Cada categoria tem seu valor, pago por Pix, cartão ou no caixa da arena.' },
  { value: 'paid_and_tickets', label: PARTICIPATION_CHOICE_LABEL.paid_and_tickets, description: 'Inscrição para competir e ingresso para acessar o local.' },
]

export function ParticipationFields({
  draft,
  onChange,
  disabled,
  modeLocked,
  mode,
  onModeChange,
}: FieldsProps & { modeLocked?: boolean; mode?: ParticipationChoice; onModeChange?: (mode: ParticipationChoice) => void }) {
  return (
    <div className="space-y-8">
      <Section
        title="Formato de participação"
        description={modeLocked ? 'O formato de participação não muda depois da publicação.' : 'O atleta paga por Pix ou cartão na inscrição, ou a arena confirma o pagamento no caixa.'}
      >
        <ChoiceCards
          name="Formato de participação"
          value={mode ?? draft.participationMode}
          options={PARTICIPATION_OPTIONS}
          disabled={disabled || modeLocked}
          onChange={value => {
            if (onModeChange) onModeChange(value)
            else if (value !== 'paid_and_tickets') onChange({ participationMode: value })
          }}
        />
      </Section>
      <Section title="Limite por atleta">
        <Field
          label="Inscrições por atleta neste campeonato"
          htmlFor="championship-max-entries"
          hint="Opcional, de 1 a 20. Em branco, o atleta pode se inscrever em todas as categorias."
          className="max-w-xs"
        >
          <Input
            id="championship-max-entries"
            type="number"
            inputMode="numeric"
            min={1}
            max={20}
            value={draft.maxEntriesPerAthlete}
            disabled={disabled}
            onChange={event => onChange({ maxEntriesPerAthlete: event.target.value })}
            className={inputClass}
          />
        </Field>
      </Section>
    </div>
  )
}

export function RegulationFields({ draft, onChange, disabled }: FieldsProps) {
  return (
    <div className="space-y-8">
      <Section title="Regulamento" description="Regras de disputa, pontuação, W.O. e conduta. Opcional, mas recomendado.">
        <Textarea
          aria-label="Regulamento"
          value={draft.regulation}
          maxLength={50000}
          disabled={disabled}
          onChange={event => onChange({ regulation: event.target.value })}
          className="min-h-[260px] rounded-lg border-arena-navy-800/15"
        />
      </Section>
      <Section
        title="Política de cancelamento"
        description="Texto exibido ao atleta. O estorno de inscrição paga é decidido pela arena em cada cancelamento."
      >
        <Textarea
          aria-label="Política de cancelamento"
          value={draft.cancellationPolicy}
          maxLength={5000}
          disabled={disabled}
          onChange={event => onChange({ cancellationPolicy: event.target.value })}
          placeholder="Ex.: cancelamentos até 7 dias antes do início têm reembolso integral."
          className={textareaClass}
        />
      </Section>
    </div>
  )
}
