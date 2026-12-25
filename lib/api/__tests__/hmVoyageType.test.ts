import { describe, it, expect, vi, beforeEach } from 'vitest'
const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn() }))
vi.mock('@/lib/api/client', () => h)
import { updateQuotation } from '@/lib/api/quotations'
import { voyageTypePayload } from '@/components/hm/HmVoyageTypePanel'

describe('H&M voyage type (PATCH /quotations/:id — quotations.validation.ts voyageType nullable)', () => {
  beforeEach(() => vi.clearAllMocks())
  it('maps the select value to the payload; anything else clears it', () => {
    expect(voyageTypePayload('UNDER_VOYAGE')).toEqual({ voyageType: 'UNDER_VOYAGE' })
    expect(voyageTypePayload('SINGLE_VOYAGE')).toEqual({ voyageType: 'SINGLE_VOYAGE' })
    expect(voyageTypePayload('')).toEqual({ voyageType: null })
    expect(voyageTypePayload('TRANSIT')).toEqual({ voyageType: null })
  })
  it('sends only voyageType to the generic update route', async () => {
    h.patch.mockResolvedValueOnce({ success: true, data: { _id: 'q1', voyageType: 'SINGLE_VOYAGE' } })
    const q = await updateQuotation('q1', voyageTypePayload('SINGLE_VOYAGE'))
    expect(h.patch).toHaveBeenCalledWith('/quotations/q1', { voyageType: 'SINGLE_VOYAGE' })
    expect(q.voyageType).toBe('SINGLE_VOYAGE')
  })
})
