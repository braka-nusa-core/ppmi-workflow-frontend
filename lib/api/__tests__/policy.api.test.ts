// FILE: lib/api/__tests__/policy.api.test.ts
// Policy & Placement API functions against an in-memory FAKE backend that applies the documented rules
// (docs/module-policies.md, policies.validation.ts). The HTTP client is mocked, so this checks the frontend's
// requests and mapping — it is NOT verification against the real backend.
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Loose = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any -- fake-server rows
const db = vi.hoisted(() => ({
  quotations: new Map<string, { id: string; quotationNumber: string; status: string }>(),
  policies: new Map<string, Record<string, any>>(), // eslint-disable-line @typescript-eslint/no-explicit-any
  placement: new Map<string, Record<string, any>[]>(), // eslint-disable-line @typescript-eslint/no-explicit-any
  histories: new Map<string, Record<string, any>[]>(), // eslint-disable-line @typescript-eslint/no-explicit-any
  companies: [] as { _id: string; code: string; name: string }[],
  calls: [] as { method: string; url: string; data?: unknown; config?: unknown }[],
  seq: 0,
}))

const fail = (message: string, status = 400) => Promise.reject({ status, message })
const ok = (data: unknown) => Promise.resolve({ success: true, data: structuredClone(data) })
const hundredths = (n: number) => Math.round(n * 100)

function summarize(quotationId: string) {
  const rows = (db.placement.get(quotationId) ?? []).slice().sort((a, b) => Number(b.role === 'LEADER') - Number(a.role === 'LEADER') || a.orderNo - b.orderNo)
  const total = rows.reduce((s, r) => s + hundredths(Number(r.share)), 0)
  return { participants: rows, totalShare: total / 100, isComplete: rows.filter((r) => r.role === 'LEADER').length === 1 && total === 10_000 }
}
const quotationSummary = (q: { id: string; quotationNumber: string; status: string }) => ({ id: q.id, quotationNumber: q.quotationNumber, status: q.status, technicalUnitId: null, client: { id: 'c1', name: 'PT Client' }, insuranceType: { id: 'it', name: 'P&I' } })
const policyOut = (p: Record<string, any>) => ({ ...p, quotation: quotationSummary(db.quotations.get(p.quotationId)!) }) // eslint-disable-line @typescript-eslint/no-explicit-any

function handle(method: string, url: string, data: any, config: any): Promise<unknown> { // eslint-disable-line @typescript-eslint/no-explicit-any
  db.calls.push({ method, url, data, config })
  let m: RegExpMatchArray | null

  if (method === 'POST' && (m = url.match(/^\/quotations\/([^/]+)\/issue-policy$/))) {
    const q = db.quotations.get(m[1]); if (!q) return fail('Quotation not found', 404)
    if (q.status !== 'INSURANCE_APPROVED') return fail('Only an INSURANCE_APPROVED quotation can be issued')
    if ([...db.policies.values()].some((p) => p.quotationId === q.id)) return fail('This quotation already has a policy')
    const f = data as FormData; const number = (f.get('policyNumber') as string | null)?.trim()
    if (!number) return fail('policyNumber is required')
    const start = f.get('periodStart') as string | null, end = f.get('periodEnd') as string | null
    if (start && end && start > end) return fail('periodEnd must not be earlier than periodStart')
    const id = `pol-${++db.seq}`
    const file = f.get('file') as File | null
    db.policies.set(id, { _id: id, quotationId: q.id, policyNumber: number, policyDate: f.get('policyDate') ? `${f.get('policyDate')}T00:00:00.000Z` : null, periodStart: start ? `${start}T00:00:00.000Z` : null, periodEnd: end ? `${end}T00:00:00.000Z` : null, insuranceTypeId: 'it', policyDocumentUrl: file ? `https://s3/${file.name}` : null, policyDocumentName: file ? file.name : null, issuedById: 'u1', placementCompletedAt: null, status: 'POLICY_ISSUED', createdAt: '2026-11-18T00:00:00.000Z', updatedAt: '2026-11-18T00:00:00.000Z' })
    q.status = 'POLICY_ISSUED'
    db.histories.set(id, [{ _id: `h-${id}-1`, policyId: id, fromStatus: null, toStatus: 'POLICY_ISSUED', action: 'ISSUE', actorId: 'u1', note: null, createdAt: '2026-11-18T00:00:00.000Z' }])
    return ok(db.policies.get(id))
  }
  if ((m = url.match(/^\/quotations\/([^/]+)\/placement$/))) {
    const q = db.quotations.get(m[1]); if (!q) return fail('Quotation not found', 404)
    if (method === 'GET') return ok(summarize(q.id))
    if (method === 'PUT') {
      const policy = [...db.policies.values()].find((p) => p.quotationId === q.id)
      if (!['INSURANCE_APPROVED', 'POLICY_ISSUED'].includes(q.status) || policy?.status === 'PLACEMENT_COMPLETED') return fail('Placement can no longer be changed')
      const ps = (data as { participants: Loose[] }).participants
      if (!ps?.length) return fail('participants must not be empty')
      if (ps.filter((p) => p.role === 'LEADER').length !== 1) return fail('Placement must have exactly one LEADER')
      if (new Set(ps.map((p) => p.insuranceCompanyId)).size !== ps.length) return fail('An insurance company can only appear once')
      if (ps.some((p) => !(p.share > 0 && p.share <= 100) || Math.abs(p.share * 100 - hundredths(p.share)) > 1e-6)) return fail('share must be greater than 0, at most 100, 2 decimals')
      if (ps.reduce((s, p) => s + hundredths(p.share), 0) !== 10_000) return fail('Total share must be exactly 100.00')
      db.placement.set(q.id, ps.map((p, i) => ({ _id: `pp-${++db.seq}`, quotationId: q.id, policyId: policy?._id ?? null, role: p.role, share: String(p.share), orderNo: p.orderNo ?? i + 1, insuranceCompany: db.companies.find((c) => c._id === p.insuranceCompanyId) })))
      return ok(summarize(q.id))
    }
  }
  if (method === 'GET' && url === '/policies') {
    const { q, status, page = 1, limit = 50 } = (config?.params ?? {}) as Loose
    const all = [...db.policies.values()].filter((p) => (!q || p.policyNumber.toLowerCase().includes(String(q).toLowerCase())) && (!status || p.status === status))
    return ok({ items: all.slice((page - 1) * limit, page * limit).map(policyOut), total: all.length, page, limit })
  }
  if ((m = url.match(/^\/policies\/([^/]+)$/))) {
    const p = db.policies.get(m[1]); if (!p) return fail('Policy not found', 404)
    if (method === 'GET') return ok({ ...policyOut(p), ...summarize(p.quotationId), histories: db.histories.get(p._id) })
    if (method === 'PATCH') {
      if (p.status !== 'POLICY_ISSUED') return fail('Only a POLICY_ISSUED policy can be updated')
      for (const [k, v] of Object.entries(data as Loose)) p[k] = ['policyDate', 'periodStart', 'periodEnd'].includes(k) && v ? `${v}T00:00:00.000Z` : v
      return ok(p)
    }
  }
  if (method === 'POST' && (m = url.match(/^\/policies\/([^/]+)\/document$/))) {
    const p = db.policies.get(m[1])!; const file = (data as FormData).get('file') as File
    p.policyDocumentName = file.name; p.policyDocumentUrl = `https://s3/${file.name}`; return ok(p)
  }
  if (method === 'POST' && (m = url.match(/^\/policies\/([^/]+)\/complete-placement$/))) {
    const p = db.policies.get(m[1]); if (!p) return fail('Policy not found', 404)
    if (p.status !== 'POLICY_ISSUED') return fail('Only a POLICY_ISSUED policy can complete its placement')
    if (!summarize(p.quotationId).isComplete) return fail('Placement is incomplete: needs one leader and a total of 100.00')
    p.status = 'PLACEMENT_COMPLETED'; p.placementCompletedAt = '2026-11-19T00:00:00.000Z'
    db.histories.get(p._id)!.push({ _id: `h-${p._id}-2`, policyId: p._id, fromStatus: 'POLICY_ISSUED', toStatus: 'PLACEMENT_COMPLETED', action: 'COMPLETE_PLACEMENT', actorId: 'u1', note: null, createdAt: '2026-11-19T00:00:00.000Z' })
    return ok(p)
  }
  if (method === 'GET' && url === '/insurance-companies') {
    const { page = 1, limit = 50 } = (config?.params ?? {}) as Loose
    return ok({ items: db.companies.slice((page - 1) * limit, page * limit), total: db.companies.length, page, limit })
  }
  return fail(`fake backend: no route for ${method} ${url}`, 404)
}

vi.mock('@/lib/api/client', () => ({
  get:   (url: string, config?: unknown) => handle('GET', url, undefined, config),
  post:  (url: string, data?: unknown, config?: unknown) => handle('POST', url, data, config),
  put:   (url: string, data?: unknown, config?: unknown) => handle('PUT', url, data, config),
  patch: (url: string, data?: unknown, config?: unknown) => handle('PATCH', url, data, config),
  del:   () => Promise.reject({ status: 405, message: 'delete is not used' }),
}))

import {
  addLeader, addMember, completePlacement, createPolicy, deleteMember, fetchPlacement, fetchPolicyDetail, fetchPolicyHistory,
  fetchPolicyList, replacePlacement, updateMember, updatePolicy, uploadPolicyDocument, validatePlacement,
} from '../policy'
import { fetchInsuranceCompanies } from '../insuranceCompanies'

const ASK = '_ic1', ACA = '_ic2', AST = '_ic3'
beforeEach(() => {
  db.quotations.clear(); db.policies.clear(); db.placement.clear(); db.histories.clear(); db.calls.length = 0; db.seq = 0
  db.quotations.set('q-ok', { id: 'q-ok', quotationNumber: 'QS-001', status: 'INSURANCE_APPROVED' })
  db.quotations.set('q-draft', { id: 'q-draft', quotationNumber: 'QS-002', status: 'DRAFT' })
  db.companies = [{ _id: ASK, code: 'ASK', name: 'PT Askrindo' }, { _id: ACA, code: 'ACA', name: 'PT ACA' }, { _id: AST, code: 'AST', name: 'PT Astra' }]
})
const lastCall = () => db.calls[db.calls.length - 1]

describe('issue policy', () => {
  it('POSTs multipart to quotations/:id/issue-policy with the number, optional dates and the file; returns the new id', async () => {
    const file = new File(['pdf'], 'policy.pdf', { type: 'application/pdf' })
    const { id } = await createPolicy({ quotationId: 'q-ok', policyNumber: ' POL/1 ', policyDate: '2026-11-18', periodStart: '', file })
    expect(id).toBe('pol-1')
    const call = lastCall(); expect(call.method).toBe('POST'); expect(call.url).toBe('/quotations/q-ok/issue-policy')
    const form = call.data as FormData
    expect(form.get('policyNumber')).toBe('POL/1'); expect(form.get('policyDate')).toBe('2026-11-18')
    expect(form.has('periodStart')).toBe(false)               // empty optional field is not sent
    expect((form.get('file') as File).name).toBe('policy.pdf')
    expect(call.config).toMatchObject({ headers: { 'Content-Type': 'multipart/form-data' } })
  })
  it('works without a file or dates (only the policy number is required)', async () => {
    await createPolicy({ quotationId: 'q-ok', policyNumber: 'POL/2' })
    const form = lastCall().data as FormData
    expect([...form.keys()]).toEqual(['policyNumber'])
  })
  it('surfaces the backend refusal for a quotation that is not approved, and for a second policy', async () => {
    await expect(createPolicy({ quotationId: 'q-draft', policyNumber: 'X' })).rejects.toMatchObject({ status: 400 })
    await createPolicy({ quotationId: 'q-ok', policyNumber: 'A' })
    // once issued, the quotation has moved on to POLICY_ISSUED, so a second issue is refused by the status rule
    await expect(createPolicy({ quotationId: 'q-ok', policyNumber: 'B' })).rejects.toMatchObject({ status: 400, message: expect.stringContaining('INSURANCE_APPROVED') })
  })
})

describe('load and reopen existing policies', () => {
  it('list: GET /policies with q / page / limit; maps rows and pagination', async () => {
    await createPolicy({ quotationId: 'q-ok', policyNumber: 'POL/ABC' })
    const r = await fetchPolicyList({ search: 'abc', page: 1, pageSize: 25 })
    expect(lastCall()).toMatchObject({ method: 'GET', url: '/policies', config: { params: { q: 'abc', page: 1, limit: 25 } } })
    expect(r.data).toHaveLength(1)
    expect(r.data[0]).toMatchObject({ id: 'pol-1', policyNumber: 'POL/ABC', status: 'POLICY_ISSUED', quotationNumber: 'QS-001', clientName: 'PT Client' })
    expect(r.pagination).toEqual({ page: 1, pageSize: 25, total: 1, totalPages: 1 })
  })
  it('detail: `_id` becomes `id`; participants, totals and history come from one GET', async () => {
    const { id } = await createPolicy({ quotationId: 'q-ok', policyNumber: 'POL/1', periodStart: '2026-11-20', periodEnd: '2027-11-20' })
    await replacePlacement('q-ok', [{ insuranceCompanyId: ASK, role: 'leader', sharePercentage: 70 }, { insuranceCompanyId: ACA, role: 'member', sharePercentage: 30 }])
    db.calls.length = 0
    const d = await fetchPolicyDetail(id)
    expect(db.calls).toHaveLength(1)
    expect(d).toMatchObject({ id, policyNumber: 'POL/1', totalShare: 100, isPlacementComplete: true })
    expect(d.leader).toMatchObject({ insuranceCompanyName: 'PT Askrindo', sharePercentage: 70 })
    expect(d.members.map((m) => m.insuranceCompanyName)).toEqual(['PT ACA'])
    expect(d.history!.map((h) => h.action)).toEqual(['Policy Created'])
    expect((await fetchPolicyHistory(id)).map((h) => h.action)).toEqual(['Policy Created'])
  })
  it('a missing policy is a 404 from the backend', async () => {
    await expect(fetchPolicyDetail('nope')).rejects.toMatchObject({ status: 404 })
  })
})

describe('placement: whole-set PUT', () => {
  beforeEach(async () => { await createPolicy({ quotationId: 'q-ok', policyNumber: 'POL/1' }) })

  it('PUTs the complete set to quotations/:id/placement and returns the saved state', async () => {
    const state = await replacePlacement('q-ok', [{ insuranceCompanyId: ACA, role: 'member', sharePercentage: 40 }, { insuranceCompanyId: ASK, role: 'leader', sharePercentage: 60 }])
    expect(lastCall()).toMatchObject({ method: 'PUT', url: '/quotations/q-ok/placement' })
    expect(lastCall().data).toEqual({ participants: [{ insuranceCompanyId: ASK, role: 'LEADER', share: 60 }, { insuranceCompanyId: ACA, role: 'MEMBER', share: 40 }] })
    expect(state).toMatchObject({ totalShare: 100, isComplete: true })
    expect((await fetchPlacement('q-ok')).participants.map((p) => p.role)).toEqual(['leader', 'member'])
  })
  it('the backend refuses two leaders, duplicate companies and totals other than 100 (and the saved set is untouched)', async () => {
    await replacePlacement('q-ok', [{ insuranceCompanyId: ASK, role: 'leader', sharePercentage: 100 }])
    await expect(replacePlacement('q-ok', [{ insuranceCompanyId: ASK, role: 'leader', sharePercentage: 50 }, { insuranceCompanyId: ACA, role: 'leader', sharePercentage: 50 }])).rejects.toMatchObject({ message: expect.stringContaining('exactly one LEADER') })
    await expect(replacePlacement('q-ok', [{ insuranceCompanyId: ASK, role: 'leader', sharePercentage: 50 }, { insuranceCompanyId: ASK, role: 'member', sharePercentage: 50 }])).rejects.toMatchObject({ message: expect.stringContaining('only appear once') })
    await expect(replacePlacement('q-ok', [{ insuranceCompanyId: ASK, role: 'leader', sharePercentage: 60 }, { insuranceCompanyId: ACA, role: 'member', sharePercentage: 39.99 }])).rejects.toMatchObject({ message: expect.stringContaining('100.00') })
    expect((await fetchPlacement('q-ok')).totalShare).toBe(100)
  })
})

describe('policy issue → placement → completion flow', () => {
  it('cannot complete before the placement is complete; completes after; then everything is locked', async () => {
    const { id } = await createPolicy({ quotationId: 'q-ok', policyNumber: 'POL/1' })
    expect((await fetchPolicyDetail(id)).status).toBe('POLICY_ISSUED')
    expect(await validatePlacement(id)).toMatchObject({ valid: false, totalShare: 0 })
    await expect(completePlacement(id)).rejects.toMatchObject({ message: expect.stringContaining('incomplete') })

    await replacePlacement('q-ok', [{ insuranceCompanyId: ASK, role: 'leader', sharePercentage: 60 }, { insuranceCompanyId: ACA, role: 'member', sharePercentage: 40 }])
    expect(await validatePlacement(id)).toEqual({ valid: true, totalShare: 100 })
    await completePlacement(id)
    expect(lastCall()).toMatchObject({ method: 'POST', url: `/policies/${id}/complete-placement` })

    const done = await fetchPolicyDetail(id)
    expect(done.status).toBe('PLACEMENT_COMPLETED')
    expect(done.history!.map((h) => h.action)).toEqual(['Policy Created', 'Placement Completed'])
    await expect(replacePlacement('q-ok', [{ insuranceCompanyId: AST, role: 'leader', sharePercentage: 100 }])).rejects.toMatchObject({ status: 400 })
    await expect(updatePolicy(id, { policyNumber: 'X' })).rejects.toMatchObject({ status: 400 })
    await expect(completePlacement(id)).rejects.toMatchObject({ status: 400 })
  })
})

describe('update + document', () => {
  it('PATCH sends only what changed; a cleared date is null', async () => {
    const { id } = await createPolicy({ quotationId: 'q-ok', policyNumber: 'POL/1', policyDate: '2026-11-18' })
    await updatePolicy(id, { policyNumber: 'POL/1-R', policyDate: '', quotationId: 'ignored' })
    expect(lastCall()).toMatchObject({ method: 'PATCH', url: `/policies/${id}`, data: { policyNumber: 'POL/1-R', policyDate: null } })
    expect(db.policies.get(id)!.policyDate).toBeNull()
  })
  it('uploads or replaces the document through POST /policies/:id/document', async () => {
    const { id } = await createPolicy({ quotationId: 'q-ok', policyNumber: 'POL/1' })
    await uploadPolicyDocument(id, new File(['x'], 'new.pdf', { type: 'application/pdf' }))
    expect(lastCall()).toMatchObject({ method: 'POST', url: `/policies/${id}/document` })
    expect((await fetchPolicyDetail(id)).policyDocumentName).toBe('new.pdf')
  })
})

describe('single-participant helpers (compatibility) compose the whole-set PUT', () => {
  it('addMember / updateMember / deleteMember read the current set, change one row and PUT all of it', async () => {
    const { id } = await createPolicy({ quotationId: 'q-ok', policyNumber: 'POL/1' })
    await replacePlacement('q-ok', [{ insuranceCompanyId: ASK, role: 'leader', sharePercentage: 70 }, { insuranceCompanyId: ACA, role: 'member', sharePercentage: 30 }])
    await expect(addMember(id, { insuranceCompanyId: AST, sharePercentage: 10 })).rejects.toMatchObject({ message: expect.stringContaining('100.00') }) // 110 → refused as a whole
    const before = (await fetchPolicyDetail(id)).members[0]
    await updateMember(id, before.id, { sharePercentage: 30 })   // unchanged but valid
    const member = (await fetchPolicyDetail(id)).members[0]
    expect(member.id).not.toBe(before.id)                         // the backend re-creates the rows on every PUT: participant ids are not stable
    await expect(deleteMember(id, member.id)).rejects.toMatchObject({ status: 400 }) // leader alone at 70
    await expect(addLeader(id, { insuranceCompanyId: AST, sharePercentage: 10 })).rejects.toBeTruthy() // second leader
    expect((await fetchPlacement('q-ok')).totalShare).toBe(100)
  })
})

describe('insurance companies', () => {
  it('follows the backend pages (limit 200) until every company is loaded', async () => {
    db.companies = Array.from({ length: 230 }, (_, i) => ({ _id: `c${i}`, code: `C${i}`, name: `PT ${i}` }))
    const list = await fetchInsuranceCompanies()
    expect(list).toHaveLength(230)
    expect(list[0]).toEqual({ id: 'c0', code: 'C0', name: 'PT 0' })
    const gets = db.calls.filter((c) => c.url === '/insurance-companies')
    expect(gets.map((c) => (c.config as Loose).params)).toEqual([{ page: 1, limit: 200 }, { page: 2, limit: 200 }])
  })
})
