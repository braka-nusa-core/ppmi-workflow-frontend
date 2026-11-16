import { describe, expect, it } from 'vitest'
import { HM_ADDITIONAL_CLAUSES, HM_DEFAULT_DEDUCTIBLE, HM_FIRM_CLAUSES, HM_INSURED_SUFFIX, HM_INTEREST, HM_MAIN_CLAUSES, HM_PREMIUM_HEADING, HM_TEXT_WARRANTIES, HM_TYPE_INSURANCE } from '../clauses'

describe('official H&M wording (QS Kapal Tug & Barge - 280.docx)', () => {
  it('has the three Institute Time Clauses with the paper’s own wording and clause identifiers', () => {
    expect(HM_MAIN_CLAUSES.map((c) => c.id)).toEqual(['HM_MAIN_280', 'HM_MAIN_284', 'HM_MAIN_289'])
    expect(HM_MAIN_CLAUSES[0].label).toBe('Institute Time Clause – Hulls 1/10/83 (Cl. 280) amended to 4/4ths Collision Liability including Fixed and Floating Objects. Clause 1.2 deleted')
    expect(HM_MAIN_CLAUSES[1].label).toBe('Institute Time Clause – Hulls 1/10/83 (Cl. 284) amended to 4/4ths Collision Liability including Fixed and Floating Objects. Clause 1.2 deleted')
    expect(HM_MAIN_CLAUSES[2].label).toBe('Institute Time Clauses Hulls Total Loss Only 1/10/83 (Cl. 289) including Salvage, Salvage Charges, and Sue & Labour and clause 1.2 to be deleted.')
  })
  it('has all 16 additional-perils entries in paper order with stable unique ids', () => {
    expect(HM_ADDITIONAL_CLAUSES).toHaveLength(16)
    expect(new Set(HM_ADDITIONAL_CLAUSES.map((c) => c.id)).size).toBe(16)
    HM_ADDITIONAL_CLAUSES.forEach((c, i) => expect(c.id).toBe(`HM_ADD_${String(i + 1).padStart(2, '0')}`))
    const l = HM_ADDITIONAL_CLAUSES.map((c) => c.label)
    expect(l[0]).toBe('INSTITUTE ADDITIONAL PERILS CLAUSES – HULLS 1/10/83 (Cl. 294)')
    expect(l[1]).toBe('Payment On Account Clause (Must be recommended by adjuster).')
    expect(l.slice(2, 7)).toEqual(['Leased Equipment Clause.', 'Part Removal Clause.', 'Pilots Non-Liability Clause.', 'Agreed Value Clause', 'Bankers Clause (IF ANY)'])
    expect(l[7]).toBe('Small General Average Clause:')
    expect(l[15]).toBe('Held cover during vessel lay-up, whilst shifting by owned power or not or in tow')
  })
  it('keeps the lettered sub-clauses separate and flagged, and similar-looking clauses distinct', () => {
    expect(HM_ADDITIONAL_CLAUSES.filter((c) => c.kind === 'lettered').map((c) => c.id)).toEqual(['HM_ADD_09', 'HM_ADD_10'])
    expect(HM_ADDITIONAL_CLAUSES[8].label.startsWith('General Average Expenditure up to USD 100,000.00')).toBe(true)
    expect(HM_ADDITIONAL_CLAUSES[9].label.startsWith('General Average to be adjusted in accordance with York Antwerp Rules 1974')).toBe(true)
    expect(HM_ADDITIONAL_CLAUSES[10].label).not.toBe(HM_ADDITIONAL_CLAUSES[11].label) // "For the purpose of all contribution…" vs "For The Purpose of any Claims…"
    expect(HM_ADDITIONAL_CLAUSES[8].label).toContain('other’s'); expect(HM_ADDITIONAL_CLAUSES[8].label).toContain('Adjuster’s') // typographic apostrophes kept
  })
  it('has the warranties, including the paper’s own spelling', () => {
    expect(HM_TEXT_WARRANTIES.map((w) => w.label)).toEqual(['Warranted vessel classed and class maintained.', 'Warranted availability of valid documents/certificates at the time of accident.'])
    const [adj, sur] = HM_FIRM_CLAUSES
    expect(adj.title).toBe('Nominated Adjuster Clause'); expect(sur.title).toBe('Surveyor Clause')
    expect(adj.paperFirms).toEqual(['PT Global Internusa Adjusting', 'PT Radita Hutama lnternusa', 'PT Axis International Indonesia'])
    expect(sur.paperFirms).toEqual(['PT Garv Marine Indonesia', 'PT Riswan Brahmana Mandiri Survei', 'PT Asuka Bahari Nusantara'])
    expect(adj.intro).toContain('The following surveyors to carry out surveys on Underwriter’s behalf :')
    expect(adj.closing).toBe('It is also agreed hereon that the insured has liberty to appoint surveyors and adjusters.')
    expect(sur.intro).toBe('It is hereby noted and agreed that Insurer has the liberty to appoint one of the following independent surveyors in respect of any claim on the policy.')
  })
  it('has the fixed wording and financial defaults', () => {
    expect(HM_TYPE_INSURANCE).toBe('Marine Hull & Machinery Insurance')
    expect(HM_INSURED_SUFFIX).toBe('as ship owner and/or associated and/or subsidiary companies and/or other companies owned, operated, managed or controlled, for their respective rights and interests.')
    expect(HM_INTEREST).toBe('Hull and Machinery, equipment, outfit, engines etc. and everything\nconnected therewith nothing excluded.')
    expect(HM_DEFAULT_DEDUCTIBLE).toBe('1% of Sum Insured any one accident or occurrence.')
    expect(HM_PREMIUM_HEADING).toBe('4 Times Monthly Installment')
  })
  it('contains no authoring annotations', () => {
    const all = [...HM_MAIN_CLAUSES.map((c) => c.label), ...HM_ADDITIONAL_CLAUSES.map((c) => c.label), ...HM_TEXT_WARRANTIES.map((c) => c.label), HM_INSURED_SUFFIX, HM_INTEREST].join('|')
    expect(all).not.toMatch(/\(fix\)|\(MANUAL|bisa di|isinya|List ke 3/i)
  })
})
