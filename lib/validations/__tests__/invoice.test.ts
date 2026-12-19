// Invoice validation tests
import { describe, it, expect } from 'vitest'
import { createInvoiceSchema } from '@/lib/validations/invoice'

describe('Invoice Validation', () => {
  describe('createInvoiceSchema', () => {
    it('validates minimal valid payload', () => {
      const payload = {
        issueDate: new Date('2026-12-06'),
        currency: 'IDR' as const,
        billToName: 'Test Client',
        items: [{ description: 'Premium' }],
      }
      const result = createInvoiceSchema.safeParse(payload)
      expect(result.success).toBe(true)
    })

    it('rejects empty items array', () => {
      const payload = {
        issueDate: new Date('2026-12-06'),
        currency: 'IDR' as const,
        billToName: 'Test Client',
        items: [],
      }
      const result = createInvoiceSchema.safeParse(payload)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('items')
      }
    })

    it('rejects missing billToName', () => {
      const payload = {
        issueDate: new Date('2026-12-06'),
        currency: 'IDR' as const,
        items: [{ description: 'Premium' }],
      }
      const result = createInvoiceSchema.safeParse(payload)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some(i => i.path.includes('billToName'))).toBe(true)
      }
    })

    it('accepts optional fields', () => {
      const payload = {
        issueDate: new Date('2026-12-06'),
        currency: 'USD' as const,
        billToName: 'Test Client',
        items: [{ description: 'Premium', policyNumber: 'POL-001' }],
        discount: '100000',
        bankId: 'bank-1',
        notes: 'Test notes',
      }
      const result = createInvoiceSchema.safeParse(payload)
      expect(result.success).toBe(true)
    })

    it('rejects invalid currency', () => {
      const payload = {
        issueDate: new Date('2026-12-06'),
        currency: 'EUR',
        billToName: 'Test Client',
        items: [{ description: 'Premium' }],
      }
      const result = createInvoiceSchema.safeParse(payload)
      expect(result.success).toBe(false)
    })
  })
})
