'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { WizardStepState } from '../wizard-steps'

export function ChampionshipStepper({
  steps,
  states,
  reachable,
  onSelect,
}: {
  steps: readonly { id: string; title: string; description: string }[]
  states: WizardStepState[]
  reachable: boolean
  onSelect: (index: number) => void
}) {
  const current = states.findIndex(state => state.current)
  return (
    <nav aria-label="Etapas do cadastro" className="lg:sticky lg:top-6 lg:self-start">
      <ol className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible">
        {steps.map((step, index) => {
          const state = states[index]
          const enabled = reachable && !state.current
          return (
            <li key={step.id} className="shrink-0 lg:shrink">
              <button
                type="button"
                disabled={!enabled}
                onClick={() => onSelect(index)}
                aria-current={state.current ? 'step' : undefined}
                className={cn(
                  'flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors disabled:cursor-default',
                  state.current ? 'border-arena-button/40 bg-white shadow-sm' : 'border-transparent enabled:hover:bg-white/70',
                )}
              >
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                    state.error
                      ? 'bg-red-100 text-red-600'
                      : state.done
                        ? 'bg-emerald-500 text-white'
                        : state.current
                          ? 'bg-arena-button text-white'
                          : 'bg-arena-navy-800/10 text-arena-navy-800/60',
                  )}
                >
                  {state.done && !state.error ? <Check className="h-4 w-4" aria-label="Etapa concluída" /> : index + 1}
                </span>
                <span className="min-w-0 leading-tight">
                  <span
                    className={cn(
                      'block whitespace-nowrap text-sm font-bold lg:whitespace-normal',
                      state.current ? 'text-arena-navy-800' : 'text-arena-navy-800/70',
                    )}
                  >
                    {step.title}
                  </span>
                  <span className="hidden text-[11px] text-arena-navy-800/45 lg:block">{step.description}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="mt-3 hidden px-3 text-xs text-arena-navy-800/45 lg:block">
        Etapa {current + 1} de {steps.length}. Os dados preenchidos ficam guardados ao voltar.
      </p>
    </nav>
  )
}
