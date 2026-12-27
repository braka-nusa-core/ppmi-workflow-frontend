'use client'

import { PageHeader } from '@/components/layout/PageHeader'
import { InvoiceNumberingCard } from '@/components/settings/InvoiceNumberingCard'
import { useAuth } from '@/context/AuthContext'

export function SettingsClient() {
  const { user, can } = useAuth()

  const profile = [
    ['Full name', user?.name],
    ['Email', user?.email],
    ['Phone', user?.phone],
    ['Role', user?.isSuperAdmin ? 'Super admin' : 'User'],
    ['Organization unit', user?.organizationUnit?.name],
  ]

  return (
    <div className="page-container">
      <PageHeader title="Settings" description="Your account and application preferences" breadcrumbs={[{ label: 'Settings' }]} />

      <div className="flex flex-col gap-5 max-w-[720px]">
        <section className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h2 className="text-[14px] font-semibold text-[#18273a]">Profile</h2>
              <p className="text-[12px] text-[#7a8fa3]">To change these details or your password, contact your administrator.</p>
            </div>
          </div>
          <dl className="divide-y divide-[#f0f4f7]">
            {profile.map(([label, value]) => (
              <div key={label} className="grid sm:grid-cols-[180px_minmax(0,1fr)] gap-1 px-5 py-3 text-[13px]">
                <dt className="text-[#7a8fa3]">{label}</dt>
                <dd className="text-[#18273a] break-words">{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </section>

        {can('invoice', 'read') && <InvoiceNumberingCard canEdit={can('invoice', 'update')} />}
      </div>
    </div>
  )
}
