import { describe, expect, it } from 'vitest'
import { toMoneyString, moneyToNumber } from '@/lib/money'

describe('toMoneyString (AR/AP payloads: exact, max 2 decimals, never rounded)', () => {
  it('formats to 2 decimals', () => {
    expect(toMoneyString(1000)).toBe('1000.00')
    expect(toMoneyString('250.5')).toBe('250.50')
    expect(toMoneyString(0.1 + 0.2 - 0.2)).toBe('0.10') // float noise below 1e-9 is not a 3rd decimal
  })
  it('refuses more than 2 decimals instead of rounding', () => {
    expect(() => toMoneyString(10.005)).toThrow(/2 decimal/)
    expect(() => toMoneyString('1.234')).toThrow(/2 decimal/)
  })
  it('refuses zero, negative and non-numeric', () => {
    for (const v of [0, -1, 'abc', '', NaN]) expect(() => toMoneyString(v as never)).toThrow()
  })
})

describe('moneyToNumber', () => {
  it('parses Decimal strings; null/empty → 0', () => {
    expect(moneyToNumber('1234.50')).toBe(1234.5)
    expect(moneyToNumber(null)).toBe(0)
    expect(moneyToNumber('')).toBe(0)
  })
})
