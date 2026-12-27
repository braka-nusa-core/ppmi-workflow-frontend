// FILE: components/quotation-templates/hm/HmPdfDocument.tsx
// PDF renderer for the H&M document model (A4 portrait). Same geometry (layout.ts) and model as the HTML preview.
// Pagination is done by react-pdf: every block is unbreakable and carries its own trailing space as a bottom margin
// (so the space never forces a block onto the next page); headings keep with what follows.
// Loaded lazily via exportPdf.ts — never import from a server component.

import React from 'react'
import type { DocumentProps } from '@react-pdf/renderer'
import { Document, Font, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { HM_PAGE as P } from '@/lib/quotation-templates/hm/layout'
import type { HmDocBlock, HmDocument } from '@/lib/quotation-templates/hm/types'

export const HM_PDF_FAMILY = 'Carlito' // SIL-OFL, metric-compatible with the paper's Calibri

let registeredBase: string | null = null
export function registerHmPdfFonts(assetBase: string): void {
  if (registeredBase === assetBase) return
  Font.register({ family: HM_PDF_FAMILY, fonts: [{ src: `${assetBase}/fonts/Carlito-Regular.ttf`, fontWeight: 400 }, { src: `${assetBase}/fonts/Carlito-Bold.ttf`, fontWeight: 700 }] })
  Font.registerHyphenationCallback((word) => [word]) // never alter wording
  registeredBase = assetBase
}

const S = StyleSheet.create({
  page: { fontFamily: HM_PDF_FAMILY, fontSize: P.font, color: '#000', paddingTop: P.nextTop, paddingBottom: P.height - P.contentBottom, paddingLeft: P.padLeft, paddingRight: P.width - P.padLeft - P.textWidth },
  t: { fontSize: P.font, lineHeight: `${P.lineHeight}pt` },
  tight: { fontSize: P.font, lineHeight: `${P.tightLineHeight}pt` },
  bold: { fontWeight: 700 },
  row: { flexDirection: 'row' },
})
const trailing = (b: HmDocBlock) => (b.ruleAfter !== undefined ? b.ruleAfter : b.after)

function Content({ b, signatory }: { b: HmDocBlock; signatory: string }): React.ReactElement | null {
  switch (b.id) {
    case 'toAttn':
      return (
        <View>
          <View style={S.row}><Text style={[S.t, { lineHeight: '12.6pt', width: 85.2 }]}>To</Text><Text style={[S.t, { lineHeight: '12.6pt', width: 15.8 }]}>:</Text><Text style={[S.t, { lineHeight: '12.6pt' }]}>{b.to || '……..'}</Text></View>
          <Text style={[S.t, { lineHeight: '12.6pt' }]}>Attn : {b.attn || 'Mr. / Ms ……..'}</Text>
        </View>
      )
    case 'heading':
      return <Text minPresenceAhead={b.keepWithNext ? 70 : undefined} style={[S.t, S.bold, { marginLeft: b.leadingSpace ? 2.3 : 0 }]}>{b.text}</Text>
    case 'infoRow': {
      const r = b.row
      return (
        <View style={[S.row, { alignItems: r.center ? 'center' : 'flex-start' }]}>
          <Text style={[S.t, { width: P.infoValueX, paddingLeft: P.infoLabelX, flexShrink: 0 }]}>{r.label}</Text>
          <View style={{ width: P.infoValueWidth, flexShrink: 0 }}>
            {r.pairs
              ? r.pairs.map((p) => <View key={p.label} style={S.row}><Text style={[S.t, S.bold, { width: P.vesselTab, flexShrink: 0 }]}>{p.label}</Text><Text style={[S.t, S.bold, { flex: 1 }]}>: {p.value}</Text></View>)
              : r.lines.map((l, i) => <Text key={i} style={[S.t, r.bold ? S.bold : {}]}>{l}</Text>)}
          </View>
        </View>
      )
    }
    case 'mainClause':
      return <View>{b.options.map((o, i) => <Text key={o.id} style={[S.tight, { marginBottom: i < b.options.length - 1 ? 12.2 : 0 }]}>{o.label}</Text>)}</View>
    case 'para':
      return (
        <View style={[S.row, { paddingLeft: b.letter ? P.letterX : 0 }]}>
          {b.letter ? <Text style={[S.t, { width: P.letterTextX - P.letterX }]}>{b.letter}</Text> : null}
          <Text minPresenceAhead={b.keepWithNext ? 50 : undefined} style={[b.tight ? S.tight : S.t, b.bold ? S.bold : {}, { flex: 1, textAlign: b.align === 'justify' ? 'justify' : 'left' }]}>{b.text}</Text>
        </View>
      )
    case 'firmList':
      return <View>{b.names.map((n) => <View key={n} style={S.row}><Text style={[S.t, { width: P.listTextX, paddingLeft: P.listDashX }]}>-</Text><Text style={S.t}>{n}</Text></View>)}</View>
    case 'finRow':
      return (
        <View style={S.row}>
          <Text style={[S.t, { width: P.finValueX, paddingLeft: P.infoLabelX, flexShrink: 0 }]}>{b.label}</Text>
          <View style={{ width: P.finValueWidth, flexShrink: 0 }}>
            {b.lines.map((l, i) => <Text key={i} style={[S.t, b.bold ? S.bold : {}, { marginTop: b.dash && i === 1 ? 8 : 0 }]}>{l}</Text>)}
          </View>
        </View>
      )
    case 'confirmation':
      return (
        <View style={S.row}>
          <View style={{ width: P.signRightX }}>
            <Text style={S.t}>Signed for and on behalf of:</Text><Text style={S.t}>PT. Pandi Proteksi Marine Indonesia</Text>
            <Text style={[S.t, { marginTop: 50.4, marginLeft: 11.3, textDecoration: 'underline' }]}>( <Text style={S.bold}>{signatory}</Text> )</Text>
          </View>
          <View>
            <Text style={S.t}>Confirmed &amp; Accepted by:</Text>
            <Text style={[S.t, S.bold, { marginTop: 50.4 + P.lineHeight, marginLeft: 2.4 }]}>({b.customerName || '....................................'})</Text>
          </View>
        </View>
      )
  }
}

function BlockPdf({ b, signatory }: { b: HmDocBlock; signatory: string }) {
  const hasRule = b.ruleAfter !== undefined
  return (
    <View wrap={false} style={{ marginBottom: trailing(b) }}>
      <View style={{ marginBottom: hasRule ? b.after : 0 }}><Content b={b} signatory={signatory} /></View>
      {hasRule ? <View style={{ width: P.textWidth, height: P.ruleWidth, backgroundColor: P.ruleColor }} /> : null}
    </View>
  )
}

export function HmPdfDocument({ document: doc }: { document: HmDocument }) {
  const lh = P.letterheadBox
  const src = doc.branding.letterheadSrc
  return (
    <Document title="Quotation Slip — Hull & Machinery" author={doc.template.insurerName}>
      <Page size="A4" style={S.page}>
        {src
          // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image
          ? <Image fixed src={src} style={{ position: 'absolute', left: lh.x, top: lh.y, width: lh.w, height: lh.h }} />
          : <View fixed style={{ position: 'absolute', left: 39, top: 8, width: 186, height: 107, borderWidth: 1, borderStyle: 'dashed', borderColor: '#B8BFC7', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: HM_PDF_FAMILY, fontSize: 9, color: '#9AA3AD', textAlign: 'center' }}>Letterhead / logo{'\n'}placeholder</Text></View>}
        <Text style={[S.t, S.bold, { position: 'absolute', left: P.title.x, top: P.title.y, textDecoration: 'underline' }]}>{doc.header.title}</Text>
        <Text style={[S.t, { position: 'absolute', left: P.numberX, top: P.numberY }]}>No : {doc.header.numberLine}</Text>
        <Text style={[S.t, { position: 'absolute', left: P.numberX, top: P.dateY }]}>Date : {doc.header.dateLine}</Text>
        {/* the first page's text starts lower than continuation pages (to / attn sit under the title block) */}
        <View style={{ marginTop: P.firstTop - P.nextTop }} />
        {doc.blocks.map((b, i) => <BlockPdf key={i} b={b} signatory={doc.template.signatory} />)}
      </Page>
    </Document>
  )
}

export function createHmPdfElement(document: HmDocument, assetBase: string) {
  registerHmPdfFonts(assetBase)
  return <HmPdfDocument document={document} /> as unknown as React.ReactElement<DocumentProps>
}
