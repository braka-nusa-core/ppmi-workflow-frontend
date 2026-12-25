import { describe, it, expect } from 'vitest'
import { unwrap } from '@/lib/api/envelope'

describe('unwrap', () => {
  it('opens { success, data } and maps _id to id recursively', () => {
    const out = unwrap<{ id: string; items: { id: string }[] }>({
      success: true,
      data: { _id: 'a', items: [{ _id: 'b' }] },
    })
    expect(out).toEqual({ id: 'a', items: [{ id: 'b' }] })
  })

  it('returns undefined when the backend omitted data', () => {
    expect(unwrap({ success: true })).toBeUndefined()
    expect(unwrap(undefined)).toBeUndefined()
  })

  it('keeps arrays and scalars intact', () => {
    expect(unwrap<number[]>({ success: true, data: [1, 2] })).toEqual([1, 2])
  })
})
