// FILE: lib/quotation-templates/shared/__tests__/pniSettings.test.ts
import { describe, expect, it } from 'vitest'
import type { PniQuotationDetail } from '@/types/pni'
import { emptySettings, settingsFromDetail, settingsIssues, settingsWrite, withSettingsSection } from '../pniSettings'

const detail = (over: Record<string, unknown> = {}, quotation: Record<string, unknown> = {}) =>
  ({ referenceNumber: '2025/1', quotation: { quotationNumber: 'Q-1', ...quotation }, ...over }) as unknown as PniQuotationDetail

describe('settingsFromDetail', () => {
  it('quotations saved before these fields existed come back empty (old quotations keep working)', () => {
    expect(settingsFromDetail(detail())).toEqual(emptySettings())
    expect(settingsFromDetail(detail({ referenceDate: null, premiumType: null, coverType: null, vesselScope: null, declaredVesselCount: null }, { voyageType: null }))).toEqual(emptySettings())
  })
  it('reads every saved value; the date is cut to yyyy-mm-dd', () => {
    expect(settingsFromDetail(detail(
      { referenceDate: '2026-11-18T00:00:00.000Z', premiumType: 'FIX', coverType: 'LIMITED', vesselScope: 'FLEET', declaredVesselCount: 12 },
      { voyageType: 'SINGLE_VOYAGE' },
    ))).toEqual({ referenceDate: '2026-11-18', premiumType: 'FIX', coverType: 'LIMITED', vesselScope: 'FLEET', declaredVesselCount: '12', voyageType: 'SINGLE_VOYAGE' })
  })
  it('ignores values outside the backend enums instead of passing them on', () => {
    expect(settingsFromDetail(detail({ premiumType: 'OTHER', coverType: 'HALF' }, { voyageType: 'X' }))).toEqual(emptySettings())
  })
})

describe('settingsIssues', () => {
  it('Fleet needs a whole-number count ≥ 1; a count without Fleet is refused', () => {
    expect(settingsIssues({ ...emptySettings(), vesselScope: 'FLEET' })).toHaveLength(1)
    expect(settingsIssues({ ...emptySettings(), vesselScope: 'FLEET', declaredVesselCount: '0' })).toHaveLength(1)
    expect(settingsIssues({ ...emptySettings(), vesselScope: 'FLEET', declaredVesselCount: '2.5' })).toHaveLength(1)
    expect(settingsIssues({ ...emptySettings(), vesselScope: 'FLEET', declaredVesselCount: '3' })).toEqual([])
    expect(settingsIssues({ ...emptySettings(), vesselScope: 'SINGLE', declaredVesselCount: '3' })).toHaveLength(1)
    expect(settingsIssues({ ...emptySettings(), declaredVesselCount: '3' })).toHaveLength(1)
  })
  it('SINGLE / not set without a count is fine; a bad date is reported; no settings = no issues', () => {
    expect(settingsIssues({ ...emptySettings(), vesselScope: 'SINGLE' })).toEqual([])
    expect(settingsIssues({ ...emptySettings(), referenceDate: '2026-02-30' })).toHaveLength(1)
    expect(settingsIssues({ ...emptySettings(), referenceDate: '2026-11-18' })).toEqual([])
    expect(settingsIssues(undefined)).toEqual([])
  })
})

describe('settingsWrite', () => {
  it('without settings nothing is added (old callers keep their exact payloads)', () => {
    expect(settingsWrite(undefined)).toEqual({ pni: {}, quotation: {} })
    expect(settingsWrite(undefined, detail())).toEqual({ pni: {}, quotation: {} })
  })
  it('create: only chosen values; count only for Fleet; premiumType is separate from premiumBasis', () => {
    expect(settingsWrite(emptySettings())).toEqual({ pni: {}, quotation: {} })
    expect(settingsWrite({ referenceDate: '2026-11-18', premiumType: 'MUTUAL', coverType: 'FULL', vesselScope: 'FLEET', declaredVesselCount: '7', voyageType: 'UNDER_VOYAGE' })).toEqual({
      pni: { referenceDate: '2026-11-18', premiumType: 'MUTUAL', coverType: 'FULL', vesselScope: 'FLEET', declaredVesselCount: 7 },
      quotation: { voyageType: 'UNDER_VOYAGE' },
    })
    expect(Object.keys(settingsWrite({ ...emptySettings(), premiumType: 'FIX' }).pni)).not.toContain('premiumBasis')
    expect(settingsWrite({ ...emptySettings(), vesselScope: 'SINGLE', declaredVesselCount: '' }).pni).toEqual({ vesselScope: 'SINGLE' })
  })
  it('edit: null clears a SAVED value only; an untouched empty field is omitted', () => {
    const saved = detail({ referenceDate: '2026-11-18T00:00:00.000Z', premiumType: 'FIX', coverType: null, vesselScope: 'FLEET', declaredVesselCount: 4 }, { voyageType: 'SINGLE_VOYAGE' })
    expect(settingsWrite(emptySettings(), saved)).toEqual({
      pni: { referenceDate: null, premiumType: null, vesselScope: null },
      quotation: { voyageType: null },
    })
  })
  it('edit: switching Fleet → Single does not send the count (the server clears it itself)', () => {
    const saved = detail({ vesselScope: 'FLEET', declaredVesselCount: 4 })
    expect(settingsWrite({ ...emptySettings(), vesselScope: 'SINGLE' }, saved).pni).toEqual({ vesselScope: 'SINGLE' })
  })
})

describe('withSettingsSection', () => {
  it('adds a "Quotation settings" section only when the quotation has settings', () => {
    expect(withSettingsSection([], detail())).toEqual([])
    const out = withSettingsSection([], detail({ premiumType: 'MUTUAL', vesselScope: 'FLEET', declaredVesselCount: 3 }, { voyageType: 'UNDER_VOYAGE' }))
    expect(out[0].title).toBe('Quotation settings')
    expect(out[0].items).toEqual(['Premium type: Mutual Premium', 'Vessel scope: Fleet (declared vessels: 3)', 'Voyage type: Under Voyage'])
  })
})
