import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { cardClass } from './styles'

export function AuthCard({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:py-14">
      <div className={cn(cardClass, 'space-y-6 p-6 sm:p-8')}>
        <div className="space-y-1.5">
          <h1 className="font-heading text-2xl font-bold text-arena-navy-800">{title}</h1>
          {description && <div className="text-sm text-arena-navy-800/60">{description}</div>}
        </div>
        {children}
      </div>
    </div>
  )
}
