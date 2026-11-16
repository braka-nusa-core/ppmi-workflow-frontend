// FILE: lib/quotation-templates/cargo/layout.ts
// Page geometry (points) measured from MASTER - QS CARGO.pdf with `pdftotext -bbox` (exact glyph boxes), A4 portrait.
// Font sizes were derived from real Carlito (= Calibri metrics) advance widths: labels / values / headings 10 pt,
// clause lists 8.75 pt. Shared by the HTML preview and the PDF renderer so both lay the paper out identically.

export const CARGO_PAGE = {
  width: 595.28, height: 841.89,
  padLeft: 72, padTop: 130.9, contentBottom: 772,
  /** text column; the grey rules and the info table stop at ruleLength */
  contentWidth: 450, ruleLength: 450,
  font: 10, lineHeight: 13,
  clauseFont: 8.75, clauseLineHeight: 14.5,
  labelX: 2.3,       // label indent inside the column (paper: x = 74.3)
  valueX: 129.2,     // value column (paper: x = 201.2)
  ruleColor: '#A6A6A6', ruleWidth: 1.5,
  clauseDashX: 18, clauseTextX: 36, // dash at x = 90, clause text at x = 108
  fontFamily: 'Carlito',
  // letterhead + footer
  logo: { x: 39, y: 8, w: 186, h: 107 },
  footerTop: 762, footerColX: [45, 183, 366] as const,
  ship: { x: 508, y: 742, w: 48, h: 55 },
  title: { x: 353.6, y: 74, indent: 42.5 },
} as const

export const CARGO_CONTENT_HEIGHT = CARGO_PAGE.contentBottom - CARGO_PAGE.padTop

/** Vertical rhythm (pt) measured from the paper; used by preview AND PDF. */
export const CARGO_SP = {
  toLabelW: 32.1, toAttnBottom: 4.3,
  ruleBefore: 8.4, ruleAfter: 10, brokerageRuleExtra: 11.5,
  infoHeadingTop: 4.6, infoHeadingAfter: 10.6,
  mainClausesTop: 30.8, mainOptionGap: 8,        // paper keeps a 43.8 pt heading→first-option distance
  firstClauseExtra: 8.1,
  brokerageTop: 6.8,
  insuranceAfter: 18,
  confirmationRuleTop: 6, confirmationHeadingTop: 15, confirmationBodyTop: 8.4,
  signatureSpace: 50.6,
  rightColX: 297.9, leftNameX: 20.5, rightNameX: 8.4,
} as const
