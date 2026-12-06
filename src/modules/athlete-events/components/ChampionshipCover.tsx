import type { ReactNode } from 'react'
import { Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { bannerStyle } from '../format'

export const COVER_GRADIENT = 'bg-gradient-to-br from-[#ff6b00] via-[#f9a91f] to-[#ffd36b]'

export function ChampionshipCover({
  name,
  bannerUrl,
  className,
  iconClassName = 'h-10 w-10',
  children,
}: {
  name: string
  bannerUrl: string | null
  className?: string
  iconClassName?: string
  children?: ReactNode
}) {
  const banner = bannerStyle(bannerUrl)
  return (
    <div
      className={cn('relative overflow-hidden bg-cover bg-center', !banner && COVER_GRADIENT, className)}
      style={banner}
      role={banner ? 'img' : undefined}
      aria-label={banner ? `Capa de ${name}` : undefined}
    >
      {!banner && (
        <>
          <div className="absolute -right-6 -top-8 h-32 w-32 rounded-full bg-white/10" aria-hidden />
          <div className="absolute -bottom-10 left-10 h-24 w-24 rounded-full bg-white/10" aria-hidden />
          <Trophy className={cn('absolute bottom-3 right-3 text-white/35', iconClassName)} aria-hidden />
        </>
      )}
      {children && <div className="relative h-full">{children}</div>}
    </div>
  )
}
