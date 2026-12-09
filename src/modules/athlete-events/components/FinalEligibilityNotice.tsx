import Link from 'next/link'
import { ChevronRight, Trophy } from 'lucide-react'
import type { FinalEligibility } from '@/modules/championships/circuit-types'
import { publicFinalEligibilityLines } from '@/modules/championships/final-eligibility'

export function FinalEligibilityNotice({
  eligibility,
  hasDouble,
  rankingHref,
}: {
  eligibility: FinalEligibility
  hasDouble: boolean
  rankingHref: string | null
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
      <div className="space-y-0.5">
        <p className="font-semibold">Grande final do circuito</p>
        {publicFinalEligibilityLines(eligibility, hasDouble).map(line => (
          <p key={line}>{line}</p>
        ))}
        {rankingHref && (
          <Link href={rankingHref} className="inline-flex items-center gap-0.5 pt-1 font-semibold text-amber-800 underline-offset-2 hover:underline">
            Ver o ranking do circuito
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  )
}
