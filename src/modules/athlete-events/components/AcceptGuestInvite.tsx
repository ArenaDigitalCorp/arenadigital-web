'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { acceptGuestInviteAction } from '../actions'
import { EVENTS_MY_REGISTRATIONS } from '../paths'
import { errorBox, primaryButton } from './styles'

export function AcceptGuestInvite({ token }: { token: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function accept() {
    setError(null)
    setPending(true)
    const result = await acceptGuestInviteAction(token).catch(() => null)
    setPending(false)
    if (!result) {
      setError('Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.')
      return
    }
    if (!result.success) {
      setError(result.error)
      return
    }
    toast.success('Pronto! A inscrição agora está na sua conta.')
    router.push(EVENTS_MY_REGISTRATIONS)
  }

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <button type="button" onClick={accept} className={cn(primaryButton, 'w-full')} disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Sou eu, vincular à minha conta
      </button>
    </div>
  )
}
