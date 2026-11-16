// FILE: lib/quotation-templates/hm/layout.ts
// Geometry (points) measured from the supplied "QS Kapal Tug & Barge - 280.docx": A4, margins 72 / 77.9 / 41 / 63.8,
// Calibri 10 pt (rendered with Carlito, metric-compatible), line pitch 13.14 pt (single × 1.08), paragraph spacing 8 pt.
// Positions were read from the paper's own render (`pdftotext -bbox`). Shared by the HTML preview and the PDF renderer.

export const HM_PAGE = {
  width: 595.3, height: 841.89,
  padLeft: 72.1, textWidth: 445.4,
  /** first flow line of page 1 ("To :"), and of every continuation page (just under the letterhead logo) */
  firstTop: 117.5, nextTop: 112.3,
  contentBottom: 778.1,
  font: 10, lineHeight: 13.14, tightLineHeight: 12.2,
  ruleColor: '#A0A0A0', ruleWidth: 1.5,
  fontFamily: 'Carlito',
  // table geometry
  infoLabelX: 0.7, infoValueX: 121.2, infoValueWidth: 366.3,
  finValueX: 107.1, finValueWidth: 345,
  vesselTab: 67,            // "Type        : …" colon column, from the value column's left edge
  letterheadBox: { x: 1.5, y: 0, w: 594, h: 839.5 },
  title: { x: 396.1, y: 48.9 }, numberX: 369.3, numberY: 70, dateY: 83.2,
  listDashX: 3.3, listTextX: 21.3,        // firm-list "-" and name (x = 75.4 / 93.4)
  letterX: 18, letterTextX: 36,           // a./b. sub-items (x = 90.1 / 108.1)
  signRightX: 297.7,                      // "Confirmed & Accepted by:" column (x = 369.8)
} as const

export const HM_CONTENT_HEIGHT_FIRST = HM_PAGE.contentBottom - HM_PAGE.firstTop
export const HM_CONTENT_HEIGHT_NEXT = HM_PAGE.contentBottom - HM_PAGE.nextTop

/** Space after paragraphs (pt): the paper's default is 8 pt. */
export const HM_AFTER = { para: 8, none: 0 } as const
