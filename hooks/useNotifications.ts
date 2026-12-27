import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import {
  fetchNotifications, fetchUnreadCount, markAllNotificationsRead, markNotificationRead,
} from '@/lib/api/notifications'

export function useNotifications({ open, unread, limit }: { open: boolean; unread: boolean; limit: number }) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  // Keyed by account so one user never sees another's cached notifications
  const key = ['notifications', user?.email] as const
  const invalidate = () => queryClient.invalidateQueries({ queryKey: key })

  // The backend has no push channel, so the badge is polled (paused while the tab is hidden)
  const count = useQuery({
    queryKey: [...key, 'count'], queryFn: fetchUnreadCount,
    enabled: !!user, refetchInterval: 60_000, refetchOnWindowFocus: true,
  })
  const list = useQuery({
    queryKey: [...key, 'list', unread, limit], queryFn: () => fetchNotifications({ unread, limit }),
    enabled: !!user && open, staleTime: 0, refetchInterval: 60_000,
    placeholderData: (previous) => previous,
  })

  const markRead = useMutation({ mutationFn: markNotificationRead, onSettled: invalidate })
  const markAll = useMutation({ mutationFn: markAllNotificationsRead, onSettled: invalidate })

  return { count, list, markRead, markAll }
}
