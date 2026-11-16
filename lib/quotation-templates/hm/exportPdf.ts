// FILE: lib/quotation-templates/hm/exportPdf.ts
// Browser-side H&M PDF generation; @react-pdf/renderer is loaded lazily (same pattern as Cargo / Eagle / MSIG).
import { DEFAULT_PDF_ASSET_BASE } from '../shared/pdf'
import type { HmDocument } from './types'

export async function renderHmPdfBlob(document: HmDocument, assetBase: string = DEFAULT_PDF_ASSET_BASE): Promise<Blob> {
  const [{ pdf }, { createHmPdfElement }] = await Promise.all([import('@react-pdf/renderer'), import('@/components/quotation-templates/hm/HmPdfDocument')])
  return pdf(createHmPdfElement(document, assetBase)).toBlob()
}
