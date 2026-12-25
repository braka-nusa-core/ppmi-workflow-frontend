import { describe, expect, it } from 'vitest'
import { buildExistingClientHref, getExistingClientRouteOptions } from '../existingClientRoutes'

const href = (dept: 'P&I' | 'H&M' | 'Cargo' | null, admin = false, id = 'c 1') => {
  const o = getExistingClientRouteOptions(dept, admin)
  return o.map((x) => buildExistingClientHref(x.base, id))
}

describe('Clients → Use Existing Client routing', () => {
  it('H&M user goes to the H&M create route with clientId (not generic/cargo)', () => {
    expect(href('H&M')).toEqual(['/dashboard/quotations/hm/new?clientId=c%201'])
  })
  it('P&I user keeps the P&I template-prototype route with clientId', () => {
    expect(href('P&I')).toEqual(['/dashboard/quotations/pni/template-prototype?clientId=c%201'])
  })
  it('Cargo user goes straight to the Cargo create route (the generic form forwards to cargo/new and drops ?clientId)', () => {
    expect(href('Cargo')).toEqual(['/dashboard/quotations/cargo/new?clientId=c%201'])
  })
  it('superadmin still chooses between generic and P&I', () => {
    expect(href(null, true)).toEqual([
      '/dashboard/quotations/new?clientId=c%201',
      '/dashboard/quotations/pni/template-prototype?clientId=c%201',
    ])
  })
})
