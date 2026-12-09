'use client'

import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { FINAL_ELIGIBILITY_MAX, type FinalEligibilityChoice, type StageFinalDraft } from '../circuit-payload'
import { FINAL_ELIGIBILITY_CHOICE_LABEL } from '../final-eligibility'
import { Field, inputClass, selectClass } from './form'

const CHOICES: FinalEligibilityChoice[] = ['free', 'top_n', 'min_points']

const CHOICE_HINT: Record<FinalEligibilityChoice, string> = {
  free: 'Qualquer atleta pode se inscrever na final, como numa etapa comum.',
  top_n: 'Entram os primeiros do ranking de cada categoria. Quem empata no corte também entra.',
  min_points: 'Entra quem tem pelo menos essa pontuação no ranking da categoria.',
}

export function StageFinalFields({
  id,
  draft,
  onChange,
  disabled,
  lockedReason,
}: {
  id: string
  draft: StageFinalDraft
  onChange: (draft: StageFinalDraft) => void
  disabled: boolean
  lockedReason?: string | null
}) {
  const valueId = `${id}-value`
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-3">
          <Switch
            id={`${id}-final`}
            checked={draft.isFinal}
            disabled={disabled}
            onCheckedChange={checked => onChange({ ...draft, isFinal: checked })}
          />
          <label htmlFor={`${id}-final`} className="text-sm font-semibold text-arena-navy-800">
            Grande final
          </label>
        </div>
        <p className="text-xs text-arena-navy-800/60">
          {lockedReason ?? 'A final é a última etapa da temporada. Depois de publicada, o circuito não aceita etapas novas.'}
        </p>
      </div>
      {draft.isFinal && (
        <div className="grid gap-5 sm:grid-cols-2 lg:max-w-2xl">
          <Field label="Quem pode se inscrever" htmlFor={`${id}-criterion`} hint={CHOICE_HINT[draft.choice]}>
            <NativeSelect
              id={`${id}-criterion`}
              className={selectClass}
              value={draft.choice}
              disabled={disabled}
              onChange={event => onChange({ ...draft, choice: event.target.value as FinalEligibilityChoice, value: '' })}
            >
              {CHOICES.map(choice => (
                <option key={choice} value={choice}>
                  {FINAL_ELIGIBILITY_CHOICE_LABEL[choice]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {draft.choice !== 'free' && (
            <Field
              label={draft.choice === 'top_n' ? 'Classificados por categoria' : 'Pontuação mínima'}
              htmlFor={valueId}
              hint={
                draft.choice === 'top_n'
                  ? `De 1 a ${FINAL_ELIGIBILITY_MAX.top_n.toLocaleString('pt-BR')}. Na dupla, os dois atletas precisam estar no corte.`
                  : `De 1 a ${FINAL_ELIGIBILITY_MAX.min_points.toLocaleString('pt-BR')} pontos. Na dupla, os dois atletas precisam ter a pontuação.`
              }
            >
              <Input
                id={valueId}
                type="number"
                inputMode="numeric"
                min={1}
                max={FINAL_ELIGIBILITY_MAX[draft.choice]}
                step={1}
                value={draft.value}
                disabled={disabled}
                onChange={event => onChange({ ...draft, value: event.target.value })}
                className={inputClass}
              />
            </Field>
          )}
        </div>
      )}
    </div>
  )
}
