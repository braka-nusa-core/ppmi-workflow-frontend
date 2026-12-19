// FILE: lib/validations/__tests__/rfi.test.ts
import { describe, expect, it } from 'vitest'
import {
  createRfiSchema,
  updateRfiSchema,
  approveRfiSchema,
  returnRfiSchema,
} from '../rfi'

describe('createRfiSchema', () => {
  it('accepts notes (optional string)', () => {
    const valid = createRfiSchema.safeParse({ notes: 'Initial notes' })
    expect(valid.success).toBe(true)
  })

  it('accepts empty notes (optional)', () => {
    const valid = createRfiSchema.safeParse({})
    expect(valid.success).toBe(true)
  })

  it('accepts whitespace-only notes (trim.min(1) requires content)', () => {
    const valid = createRfiSchema.safeParse({ notes: '   ' })
    expect(valid.success).toBe(false)
  })

  it('rejects non-string notes', () => {
    const valid = createRfiSchema.safeParse({ notes: 123 as any })
    expect(valid.success).toBe(false)
  })
})

describe('updateRfiSchema', () => {
  it('accepts notes (optional)', () => {
    const valid = updateRfiSchema.safeParse({ notes: 'Updated notes' })
    expect(valid.success).toBe(true)
  })

  it('accepts null notes (backend nullable)', () => {
    const valid = updateRfiSchema.safeParse({ notes: null })
    expect(valid.success).toBe(true)
  })

  it('accepts missing notes', () => {
    const valid = updateRfiSchema.safeParse({})
    expect(valid.success).toBe(true)
  })

  it('rejects empty string notes when present', () => {
    const valid = updateRfiSchema.safeParse({ notes: '' })
    expect(valid.success).toBe(false)
  })

  it('rejects non-string notes', () => {
    const valid = updateRfiSchema.safeParse({ notes: 123 as any })
    expect(valid.success).toBe(false)
  })
})

describe('approveRfiSchema', () => {
  it('accepts notes (optional)', () => {
    const valid = approveRfiSchema.safeParse({ notes: 'Approved' })
    expect(valid.success).toBe(true)
  })

  it('accepts empty notes', () => {
    const valid = approveRfiSchema.safeParse({})
    expect(valid.success).toBe(true)
  })

  it('rejects non-string notes', () => {
    const valid = approveRfiSchema.safeParse({ notes: 123 as any })
    expect(valid.success).toBe(false)
  })
})

describe('returnRfiSchema', () => {
  it('requires notes (non-empty string)', () => {
    const valid = returnRfiSchema.safeParse({ notes: 'Missing docs' })
    expect(valid.success).toBe(true)
  })

  it('rejects empty notes', () => {
    const valid = returnRfiSchema.safeParse({ notes: '' })
    expect(valid.success).toBe(false)
  })

  it('rejects missing notes', () => {
    const valid = returnRfiSchema.safeParse({})
    expect(valid.success).toBe(false)
  })

  it('rejects non-string notes', () => {
    const valid = returnRfiSchema.safeParse({ notes: 123 as any })
    expect(valid.success).toBe(false)
  })
})

describe('type inference', () => {
  it('CreateRfiFormData matches schema', () => {
    type FormData = typeof createRfiSchema._type
    const data1: FormData = { notes: 'test' }
    const data2: FormData = {}
    expect(data1.notes).toBe('test')
    expect(data2).toEqual({})
  })

  it('UpdateRfiFormData matches schema', () => {
    type FormData = typeof updateRfiSchema._type
    const data1: FormData = { notes: 'test' }
    const data2: FormData = { notes: null }
    const data3: FormData = {}
    expect(data1.notes).toBe('test')
    expect(data2.notes).toBe(null)
    expect(data3).toEqual({})
  })

  it('ApproveRfiFormData matches schema', () => {
    type FormData = typeof approveRfiSchema._type
    const data: FormData = { notes: 'approved' }
    expect(data.notes).toBe('approved')
  })

  it('ReturnRfiFormData matches schema', () => {
    type FormData = typeof returnRfiSchema._type
    const data: FormData = { notes: 'returned' }
    expect(data.notes).toBe('returned')
  })
})
