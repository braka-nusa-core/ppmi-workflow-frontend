// Renders the page states server-side (no DOM needed) with the auth + data hooks mocked.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = { can: vi.fn(), isLoading: false }
const q: { data?: unknown; isLoading: boolean; isError: boolean; error: unknown; refetch: () => void } = { isLoading: false, isError: false, error: null, refetch: () => {} }
const useVessels = vi.fn((..._a: unknown[]) => q)

vi.mock('@/context/AuthContext', () => ({ useAuth: () => auth }))
// VesselListClient also mounts VesselFormModal (create/edit), which uses the two mutation hooks.
vi.mock('@/hooks/useVessels', () => {
  const mutation = () => ({ mutate: () => {}, mutateAsync: async () => ({}), isPending: false, error: null })
  return { useVessels: (...a: unknown[]) => useVessels(...a), useCreateVessel: mutation, useUpdateVessel: mutation }
})
vi.mock('next/link', () => ({ default: ({ children }: { children: unknown }) => children }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push() {} }), usePathname: () => '/dashboard/vessels' }))

import { VesselListClient } from './VesselListClient'
import { ToastProvider } from '@/context/ToastContext'
// The app always renders pages inside ToastProvider (app/dashboard layout); the component tree uses useToast.
const html = () => renderToStaticMarkup(<ToastProvider><VesselListClient /></ToastProvider>)

beforeEach(() => {
  auth.can.mockReset().mockReturnValue(true); auth.isLoading = false
  Object.assign(q, { data: undefined, isLoading: false, isError: false, error: null })
  useVessels.mockClear()
})

describe('VesselListClient', () => {
  it('shows access denied and does not fetch without vessel:read', () => {
    auth.can.mockReturnValue(false)
    expect(html()).toContain('Access denied')
    expect(auth.can).toHaveBeenCalledWith('vessel', 'read')
    expect(useVessels.mock.calls[0][1]).toBe(false)
  })
  it('shows access denied when the API itself answers 403', () => {
    Object.assign(q, { isError: true, error: { status: 403 } })
    expect(html()).toContain('Access denied')
  })
  it('shows the error state with retry on other failures', () => {
    Object.assign(q, { isError: true, error: { status: 500 } })
    const h = html(); expect(h).toContain('Failed to load vessels'); expect(h).toContain('Try again')
  })
  it('shows the empty state', () => {
    q.data = { items: [], total: 0, page: 1, limit: 25 }
    expect(html()).toContain('No vessels found')
  })
  it('renders rows with the five columns; missing values as an em dash', () => {
    q.data = { items: [{ id: 'v1', name: 'MV BIMA', vesselType: 'TUG BOAT', builtYear: 2012, grossTonnage: 299.5, vesselClass: 'BKI' }, { id: 'v2', name: 'MV X', vesselType: null, builtYear: null, grossTonnage: null, vesselClass: null }], total: 2, page: 1, limit: 25 }
    const h = html()
    for (const t of ['Vessel Name', 'Vessel Type', 'Built Year', 'GT/GRT', 'Class', 'MV BIMA', 'TUG BOAT', '2012', '299,50', 'BKI', 'MV X', '—']) expect(h).toContain(t)
    expect(h).not.toMatch(/IMO|Flag|Trading Area/)
  })
  it('requests the first page of 25 with no search', () => {
    q.data = { items: [], total: 0, page: 1, limit: 25 }; html()
    expect(useVessels.mock.calls[0][0]).toEqual({ q: undefined, page: 1, limit: 25 })
  })
})
