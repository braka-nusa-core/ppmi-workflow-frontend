import { describe, expect, it } from 'vitest'
import { defaultInstallments, installmentLine, installmentsFromBackend, ordinal, parseInstallments, sameInstallments } from '../installments'
import { hmFixture } from './fixtures'

describe('installments', () => {
  it('default schedule is 4 × 25% at 30 / 60 / 90 / 120 days and prints the paper’s own sentences', () => {
    const rows = defaultInstallments()
    expect(rows.map((r) => [r.installmentNo, r.percentage, r.dueAfterDays])).toEqual([[1, '25', '30'], [2, '25', '60'], [3, '25', '90'], [4, '25', '120']])
    expect(rows.map(installmentLine)).toEqual([
      '1st Installment due date on 30th days from inception date (25%)', '2nd Installment due date on 60th days from inception date (25%)',
      '3rd Installment due date on 90th days from inception date (25%)', '4th Installment due date on 120th days from inception date (25%)',
    ])
  })
  it('ordinals', () => { expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 30, 101, 112, 120].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '30th', '101st', '112th', '120th']) })
  it('valid schedule → backend payload with numbers, no float drift (33.33+33.33+33.34)', () => {
    const ok = parseInstallments(defaultInstallments())
    expect(ok).toEqual({ ok: true, payload: [{ installmentNo: 1, percentage: 25, dueAfterDays: 30, sortOrder: 0 }, { installmentNo: 2, percentage: 25, dueAfterDays: 60, sortOrder: 1 }, { installmentNo: 3, percentage: 25, dueAfterDays: 90, sortOrder: 2 }, { installmentNo: 4, percentage: 25, dueAfterDays: 120, sortOrder: 3 }] })
    const thirds = [['33.33', '30'], ['33.33', '60'], ['33.34', '90'], ['0', '120']].map(([percentage, dueAfterDays], i) => ({ installmentNo: i + 1, percentage, dueAfterDays }))
    expect(parseInstallments(thirds).ok).toBe(true)
    const fine = [['10.10', '30'], ['20.20', '60'], ['30.30', '90'], ['39.40', '120']].map(([percentage, dueAfterDays], i) => ({ installmentNo: i + 1, percentage, dueAfterDays }))
    expect(parseInstallments(fine).ok).toBe(true)
  })
  it('rejects wrong totals, wrong counts, bad numbers', () => {
    const rows = defaultInstallments()
    const bad = (r: typeof rows) => { const p = parseInstallments(r); return p.ok ? [] : p.errors }
    expect(bad(rows.map((r, i) => (i === 3 ? { ...r, percentage: '20' } : r))).join(' ')).toMatch(/add up to 95%, not 100%/)
    expect(bad(rows.slice(0, 3)).join(' ')).toMatch(/exactly 4 installments/)
    expect(bad([...rows, { installmentNo: 5, percentage: '0', dueAfterDays: '150' }]).join(' ')).toMatch(/exactly 4 installments/)
    expect(bad(rows.map((r, i) => (i === 0 ? { ...r, percentage: '25.555' } : r))).join(' ')).toMatch(/Installment 1: percentage/)
    expect(bad(rows.map((r, i) => (i === 1 ? { ...r, percentage: '101' } : r))).join(' ')).toMatch(/Installment 2: percentage/)
    expect(bad(rows.map((r, i) => (i === 2 ? { ...r, percentage: '' } : r))).join(' ')).toMatch(/Installment 3/)
    expect(bad(rows.map((r, i) => (i === 3 ? { ...r, dueAfterDays: '12.5' } : r))).join(' ')).toMatch(/whole number/)
    expect(bad(rows.map((r, i) => (i === 0 ? { ...r, dueAfterDays: '-1' } : r))).join(' ')).toMatch(/whole number/)
  })
  it('backend rows → form rows (Decimal string "25.00" → "25"), soft-deleted rows ignored, order by installmentNo', () => {
    const rows = installmentsFromBackend(hmFixture().installments as never)
    expect(rows).toEqual(defaultInstallments())
    const mixed = installmentsFromBackend([{ ...(hmFixture().installments[1] as object), installmentNo: 2 }, { ...(hmFixture().installments[0] as object), installmentNo: 1, percentage: '12.50' }, { ...(hmFixture().installments[2] as object), deletedAt: '2026-01-01' }] as never)
    expect(mixed.map((r) => [r.installmentNo, r.percentage])).toEqual([[1, '12.5'], [2, '25']])
  })
  it('sameInstallments compares values, not text, so an unchanged schedule is never re-sent', () => {
    expect(sameInstallments(defaultInstallments(), installmentsFromBackend(hmFixture().installments as never))).toBe(true)
    expect(sameInstallments(defaultInstallments().map((r) => ({ ...r, percentage: '25.00' })), defaultInstallments())).toBe(true)
    expect(sameInstallments(defaultInstallments(), defaultInstallments().map((r, i) => (i === 0 ? { ...r, dueAfterDays: '31' } : r)))).toBe(false)
  })
})
