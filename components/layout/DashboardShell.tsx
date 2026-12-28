// FILE: components/layout/DashboardShell.tsx
// Client wrapper for the dashboard grid so the sidebar's collapsed state can
// drive the grid columns (data-sidebar attribute → globals.css). Navigation,
// role/permission filtering and the topbar are unchanged and still rendered
// by the same components.

'use client'

import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { GlobalLoadingBar } from '@/components/layout/GlobalLoadingBar'
import { useAuth } from '@/context/AuthContext'
import { useRouter } from 'next/navigation'

const STORAGE_KEY = 'ppmi.sidebar.collapsed'
const AUTO_COLLAPSE_BELOW = 1100 // px — only when the user has never chosen

export function DashboardShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const { isLoading, isLoggedIn } = useAuth()
  const router = useRouter()

  // No token, or a token the server rejected: go to login. The backend still authorizes every request.
  useEffect(() => {
    if (!isLoading && !isLoggedIn) router.replace('/auth/login')
  }, [isLoading, isLoggedIn, router])

  // Resolve after mount so server and first client render match.
  useEffect(() => {
    const hydrate = () => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY)
        setCollapsed(saved !== null ? saved === '1' : window.innerWidth < AUTO_COLLAPSE_BELOW)
      } catch { /* storage unavailable: stay expanded */ }
    }
    hydrate()
    window.addEventListener('resize', hydrate)
    return () => window.removeEventListener('resize', hydrate)
  }, [])

  const toggle = useCallback(() => {
    setCollapsed((c) => {
      const next = !c
      try { window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0') } catch { /* best effort */ }
      return next
    })
  }, [])

  // Render no dashboard content until the session is confirmed.
  if (isLoading || !isLoggedIn) {
    return <p role="status" className="p-6 text-sm text-[#7a8fa3]">Checking session…</p>
  }

  return (
    <div className="app-shell" data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
      {/* useSearchParams() inside needs a Suspense boundary or every dashboard page bails out of static prerender */}
      <Suspense fallback={null}>
        <GlobalLoadingBar />
      </Suspense>
      <Topbar />
      <Sidebar collapsed={collapsed} onToggle={toggle} />
      <main className="app-content">{children}</main>
    </div>
  )
}