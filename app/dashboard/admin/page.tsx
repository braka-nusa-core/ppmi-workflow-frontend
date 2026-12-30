// FILE: app/dashboard/admin/page.tsx
import type { Metadata } from 'next'
import { RoleManagementClient } from '@/components/admin/RoleManagementClient'

export const metadata: Metadata = { title: 'Administration' }

export default function AdminPage() {
  // NEXT_PUBLIC_DEMO_MODE=true → strictly read-only demo overview (fictional users).
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DemoAdminPage } = require('@/components/demo/pages/DemoAdminPage') as typeof import('@/components/demo/pages/DemoAdminPage')
    return <DemoAdminPage />
  }

  return <RoleManagementClient />
}
