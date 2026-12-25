'use client'

// Landing page after login while the Overview dashboard is deferred: the backend has no /overview/* routes, so nothing is fetched and
// no figure is shown. It lists only the modules the signed-in user may open (same visibility rules as the sidebar).
import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'
import { useRole } from '@/hooks/useRole'
import { getNavForRole } from '@/config/navigation'
import { ROUTES } from '@/config/routes'
import { PageHeader } from '@/components/layout/PageHeader'

export function OverviewLanding() {
  const { user, can } = useAuth()
  const { role } = useRole()
  const groups = (role ? getNavForRole(role) : [])
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => i.href !== ROUTES.overview && (!i.requiredPermission || can(...(i.requiredPermission.split(':') as [string, string])))),
    }))
    .filter((g) => g.items.length > 0)

  return (
    <div className="page-container">
      <PageHeader title={user?.name ? `Welcome, ${user.name}` : 'Welcome'} description="PPMI Flow" breadcrumbs={[{ label: 'Overview' }]} />
      <p role="note" className="text-[12px] text-[#6b5413] rounded border border-[#e6d3a3] bg-[#fdf8e8] px-3 py-2 mb-5 max-w-2xl">
        The Overview dashboard is not available yet. Use the menu or the shortcuts below.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {groups.map((g) => (
          <section key={g.label || 'main'} className="card">
            <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">{g.label || 'Workspace'}</h3></div>
            <ul className="card-body space-y-1.5 text-[13px]">
              {g.items.map((i) => <li key={i.href}><Link href={i.href} className="text-[#123d6b] hover:underline">{i.label}</Link></li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
