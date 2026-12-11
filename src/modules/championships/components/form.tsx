'use client'

import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { joinLocalInput, splitLocalInput } from '../datetime'

export const inputClass = 'h-11 rounded-lg border-arena-navy-800/15'
export const selectClass = 'h-11 w-full rounded-lg border border-arena-navy-800/15 bg-white px-3 text-sm text-arena-navy-800 disabled:cursor-not-allowed disabled:opacity-60'
export const textareaClass = 'min-h-[120px] rounded-lg border-arena-navy-800/15'

export function Field({
  label,
  htmlFor,
  hint,
  className,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor} className="text-sm font-semibold text-arena-navy-800">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-arena-navy-800/60">{hint}</p>}
    </div>
  )
}

export function DateTimeFields({
  id,
  value,
  onChange,
  dateLabel,
  timeLabel,
  minDate,
  maxDate,
  hint,
  disabled,
  className,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  dateLabel: string
  timeLabel: string
  minDate?: string
  maxDate?: string
  hint?: ReactNode
  disabled?: boolean
  className?: string
}) {
  const { date, time } = splitLocalInput(value)
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="grid grid-cols-[minmax(0,1fr)_8rem] items-end gap-3 sm:max-w-md">
        <Field label={dateLabel} htmlFor={`${id}-date`}>
          <Input
            id={`${id}-date`}
            type="date"
            value={date}
            min={minDate || undefined}
            max={maxDate || undefined}
            disabled={disabled}
            aria-describedby={hintId}
            onChange={event => onChange(joinLocalInput(event.target.value, time))}
            className={inputClass}
          />
        </Field>
        <Field label={timeLabel} htmlFor={`${id}-time`} className="[&>label]:whitespace-nowrap">
          <Input
            id={`${id}-time`}
            type="time"
            value={time}
            disabled={disabled}
            aria-describedby={hintId}
            onChange={event => onChange(joinLocalInput(date, event.target.value))}
            className={cn(inputClass, 'font-mono')}
          />
        </Field>
      </div>
      {hint && (
        <p id={hintId} className="text-xs text-arena-navy-800/60">
          {hint}
        </p>
      )}
    </div>
  )
}

export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h3 className="font-heading text-lg font-bold text-arena-navy-800">{title}</h3>
        {description && <p className="text-sm text-arena-navy-800/60">{description}</p>}
      </div>
      {children}
    </section>
  )
}

export interface ChoiceOption<T extends string> {
  value: T
  label: string
  description?: string
  disabled?: boolean
  badge?: string
}

export function ChoiceCards<T extends string>({
  name,
  value,
  options,
  onChange,
  disabled,
  columns = 3,
}: {
  name: string
  value: T
  options: ChoiceOption<T>[]
  onChange: (value: T) => void
  disabled?: boolean
  columns?: 2 | 3
}) {
  return (
    <div role="radiogroup" aria-label={name} className={cn('grid gap-3', columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
      {options.map(option => {
        const selected = option.value === value
        const blocked = disabled || option.disabled
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={blocked}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex flex-col items-start gap-1 rounded-lg border px-4 py-3 text-left transition-colors',
              selected ? 'border-arena-button bg-arena-button/5 ring-1 ring-arena-button' : 'border-arena-navy-800/15 bg-white hover:border-arena-navy-800/30',
              blocked && 'cursor-not-allowed opacity-55 hover:border-arena-navy-800/15',
            )}
          >
            <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold text-arena-navy-800">
              {option.label}
              {option.badge && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {option.badge}
                </span>
              )}
            </span>
            {option.description && <span className="text-xs text-arena-navy-800/60">{option.description}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function DialogActions({ pending, onCancel, label, destructive = false }: { pending: boolean; onCancel: () => void; label: string; destructive?: boolean }) {
  return (
    <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
      <Button type="button" variant="outline" className="h-11 px-5" disabled={pending} onClick={onCancel}>
        Voltar
      </Button>
      <Button
        type="submit"
        disabled={pending}
        className={destructive ? 'h-11 bg-red-600 px-5 font-semibold text-white hover:bg-red-700' : 'h-11 bg-arena-button px-5 font-semibold text-white hover:bg-arena-button-hover'}
      >
        {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {label}
      </Button>
    </div>
  )
}
