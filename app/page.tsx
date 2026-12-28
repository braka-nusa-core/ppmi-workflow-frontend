import { redirect } from 'next/navigation'
import { ROUTES } from '@/config/routes'

// "/" has no page of its own. The dashboard guard (DashboardShell) sends visitors without a session to the login page.
export default function HomePage() {
  redirect(ROUTES.overview)
}
