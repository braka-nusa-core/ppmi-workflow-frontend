// FILE: lib/quotation-templates/cargo/exportPdf.ts
// Browser-side Cargo PDF generation; @react-pdf/renderer is loaded lazily (same pattern as Eagle / MSIG).

import { DEFAULT_PDF_ASSET_BASE } from '../shared/pdf'
import type { CargoDocument } from './types'

export async function renderCargoPdfBlob(document: CargoDocument, assetBase: string = DEFAULT_PDF_ASSET_BASE): Promise<Blob> {
  const [{ pdf }, { createCargoPdfElement }] = await Promise.all([
    import('@react-pdf/renderer'),
    import('@/components/quotation-templates/cargo/CargoPdfDocument'),
  ])
  return pdf(createCargoPdfElement(document, assetBase)).toBlob()
}
