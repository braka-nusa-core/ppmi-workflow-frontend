export interface AppNotification {
  id:            string
  title:         string | null
  message:       string | null
  isRead:        boolean
  type:          string | null
  referenceType: string | null
  referenceId:   string | null
  dueDate:       string | null
  createdAt:     string
}

export interface NotificationList {
  items: AppNotification[]
  total: number
  page:  number
  limit: number
}
