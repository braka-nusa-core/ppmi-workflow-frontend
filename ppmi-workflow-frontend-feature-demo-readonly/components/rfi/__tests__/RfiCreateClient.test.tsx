// FILE: components/rfi/__tests__/RfiCreateClient.test.tsx
// RFI Create component tests — server-side render, no DOM, mocked hooks
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const qPolicy = { data: undefined, isLoading: false, isError: false, error: null }
const qCreate = { mutate: vi.fn(), isPending: false, isError: false }
const toast = { success: vi.fn(), error: vi.fn() }
const router = { push: vi.fn() }

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn((..._args: unknown[]) => qPolicy),
  useMutation: vi.fn((..._args: unknown[]) => qCreate),
  useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
}))
vi.mock('react-hook-form', () => ({
  useForm: () => ({
    register: () => ({}),
    handleSubmit: (fn: (data: unknown) => void) => (e: React.FormEvent) => { e.preventDefault(); fn({ policyId: 'p-1' }) },
    formState: { errors: {} },
    setValue: vi.fn(),
  }),
}))
vi.mock('@hookform/resolvers/zod', () => ({ zodResolver: () => ({} as any) })) // eslint-disable-line @typescript-eslint/no-explicit-any
vi.mock('@/context/ToastContext', () => ({ useToast: () => toast }))
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => ({ get: () => 'p-1' }),
}))

import { RfiCreateClient } from '../RfiCreateClient'
const html = () => renderToStaticMarkup(<RfiCreateClient />)

beforeEach(() => {
  Object.assign(qPolicy, { data: undefined, isLoading: false, isError: false, error: null })
  Object.assign(qCreate, { isPending: false, isError: false })
  toast.success.mockClear()
  toast.error.mockClear()
  router.push.mockClear()
  qCreate.mutate.mockClear()
})

describe('RfiCreateClient', () => {
  it('renders create form header', () => {
    const h = html()
    expect(h).toContain('New Request For Invoice')
  })

  it('renders form with policyId prefilled from URL', () => {
    const h = html()
    expect(h).toContain('p-1') // policyId prefilled
  })

  it('renders Policy field label', () => {
    const h = html()
    expect(h).toContain('Policy')
  })

  it('renders Create RFI button', () => {
    const h = html()
    expect(h).toContain('Create RFI')
  })

  it('shows warning when policy is not placement completed', () => {
    Object.assign(qPolicy, { data: { id: 'p-1', status: 'POLICY_ISSUED', policyNumber: 'POL-001' } })
    const h = html()
    expect(h).toContain('Placement not yet completed')
  })

  it('shows placement info banner when policy is ready', () => {
    Object.assign(qPolicy, { data: { id: 'p-1', status: 'PLACEMENT_COMPLETED', policyNumber: 'POL-001' } })
    const h = html()
    expect(h).toContain('Linked to')
  })
})
