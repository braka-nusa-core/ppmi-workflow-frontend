// FILE: components/quotation-templates/shared/pdfFonts.ts
// ONE font setup for every quotation PDF (P&I Eagle/MSIG, Cargo, H&M): Carlito (SIL-OFL, metric-compatible with
// Calibri) from the files already in public/pdf-assets/fonts. Browser requests: /pdf-assets/fonts/Carlito-*.ttf.
// Same registration as H&M's own (HmPdfDocument.tsx, unchanged): Regular 400 + Bold 700, hyphenation off so wording is never altered.
import { Font } from '@react-pdf/renderer'

export const PDF_FONT_FAMILY = 'Carlito'
export const PDF_FONT_FILES = { regular: 'fonts/Carlito-Regular.ttf', bold: 'fonts/Carlito-Bold.ttf' } as const

let registeredBase: string | null = null
export function registerPdfFonts(assetBase: string): void {
  if (registeredBase === assetBase) return
  Font.register({
    family: PDF_FONT_FAMILY,
    fonts: [
      { src: `${assetBase}/${PDF_FONT_FILES.regular}`, fontWeight: 400 },
      { src: `${assetBase}/${PDF_FONT_FILES.bold}`, fontWeight: 700 },
      // Carlito ships no italic files and no extra fonts may be added: italic requests (MSIG labels / dates) resolve to the
      // same existing upright files instead of throwing "Could not resolve font". Italic therefore prints upright.
      { src: `${assetBase}/${PDF_FONT_FILES.regular}`, fontWeight: 400, fontStyle: 'italic' },
      { src: `${assetBase}/${PDF_FONT_FILES.bold}`, fontWeight: 700, fontStyle: 'italic' },
    ],
  })
  Font.registerHyphenationCallback((word) => [word]) // never alter wording
  registeredBase = assetBase
}
