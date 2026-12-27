'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatRelativeTime } from '@/lib/format'
import { notificationHref } from '@/lib/notifications'
import { useNotifications } from '@/hooks/useNotifications'
import type { AppNotification } from '@/types/notification'

const PAGE = 20
const MAX = 100 // backend limit per request
const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1e5f9e]'

export function NotificationBell() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const trigger = useRef<HTMLButtonElement>(null)
  const { count, list, markRead, markAll } = useNotifications({ open, unread, limit })
  const unreadCount = count.data ?? 0
  const items = list.data?.items ?? []

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  function select(n: AppNotification) {
    if (!n.isRead) markRead.mutate(n.id)
    const href = notificationHref(n)
    if (!href) return
    setOpen(false)
    router.push(href)
  }

  return (
    <div className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        title="Notifications"
        onClick={() => setOpen((v) => !v)}
        className={cn('relative flex items-center justify-center w-8 h-8 rounded text-[#4d5966] hover:bg-[#f1f3f5] hover:text-[#232b34]', focus)}
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#9b2020] text-white text-[10px] font-semibold leading-4 text-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[99]" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label="Notifications"
            className="fixed top-[56px] left-3 right-3 sm:absolute sm:top-full sm:left-auto sm:right-0 sm:mt-1 sm:w-[380px] z-[100] bg-white border border-[#d5e3ef] rounded-lg shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 pt-3">
              <h2 className="text-[14px] font-semibold text-[#18273a]">Notifications</h2>
              <button
                type="button"
                disabled={unreadCount === 0 || markAll.isPending}
                onClick={() => markAll.mutate()}
                className={cn('text-[12px] font-medium text-[#123d6b] hover:underline disabled:opacity-40 disabled:no-underline', focus)}
              >
                Mark all as read
              </button>
            </div>

            <div className="flex gap-4 px-4 mt-2 border-b border-[#d5e3ef]">
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={unread === value}
                  onClick={() => { setUnread(value); setLimit(PAGE) }}
                  className={cn('pb-2 -mb-px border-b-2 text-[12px] font-medium', focus,
                    unread === value ? 'border-[#123d6b] text-[#18273a]' : 'border-transparent text-[#7a8fa3]')}
                >
                  {value ? `Unread (${unreadCount})` : 'All'}
                </button>
              ))}
            </div>

            {(markRead.isError || markAll.isError) && (
              <p role="alert" className="px-4 py-2 text-[12px] bg-[#fdecea] text-[#8c1f1f]">Could not update. Please try again.</p>
            )}

            <div className="max-h-[min(420px,65vh)] overflow-y-auto divide-y divide-[#f0f4f7]">
              {list.isLoading && <p role="status" className="px-4 py-6 text-[13px] text-[#7a8fa3]">Loading…</p>}
              {list.isError && (
                <div role="alert" className="px-4 py-4 text-[13px] text-[#8c1f1f]">
                  Could not load notifications.{' '}
                  <button type="button" className="underline" onClick={() => { void list.refetch() }}>Try again</button>
                </div>
              )}
              {list.isSuccess && items.length === 0 && (
                <p className="px-4 py-8 text-center text-[13px] text-[#7a8fa3]">
                  {unread ? 'No unread notifications.' : 'No notifications yet.'}
                </p>
              )}
              {items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => select(n)}
                  className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-[#f7f9fb]', !n.isRead && 'bg-[#f3f8fc]', focus)}
                >
                  <span className={cn('w-2 h-2 mt-1.5 rounded-full flex-shrink-0', n.isRead ? 'bg-transparent' : 'bg-[#1e5f9e]')} />
                  <span className="min-w-0">
                    <span className={cn('block text-[13px] text-[#18273a] leading-snug', !n.isRead && 'font-semibold')}>
                      {n.title ?? 'Notification'}
                      {!n.isRead && <span className="sr-only"> (unread)</span>}
                    </span>
                    {n.message && <span className="block mt-0.5 text-[12px] text-[#3a5068] leading-snug break-words">{n.message}</span>}
                    <span className="block mt-1 text-[11px] text-[#7a8fa3]">{formatRelativeTime(n.createdAt)}</span>
                  </span>
                </button>
              ))}
              {list.data && items.length < list.data.total && limit < MAX && (
                <button
                  type="button"
                  disabled={list.isFetching}
                  onClick={() => setLimit((v) => Math.min(MAX, v + PAGE))}
                  className={cn('w-full py-2.5 text-[12px] font-medium text-[#123d6b] hover:bg-[#f7f9fb]', focus)}
                >
                  {list.isFetching ? 'Loading…' : 'Load more'}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
