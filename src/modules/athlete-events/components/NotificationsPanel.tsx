'use client'

import { useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatChampionshipDateTime } from '@/modules/championships/datetime'
import { markNotificationsReadAction } from '../actions'
import { notificationPath } from '../paths'
import type { ChampionshipNotification, ChampionshipNotificationList } from '../types'

const CONNECTION_ERROR = 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'

function NotificationItem({ notification }: { notification: ChampionshipNotification }) {
  const href = notificationPath(notification)
  const content = (
    <>
      <p className="font-semibold text-arena-navy-800">{notification.title}</p>
      {notification.body && <p className="text-xs text-arena-navy-800/60">{notification.body}</p>}
      <p className="mt-0.5 text-[10px] text-arena-navy-800/40">{formatChampionshipDateTime(notification.created_at)}</p>
    </>
  )
  return (
    <li
      className={cn(
        'rounded-lg px-3 py-2 text-sm',
        notification.read_at ? 'bg-slate-50' : 'bg-arena-button/5 ring-1 ring-arena-button/20',
      )}
    >
      {href ? (
        <Link href={href} className="block hover:opacity-80">
          {content}
        </Link>
      ) : (
        content
      )}
    </li>
  )
}

export function NotificationsPanel({ notifications, error }: { notifications: ChampionshipNotificationList | null; error: string | null }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const unread = notifications?.unread ?? 0
  const items = notifications?.items ?? []

  function markAllRead() {
    startTransition(async () => {
      const result = await markNotificationsReadAction(null).catch(() => null)
      if (!result) {
        toast.error(CONNECTION_ERROR)
        return
      }
      if (!result.success) {
        toast.error(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="font-heading font-bold text-arena-navy-800">
          Notificações
          {unread > 0 && (
            <span className="ml-1 inline-flex w-fit items-center rounded-full bg-arena-button px-2.5 py-0.5 text-xs font-semibold text-white">
              {unread}
            </span>
          )}
        </p>
        {unread > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            disabled={pending}
            className="inline-flex items-center gap-1 text-xs font-semibold text-arena-button hover:underline disabled:opacity-60"
          >
            {pending && <Loader2 className="h-3 w-3 animate-spin" />}
            Marcar como lidas
          </button>
        )}
      </div>
      {error ? (
        <p className="text-sm text-arena-navy-800/45">{error}</p>
      ) : (
        <ul className="space-y-3">
          {items.map(notification => (
            <NotificationItem key={notification.id} notification={notification} />
          ))}
          {items.length === 0 && <li className="text-sm text-arena-navy-800/45">Sem notificações.</li>}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-arena-navy-800/40">Avisos de confirmação, chaves, estornos e cancelamentos.</p>
    </div>
  )
}
