import type { ComponentType, ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

type Icon = ComponentType<{ className?: string }>

export function KpiCard({ label, value, detail, icon: IconComponent }: { label: string; value: ReactNode; detail?: string; icon?: Icon }) {
  return (
    <Card className="gap-1 rounded-xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-widest text-arena-navy-800/45">{label}</p>
        {IconComponent && <IconComponent className="h-4 w-4 text-arena-navy-800/30" />}
      </div>
      <p className="text-2xl font-black leading-tight text-arena-navy-800">{value}</p>
      {detail && <p className="text-xs font-medium text-arena-navy-800/50">{detail}</p>}
    </Card>
  )
}

export function SectionCard({
  title,
  description,
  actions,
  className,
  children,
}: {
  title?: string
  description?: string
  actions?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={cn('gap-0 rounded-lg border border-slate-100 bg-white px-6 py-6 shadow-sm', className)}>
      {(title || actions) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            {title && <h3 className="font-heading text-lg font-bold text-arena-navy-800">{title}</h3>}
            {description && <p className="text-sm text-arena-navy-800/55">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </Card>
  )
}

export function SectionLink({ onClick, className, children }: { onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex items-center gap-1 text-xs font-semibold hover:underline', className ?? 'text-arena-button')}>
      {children} <ArrowRight className="h-3 w-3" />
    </button>
  )
}

export function PanelEmpty({ icon: IconComponent, title, text, action }: { icon: Icon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
      <span className="mb-1 grid h-12 w-12 place-items-center rounded-full bg-arena-navy-800/5">
        <IconComponent className="h-6 w-6 text-arena-navy-800/40" />
      </span>
      <p className="font-heading text-base font-bold text-arena-navy-800">{title}</p>
      {text && <p className="max-w-md text-sm text-arena-navy-800/55">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
