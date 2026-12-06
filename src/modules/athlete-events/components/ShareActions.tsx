'use client'

import { Copy, MessageCircle, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { secondaryButton } from './styles'

function pageUrl() {
  return window.location.href.split('#')[0]
}

export function ShareActions({ name }: { name: string }) {
  async function copyLink() {
    const url = pageUrl()
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copiado!', { description: url })
    } catch {
      toast.message('Copie o link:', { description: url })
    }
  }

  function shareOnWhatsApp() {
    const text = `${name} — confira: ${pageUrl()}`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  async function share() {
    if (typeof navigator.share !== 'function') {
      await copyLink()
      return
    }
    await navigator.share({ title: name, url: pageUrl() }).catch(() => undefined)
  }

  return (
    <div className="flex gap-2">
      <button type="button" onClick={copyLink} className={cn(secondaryButton, 'h-10 flex-1 px-3')}>
        <Copy className="h-4 w-4" />
        Copiar link
      </button>
      <button type="button" onClick={shareOnWhatsApp} className={cn(secondaryButton, 'h-10 flex-1 px-3')}>
        <MessageCircle className="h-4 w-4" />
        WhatsApp
      </button>
      <button type="button" onClick={share} aria-label="Compartilhar" className={cn(secondaryButton, 'h-10 w-10 shrink-0 px-0')}>
        <Share2 className="h-4 w-4" />
      </button>
    </div>
  )
}
