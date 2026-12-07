'use client'

import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { qrSvgShape } from '../ticket-qr'

export function TicketQr({ value, size = 160, label, className }: { value: string; size?: number; label: string; className?: string }) {
  const shape = useMemo(() => qrSvgShape(value), [value])
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${shape.size} ${shape.size}`} width={size} height={size} shapeRendering="crispEdges" className={cn('rounded-md bg-white', className)}>
      <rect width="100%" height="100%" fill="#fff" />
      <path d={shape.d} fill="#001524" />
    </svg>
  )
}
