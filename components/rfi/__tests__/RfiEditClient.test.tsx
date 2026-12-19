// FILE: components/rfi/__tests__/RfiEditClient.test.tsx
// RFI Edit component tests — server-side render, no DOM, mocked hooks
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const qDetail = { data: undefined, isLoading: false, isError: false, error: null }
const qEdit = { mutate: vi.fn(), isPending: false, isError: false }
const toast = { success: vi.fn(), error: vi.fn() }
const router = { push: vi.fn() }

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn((..._args: unknown[]) => qDetail),
  useMutation: vi.fn((..._args: unknown[]) => qEdit),
  useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
}))
vi.mock('react-hook-form', () => ({
  useForm: () => ({
    register: () => ({}),
    handleSubmit: (fn: (data: unknown) => void) => (e: React.FormEvent) => { e.preventDefault(); fn({ notes: '' }) },
    reset: vi.fn(),
    formState: { errors: {} },
  }),
}))
vi.mock('@hookform/resolvers/zod', () => ({ zodResolver: () => ({} as any) })) // eslint-disable-line @typescript-eslint/no-explicit-any
vi.mock('@/context/ToastContext', () => ({ useToast: () => toast }))
vi.mock('next/navigation', () => ({
  useRouter: () => router,
}))

import { RfiEditClient } from '../RfiEditClient'
const html = () => renderToStaticMarkup(<RfiEditClient id="rfi-1" />)

const mockRfiDetail = {
  id: 'rfi-1',
  requestNumber: 'RFI-20261206-001',
  policyId: 'p-1',
  status: 'DRAFT',
  notes: null,
  documents: [],
  reviews: [],
  checklist: [],
}

beforeEach(() => {
  Object.assign(qDetail, { data: undefined, isLoading: false, isError: false, error: null })
  Object.assign(qEdit, { isPending: false, isError: false })
  toast.success.mockClear()
  toast.error.mockClear()
  router.push.mockClear()
  qEdit.mutate.mockClear()
})

describe('RfiEditClient', () => {
  it('renders edit form header with RFI request number', () => {
    Object.assign(qDetail, { data: mockRfiDetail })
    const h = html()
    expect(h).toContain('Edit RFI RFI-20261206-001')
  })

  it('renders form fields', () => {
    Object.assign(qDetail, { data: mockRfiDetail })
    const h = html()
    expect(h).toContain('Policy')
    expect(h).toContain('Status')
    expect(h).toContain('Notes')
  })

  it('renders Save Changes button', () => {
    Object.assign(qDetail, { data: mockRfiDetail })
    const h = html()
    expect(h).toContain('Save Changes')
  })

  it('shows error state when fetch fails', () => {
    Object.assign(qDetail, { isError: true, error: { status: 500 } })
    const h = html()
    expect(h).toContain('Failed to load')
  })
})
