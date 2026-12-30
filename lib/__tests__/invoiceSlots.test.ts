import { describe, expect, it } from 'vitest'
import { isFullyInvoiced, isSlotTakenError } from '@/lib/invoiceSlots'

const v = (invoiceId: string | null) => ({ vesselId: 'a', name: 'A', invoiceId, invoiceNumber: invoiceId })

describe('invoice slots', () => {
  it('is done only when every vessel has an invoice', () => {
    expect(isFullyInvoiced({ vessels: [v('1')] })).toBe(true)
    expect(isFullyInvoiced({ vessels: [v('1'), v(null)] })).toBe(false)
    expect(isFullyInvoiced({ vessels: [] })).toBe(false)
  })
  it('recognises the backend refusal', () => {
    expect(isSlotTakenError(new Error('An invoice without a vessel already exists for this request for invoice (X)'))).toBe(true)
    expect(isSlotTakenError(new Error('Network error'))).toBe(false)
  })
})
