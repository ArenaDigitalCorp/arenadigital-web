'use client'

import Link from 'next/link'
import { Medal } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import type { StageFinalDraft } from '../circuit-payload'
import type { Circuit } from '../circuit-types'
import { seasonLabel, weightLabel, weightOptions } from '../circuit-view'
import { Field, inputClass, selectClass, Section } from './form'
import { StageFinalFields } from './StageFinalFields'

export function CircuitStageFields({
  circuit,
  circuitHref,
  startsAt,
  onStartsAt,
  weightPercent,
  weightEditable,
  onWeight,
  final,
  onFinal,
  disabled,
}: {
  circuit: Pick<Circuit, 'name' | 'code' | 'season_starts_on' | 'season_ends_on'>
  circuitHref: string
  startsAt: string
  onStartsAt: (value: string) => void
  weightPercent: number
  weightEditable: boolean
  onWeight: (value: number) => void
  final: StageFinalDraft
  onFinal: (draft: StageFinalDraft) => void
  disabled: boolean
}) {
  return (
    <Section title="Etapa do circuito" description="A etapa é um campeonato com inscrições e chaves próprias. Os pontos entram no ranking do circuito.">
      <div className="flex items-start gap-3 rounded-lg border border-arena-navy-800/10 bg-arena-navy-800/[0.03] px-4 py-3 text-sm">
        <Medal className="mt-0.5 h-4 w-4 shrink-0 text-arena-button" aria-hidden />
        <p className="text-arena-navy-800/75">
          Circuito{' '}
          <Link href={circuitHref} className="font-semibold text-arena-navy-800 hover:text-arena-button hover:underline">
            {circuit.name}
          </Link>{' '}
          <span className="font-mono text-xs text-arena-navy-800/50">{circuit.code}</span> · Temporada {seasonLabel(circuit)}
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:max-w-2xl">
        <Field label="Início da etapa" htmlFor="circuit-stage-starts" hint="Horário de Brasília, dentro da temporada.">
          <Input
            id="circuit-stage-starts"
            type="datetime-local"
            value={startsAt}
            min={`${circuit.season_starts_on}T00:00`}
            max={`${circuit.season_ends_on}T23:59`}
            disabled={disabled}
            onChange={event => onStartsAt(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field
          label="Peso da etapa"
          htmlFor="circuit-stage-weight"
          hint={weightEditable ? 'Multiplica os pontos da etapa no ranking. 1 é o normal.' : 'O peso muda na aba Etapas do circuito.'}
        >
          <NativeSelect
            id="circuit-stage-weight"
            className={selectClass}
            value={weightPercent}
            disabled={disabled || !weightEditable}
            onChange={event => onWeight(Number(event.target.value))}
          >
            {weightOptions(weightPercent).map(percent => (
              <option key={percent} value={percent}>
                {weightLabel(percent)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <StageFinalFields
        id="circuit-stage"
        draft={final}
        onChange={onFinal}
        disabled={disabled || !weightEditable}
        lockedReason={weightEditable ? null : 'A grande final e o critério de classificação mudam na aba Etapas do circuito, com a etapa em rascunho.'}
      />
    </Section>
  )
}
