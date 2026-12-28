// Top progress bar: shows from the moment a link or clickable row is clicked, and while any request is running.

'use client'

import { useEffect, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { useIsFetching, useIsMutating } from '@tanstack/react-query'

/** True for a plain left click that will move to another page of this app. */
function startsNavigation(e: MouseEvent): boolean {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false
  const el = e.target as Element
  const link = el.closest('a[href]') as HTMLAnchorElement | null
  if (link) {
    if (link.target === '_blank' || link.hasAttribute('download')) return false
    const url = new URL(link.href, window.location.href)
    return url.origin === window.location.origin && url.pathname + url.search !== window.location.pathname + window.location.search
  }
  // Rows and buttons that call router.push
  if (el.closest('[data-nav]')) return true
  return !el.closest('button, input, select, label') && !!el.closest('tr[class*="cursor-pointer"]')
}

export function GlobalLoadingBar() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [navigating, setNavigating] = useState(false)
  const [progress, setProgress] = useState(0)
  const fetching = useIsFetching()
  const mutating = useIsMutating()
  const active = navigating || fetching + mutating > 0

  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (startsNavigation(e)) setNavigating(true) }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  useEffect(() => { setNavigating(false) }, [pathname, searchParams])

  // Safety net: a click that did not end in a route change must not leave the bar running.
  useEffect(() => {
    if (!navigating) return
    const t = setTimeout(() => setNavigating(false), 15000)
    return () => clearTimeout(t)
  }, [navigating])

  useEffect(() => {
    if (active) {
      setProgress((p) => (p === 0 || p === 100 ? 15 : p))
      const t = setInterval(() => setProgress((p) => p + (92 - p) * 0.12), 250)
      return () => clearInterval(t)
    }
    setProgress((p) => (p === 0 ? 0 : 100))
    const t = setTimeout(() => setProgress(0), 350)
    return () => clearTimeout(t)
  }, [active])

  if (progress === 0) return null

  return (
    <div
      className="fixed top-0 left-0 z-[9999] h-[3px] bg-[#1d74d0] transition-all duration-200 ease-out pointer-events-none print:hidden"
      style={{ width: `${progress}%`, opacity: progress === 100 ? 0 : 1, boxShadow: '0 0 8px #1d74d0' }}
      role="progressbar"
      aria-label="Loading"
    />
  )
}
