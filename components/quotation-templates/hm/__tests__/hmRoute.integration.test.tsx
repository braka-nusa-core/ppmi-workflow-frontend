// @vitest-environment jsdom
// Mounts the component the ACTIVE route renders (app/dashboard/quotations/hm/new/page.tsx → HmQuotationClient) with the
// real TemplateWorkspace, HmEditor, HmPreview and HmTemplateRepository, and asserts what the user actually sees and
// does. Only the network layer, auth, router and lookups (clients, insurance types, masters, vessels) are faked.

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { hmFixture, objectRows, quotationFixture, termRows, warrantyRows } from '@/lib/quotation-templates/hm/__tests__/fixtures'

const h = vi.hoisted(() => ({ created: [] as unknown[], createDelay: 0 }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), useSearchParams: () => new URLSearchParams(), usePathname: () => '/dashboard/quotations/hm/new' }))
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ can: () => true, user: { isSuperAdmin: false }, technicalDepartment: () => 'H&M', isLoading: false }) }))
vi.mock('@/hooks/useClients', () => ({ useClients: () => ({ data: [
  { id: 'cl1', name: 'PT Samudera Tug & Barge', clientCode: 'C-001', address: 'Jl. Pelabuhan 12', contactPerson: 'Budi Santoso', phone: '021-111', email: 'b@x.id' },
  { id: 'cl2', name: 'PT Beta', clientCode: 'C-002', address: null, contactPerson: null, phone: null, email: null },
], isError: false, isLoading: false }) }))
vi.mock('@/hooks/useInsuranceTypes', () => ({ useInsuranceTypes: () => ({ data: [
  { id: 'it-pni', name: 'P&I', code: 'PI', deletedAt: null }, { id: 'it-cargo', name: 'Marine Cargo', code: 'CARGO', deletedAt: null }, { id: 'it-hm', name: 'Hull & Machinery', code: 'HM', deletedAt: null },
], isError: false, isLoading: false }) }))
vi.mock('@/hooks/useVesselPrefill', () => ({ useVesselPrefill: (clientId?: string) => ({ candidates: clientId ? [{ vessel: { id: 'v9', name: 'TB. Client Boat', vesselType: 'Tug Boat', vesselClass: 'BKI', grossTonnage: 245, builtYear: 2014 }, statusLabel: 'Active policy' }] : [], loading: false, error: null }) }))
vi.mock('@/hooks/useQuotationReferences', () => ({
  useQuotationAdjusters: () => ({ data: [{ id: 'a1', name: 'PT Global Internusa Adjusting', deletedAt: null }, { id: 'a2', name: 'PT Radita Hutama lnternusa', deletedAt: null }, { id: 'a9', name: 'PT Other Adjuster', deletedAt: null }], isLoading: false, isError: false }),
  useQuotationSurveyors: () => ({ data: [{ id: 's1', name: 'PT Garv Marine Indonesia', deletedAt: null }], isLoading: false, isError: false }),
}))
vi.mock('@/hooks/useQuotations', async (orig) => ({ ...(await orig<typeof import('@/hooks/useQuotations')>()), useQuotation: () => ({ data: undefined, isError: false }) }))
vi.mock('@/lib/api/quotations', async (orig) => ({
  ...(await orig<typeof import('@/lib/api/quotations')>()),
  fetchQuotations: async () => [],
  createQuotation: async (p: unknown) => { h.created.push(p); if (h.createDelay) await new Promise((r) => setTimeout(r, h.createDelay)); return quotationFixture() },
  updateQuotation: async () => ({}), fetchQuotation: async () => quotationFixture(),
  quotationTermsApi: { list: async () => termRows(), create: async () => ({}), update: async () => ({}), remove: async () => undefined },
  quotationWarrantiesApi: { list: async () => warrantyRows(), create: async () => ({}), update: async () => ({}), remove: async () => undefined },
  quotationObjectsApi: { list: async () => objectRows(), create: async () => ({}), update: async () => ({}), remove: async () => undefined },
}))
vi.mock('@/lib/api/hm', async (orig) => ({ ...(await orig<typeof import('@/lib/api/hm')>()), fetchHmQuotation: async () => hmFixture(), createHmQuotation: async () => ({}), updateHmQuotation: async () => ({}) }))

import { HmQuotationClient } from '../HmQuotationClient'

beforeAll(() => {
  class RO { observe() {} unobserve() {} disconnect() {} }
  Object.assign(globalThis, { ResizeObserver: RO })
  window.matchMedia = window.matchMedia ?? ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }) as unknown as MediaQueryList)
  window.scrollTo = () => {}; window.history.replaceState = () => {}
})
beforeEach(() => { h.created.length = 0; h.createDelay = 0 })
afterEach(cleanup)

const mount = () => render(createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, createElement(HmQuotationClient)))
const paperText = async () => (await screen.findByTestId('template-preview')).textContent ?? ''

describe('active H&M route → HmQuotationClient (what the user sees)', () => {
  it('shows the P&I-style context section, toolbar, the six editor sections and the H&M paper — no mock UI', async () => {
    const { container } = mount()
    await screen.findByText('Open saved quotation…')
    const text = container.textContent ?? ''
    for (const mock of ['Prototype — mock data', 'Save draft (mock)', 'local mock repository', 'Open saved (mock)', 'stored in this browser only']) expect(text, mock).not.toContain(mock)
    expect(text).toContain('Quotations are saved to the PPMI system.')

    const ctx = screen.getByTestId('hm-context-panel')
    expect(within(ctx).getByText('Client & insurance type')).toBeTruthy()
    expect(within(ctx).getByTestId('ctx-client-mode-existing')).toBeTruthy(); expect(within(ctx).getByTestId('ctx-client-mode-new')).toBeTruthy()
    expect([...(within(ctx).getByTestId('ctx-client-select') as HTMLSelectElement).options].map((o) => o.text)).toEqual(['Select a client…', 'PT Samudera Tug & Barge (C-001)', 'PT Beta (C-002)'])
    const type = within(ctx).getByTestId('ctx-insurance-type') as HTMLSelectElement
    expect(type.tagName).toBe('SELECT'); expect(type.value).toBe('it-hm')
    expect([...type.options].map((o) => [o.text, o.disabled])).toEqual([['P&I', true], ['Marine Cargo', true], ['Hull & Machinery', false]])

    expect(screen.getByLabelText('Open saved quotation')).toBeTruthy()
    for (const label of ['New blank', 'Save quotation', 'Generate PDF preview', 'Export PDF']) expect(screen.getByRole('button', { name: label }), label).toBeTruthy()

    for (const title of ['1. General information', '2. Details of vessel', '3. Terms & conditions', '4. Warranties', '5. Financial terms', '6. Confirmation and signatory']) expect(screen.getByText(title), title).toBeTruthy()
    for (const label of ['The Insured', 'Address', 'Name of Vessel', 'Vessel type', 'Class', 'GT', 'Flag', 'YOB', 'Construction', 'Deductible', 'Rate (%)', 'Brokerage (%)', 'Period', 'Trading warranty', 'Confirmed and accepted by']) expect(screen.getByLabelText(label), label).toBeTruthy()
    expect(screen.getByText('16 of 16 clauses selected', { exact: false })).toBeTruthy()
  })

  it('the preview is the H&M paper (not P&I / Cargo) and follows the editor live', async () => {
    mount()
    const t = await paperText()
    for (const s of ['QUOTATION SLIP', 'INSURANCE INFORMATION', 'Marine Hull & Machinery Insurance', 'TERMS & CONDITIONS', 'INSTITUTE ADDITIONAL PERILS CLAUSES', 'WARRANTIES', 'Nominated Adjuster Clause', 'Surveyor Clause', '4 Times Monthly Installment', '15% Exclude VAT', 'CONFIRMATION', 'Confirmed & Accepted by:']) expect(t, s).toContain(s)
    expect(screen.getByTestId('template-preview').getAttribute('data-template')).toBe('hm')
    expect(t).not.toMatch(/MSIG|Eagle Ocean|Marine Cargo Insurance|Institute Cargo Clause/)

    fireEvent.change(screen.getByLabelText('The Insured'), { target: { value: 'PT Live Edit' } })
    fireEvent.change(screen.getByLabelText('Rate (%)'), { target: { value: '0.45' } })
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: '12 (twelve) months' } })
    await waitFor(() => { const p = screen.getByTestId('template-preview').textContent ?? ''; expect(p).toContain('PT Live Edit as ship owner'); expect(p).toContain('0.45%'); expect(p).toContain('12 (twelve) months') })
  })

  it('main Institute Time Clause: single selection shown on the paper; additional clauses searchable and removable', async () => {
    mount()
    await paperText()
    expect(await paperText()).toContain('(Cl. 289)') // none chosen → the three options are shown as on the paper
    fireEvent.click(screen.getAllByRole('radio').find((r) => (r.parentElement?.textContent ?? '').includes('(Cl. 284)'))!)
    await waitFor(async () => { const p = await paperText(); expect(p).toContain('(Cl. 284)'); expect(p).not.toContain('(Cl. 280)'); expect(p).not.toContain('(Cl. 289)') })
    expect(screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toHaveLength(1)

    const sel = screen.getByTestId('cargo-clause-selector')
    fireEvent.change(within(sel).getByLabelText('Search additional clauses'), { target: { value: 'Pilots' } })
    const box = within(sel).getByLabelText(/Include: Pilots Non-Liability Clause/)
    expect((box as HTMLInputElement).checked).toBe(true); fireEvent.click(box)
    await waitFor(async () => expect(await paperText()).not.toContain('Pilots Non-Liability Clause.'))
  })

  it('warranties: defaults, firm lists preselected from master data by name, custom warranty added, one removed', async () => {
    mount()
    const ed = await screen.findByTestId('hm-warranty-editor')
    expect(ed.textContent).toContain('4 warranties on the paper')
    await waitFor(async () => { const p = await paperText(); expect(p).toContain('PT Global Internusa Adjusting'); expect(p).toContain('PT Radita Hutama lnternusa'); expect(p).toContain('PT Garv Marine Indonesia'); expect(p).not.toContain('PT Other Adjuster') })
    fireEvent.change(within(ed).getByLabelText('Search adjusters'), { target: { value: 'Other' } })
    fireEvent.click(within(ed).getByLabelText('PT Other Adjuster'))
    await waitFor(async () => expect(await paperText()).toContain('PT Other Adjuster'))

    fireEvent.change(within(ed).getByLabelText('Add a custom warranty'), { target: { value: 'Warranted trading limits.' } })
    fireEvent.click(within(ed).getByRole('button', { name: /Add$/ }))
    await waitFor(async () => expect(await paperText()).toContain('Warranted trading limits.'))
    fireEvent.click(within(screen.getByTestId('warranty-HM_WAR_01')).getByLabelText('Remove warranty'))
    await waitFor(async () => expect(await paperText()).not.toContain('Warranted vessel classed and class maintained.'))
  })

  it('financial terms: installments editable and validated; brokerage and premium lines switchable', async () => {
    mount()
    const inst = await screen.findByTestId('hm-installments')
    expect(inst.textContent).toContain('Total 100%')
    fireEvent.change(within(inst).getByLabelText('Installment 4 percentage'), { target: { value: '20' } })
    await waitFor(() => expect(inst.textContent).toContain('(must be 100%)'))
    fireEvent.click(within(inst).getByRole('button', { name: /Reset to the paper’s default/ }))
    await waitFor(() => expect(inst.textContent).toContain('Total 100%'))
    fireEvent.click(screen.getByLabelText(/Print the Brokerage line/))
    await waitFor(async () => expect(await paperText()).not.toContain('Exclude VAT'))
    fireEvent.click(screen.getByLabelText(/Print the premium payment installments/))
    await waitFor(async () => expect(await paperText()).not.toContain('4 Times Monthly Installment'))
  })

  it('New client shows the inline form; an existing client fills The Insured, Address, To and Attn; its vessels can be chosen', async () => {
    mount()
    await screen.findByText('Open saved quotation…')
    fireEvent.click(screen.getByTestId('ctx-client-mode-new')); expect(screen.getByTestId('ctx-new-client-name')).toBeTruthy(); expect(screen.queryByTestId('ctx-client-select')).toBeNull()
    fireEvent.click(screen.getByTestId('ctx-client-mode-existing'))
    fireEvent.change(screen.getByTestId('ctx-client-select'), { target: { value: 'cl1' } })
    await waitFor(() => expect((screen.getByLabelText('The Insured') as HTMLInputElement).value).toBe('PT Samudera Tug & Barge'))
    expect((screen.getByLabelText('To') as HTMLInputElement).value).toBe('PT Samudera Tug & Barge'); expect((screen.getByLabelText('Attn') as HTMLInputElement).value).toBe('Budi Santoso')
    expect(screen.getByTestId('ctx-client-summary').textContent).toContain('Jl. Pelabuhan 12')
    fireEvent.change(screen.getByLabelText('Choose a vessel'), { target: { value: 'v9' } })
    await waitFor(async () => { const p = await paperText(); expect(p).toContain('Name of Vessel: TB. Client Boat'); expect(p).toContain('GT: 245'); expect(p).toContain('YOB: 2014') })
  })

  it('Save creates the quotation once with the real contract (resolved HM type id, client id, numbers) even on a double click', async () => {
    h.createDelay = 30
    mount()
    await screen.findByText('Open saved quotation…')
    fireEvent.change(screen.getByTestId('ctx-client-select'), { target: { value: 'cl1' } })
    fireEvent.change(screen.getByLabelText('Rate (%)'), { target: { value: '0.35' } })
    fireEvent.change(screen.getByLabelText('Sum insured amount'), { target: { value: '25000000000' } })
    const save = screen.getByRole('button', { name: 'Save quotation' })
    fireEvent.click(save); fireEvent.click(save)
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ clientId: 'cl1', insuranceTypeId: 'it-hm', templateVersion: '1.0.0', rate: 0.0035, sumInsured: 25000000000, sumInsuredCurrency: 'IDR', brokerage: 0.15 })
    await waitFor(() => expect(screen.getByTestId('hm-mode-banner').getAttribute('data-mode')).toBe('edit'))
    expect(screen.getByTestId('hm-mode-banner').textContent).toContain('045/PPMI/HM/XI/2026')
    expect(h.created).toHaveLength(1)
  })

  it('an invalid rate is reported and nothing is sent', async () => {
    mount()
    await screen.findByText('Open saved quotation…')
    fireEvent.change(screen.getByTestId('ctx-client-select'), { target: { value: 'cl1' } })
    fireEvent.change(screen.getByLabelText('Rate (%)'), { target: { value: '0.355' } })
    expect(await screen.findAllByText(/at most 2 decimal places/)).not.toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Save quotation' }))
    await waitFor(() => expect(screen.getAllByText(/at most 2 decimal places/).length).toBeGreaterThan(0))
    expect(h.created).toHaveLength(0)
  })
})
