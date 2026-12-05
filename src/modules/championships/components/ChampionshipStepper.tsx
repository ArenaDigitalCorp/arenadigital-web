'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ChampionshipStepper({
  steps,
  current,
  reachable,
  onSelect,
}: {
  steps: string[]
  current: number
  reachable: (index: number) => boolean
  onSelect: (index: number) => void
}) {
  return (
    <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6" aria-label="Etapas do cadastro">
      {steps.map((label, index) => {
        const isCurrent = index === current
        const isComplete = index < current
        const enabled = !isCurrent && reachable(index)
        return (
          <li key={label}>
            <button
              type="button"
              disabled={!enabled}
              aria-current={isCurrent ? 'step' : undefined}
              onClick={() => onSelect(index)}
              className={cn(
                'flex w-full items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-colors',
                isCurrent && 'border-arena-button bg-arena-button/5 text-arena-navy-800',
                !isCurrent && isComplete && 'border-emerald-200 bg-emerald-50/60 text-emerald-800',
                !isCurrent && !isComplete && 'border-slate-200 bg-white text-arena-navy-800/50',
                enabled ? 'hover:border-arena-navy-800/30' : !isCurrent && 'cursor-not-allowed',
              )}
            >
              <span
                className={cn(
                  'grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px]',
                  isCurrent && 'border-arena-button bg-white text-arena-button',
                  !isCurrent && isComplete && 'border-emerald-500 bg-white text-emerald-700',
                  !isCurrent && !isComplete && 'border-slate-300 bg-white',
                )}
              >
                {isComplete ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span className="leading-tight">{label}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
