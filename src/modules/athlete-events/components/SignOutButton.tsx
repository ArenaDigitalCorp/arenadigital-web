'use client'

import { useMemo, useState } from 'react'
import { LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { createSupabaseBrowserClient } from '@/lib/supabase/browser'
import { EVENTS_HOME } from '../paths'

export function SignOutButton() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [pending, setPending] = useState(false)

  async function signOut() {
    setPending(true)
    const { error } = await supabase.auth.signOut()
    if (error) {
      setPending(false)
      toast.error('Não foi possível sair. Tente novamente.')
      return
    }
    window.location.replace(EVENTS_HOME)
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-60"
    >
      <LogOut className="h-4 w-4" />
      Sair
    </button>
  )
}
