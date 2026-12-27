// Notifications API — notifications.controller.ts. Every user only sees their own.
import { get, patch, post } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import type { NotificationList } from '@/types/notification'

export async function fetchNotifications(params: { unread: boolean; limit: number }): Promise<NotificationList> {
  return unwrap<NotificationList>(await get<WireEnvelope<NotificationList>>('/notifications', {
    params: { page: 1, limit: params.limit, ...(params.unread && { unread: 'true' }) },
  }))
}

export async function fetchUnreadCount(): Promise<number> {
  return unwrap<{ count: number }>(await get<WireEnvelope<{ count: number }>>('/notifications/unread-count')).count
}

export async function markNotificationRead(id: string): Promise<void> {
  await patch(`/notifications/${encodeURIComponent(id)}/read`)
}

export async function markAllNotificationsRead(): Promise<void> {
  await post('/notifications/read-all')
}
