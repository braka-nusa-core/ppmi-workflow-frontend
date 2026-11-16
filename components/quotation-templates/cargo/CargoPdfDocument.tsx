// FILE: components/quotation-templates/cargo/CargoPdfDocument.tsx
// PDF renderer for the Cargo document model (A4 portrait). Same geometry (layout.ts) and the same model as the HTML
// preview. Pagination is done by react-pdf: every block is unbreakable, the Confirmation section starts a new page.
// Loaded lazily via exportPdf.ts — never import from a server component.

import React from 'react'
import type { DocumentProps } from '@react-pdf/renderer'
import { Document, Font, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { CARGO_PAGE as P, CARGO_SP as SP } from '@/lib/quotation-templates/cargo/layout'
import type { CargoBlock, CargoDocument } from '@/lib/quotation-templates/cargo/types'

export const CARGO_PDF_FAMILY = 'Carlito' // SIL-OFL, metric-compatible with the paper's Calibri

let registeredBase: string | null = null
export function registerCargoPdfFonts(assetBase: string): void {
  if (registeredBase === assetBase) return
  Font.register({ family: CARGO_PDF_FAMILY, fonts: [{ src: `${assetBase}/fonts/Carlito-Regular.ttf`, fontWeight: 400 }, { src: `${assetBase}/fonts/Carlito-Bold.ttf`, fontWeight: 700 }] })
  Font.registerHyphenationCallback((word) => [word]) // never alter wording
  registeredBase = assetBase
}

const lh = `${P.lineHeight}pt`
const clh = `${P.clauseLineHeight}pt`
const S = StyleSheet.create({
  page: { fontFamily: CARGO_PDF_FAMILY, fontSize: P.font, color: '#000', paddingTop: P.padTop, paddingBottom: P.height - P.contentBottom, paddingLeft: P.padLeft, paddingRight: P.width - P.padLeft - P.contentWidth },
  t: { fontSize: P.font, lineHeight: lh },
  c: { fontSize: P.clauseFont, lineHeight: clh },
  bold: { fontWeight: 700 },
  row: { flexDirection: 'row' },
})

const Rule = ({ keep, extra = 0 }: { keep?: boolean; extra?: number }) => <View wrap={false} minPresenceAhead={keep ? 40 : undefined} style={{ width: P.ruleLength, marginTop: SP.ruleBefore + extra, marginBottom: SP.ruleAfter, borderTopWidth: P.ruleWidth, borderTopColor: P.ruleColor }} />

function BlockPdf({ b, prev }: { b: CargoDocument['blocks'][number]; prev?: CargoBlock }) {
  const brk = Boolean(b.breakBefore)
  switch (b.id) {
    case 'toAttn':
      return (
        <View wrap={false} style={{ marginBottom: SP.toAttnBottom }}>
          {([['To', b.to], ['Attn', b.attn]] as const).map(([k, v]) => (
            <View key={k} style={S.row}>
              <Text style={[S.t, { width: SP.toLabelW }]}>{k}</Text><Text style={S.t}>: {v || '……'}</Text>
            </View>
          ))}
        </View>
      )
    case 'rule':
      return <Rule keep extra={b.extraBefore ?? 0} />
    case 'info':
      return (
        <View wrap={false}>
          <Text style={[S.t, S.bold, { marginLeft: P.labelX, marginTop: SP.infoHeadingTop, marginBottom: SP.infoHeadingAfter }]}>INSURANCE INFORMATION</Text>
          {b.rows.map((r) => (
            <View key={r.id} style={[S.row, { marginBottom: r.gapAfter }]}>
              <Text style={[S.t, { width: P.valueX, paddingLeft: P.labelX }]}>{r.label}</Text>
              <View style={{ width: P.ruleLength - P.valueX }}>
                {r.lines.map((l, i) => (
                  <View key={i} style={[S.row, { marginTop: i ? r.lineGap : 0 }]}>
                    {l.sub ? <Text style={[S.t, { width: r.subWidth ?? 40 }]}>{l.sub}</Text> : null}
                    <Text style={[S.t, { flex: 1 }]}>{l.sub ? ': ' : ''}{l.value}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      )
    case 'termsHeading':
      return <Text minPresenceAhead={90} style={[S.t, S.bold, { marginLeft: P.labelX }]}>TERMS &amp; CONDITIONS</Text>
    case 'mainClauses':
      return (
        <View wrap={false} style={{ marginTop: SP.mainClausesTop }}>
          {b.options.map((o, i) => <Text key={o.code} style={[S.c, { marginBottom: i < b.options.length - 1 ? SP.mainOptionGap : 0 }]}>{o.label}</Text>)}
        </View>
      )
    case 'clause':
      return (
        <View wrap={false} style={[S.row, { marginTop: prev?.id === 'mainClauses' ? SP.firstClauseExtra : 0 }]}>
          <Text style={[S.c, { width: P.clauseTextX, paddingLeft: P.clauseDashX }]}>-</Text>
          <Text style={[S.c, { flex: 1 }]}>{b.text}</Text>
        </View>
      )
    case 'brokerage':
      return (
        <View wrap={false} style={[S.row, { marginTop: SP.brokerageTop }]}>
          <Text style={[S.t, { width: P.valueX, paddingLeft: P.labelX }]}>Brokerage</Text><Text style={S.t}>{b.value}</Text>
        </View>
      )
    case 'insurance':
      return (
        <View break={brk} wrap={false} style={b.value ? [S.row, { marginBottom: SP.insuranceAfter }] : { height: 0 }}>
          {b.value ? <><Text style={[S.t, { width: P.valueX, paddingLeft: P.labelX }]}>Insurance</Text><Text style={[S.t, { flex: 1 }]}>{b.value}</Text></> : null}
        </View>
      )
    case 'confirmation':
      return (
        <View wrap={false}>
          <View style={{ width: P.ruleLength, marginTop: SP.confirmationRuleTop, borderTopWidth: P.ruleWidth, borderTopColor: P.ruleColor }} />
          <Text style={[S.t, S.bold, { marginTop: SP.confirmationHeadingTop }]}>CONFIRMATION</Text>
          <View style={[S.row, { marginTop: SP.confirmationBodyTop }]}>
            <View style={{ width: SP.rightColX }}>
              <Text style={S.t}>Signed for and on behalf of:</Text><Text style={S.t}>PT. Pandi Proteksi Marine Indonesia</Text>
              <Text style={[S.t, { marginTop: SP.signatureSpace, marginLeft: SP.leftNameX }]}>({b.signatory})</Text>
            </View>
            <View>
              <Text style={S.t}>Confirmed &amp; Accepted by:</Text><Text style={S.t}> </Text>
              <Text style={[S.t, S.bold, { marginTop: SP.signatureSpace, marginLeft: SP.rightNameX }]}>({b.customerName || '....................................'})</Text>
            </View>
          </View>
        </View>
      )
  }
}

function Chrome({ doc }: { doc: CargoDocument }) {
  const { logoSrc, shipSrc } = doc.branding
  return (
    <>
      {logoSrc
        // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image
        ? <Image fixed src={logoSrc} style={{ position: 'absolute', left: P.logo.x, top: P.logo.y, width: P.logo.w, height: P.logo.h, objectFit: 'contain' }} />
        : <View fixed style={{ position: 'absolute', left: P.logo.x, top: P.logo.y, width: P.logo.w, height: P.logo.h, borderWidth: 1, borderStyle: 'dashed', borderColor: '#B8BFC7', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: CARGO_PDF_FAMILY, fontSize: 9, color: '#9AA3AD', textAlign: 'center' }}>Letterhead / logo{'\n'}placeholder</Text></View>}
      {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image */}
      {shipSrc ? <Image fixed src={shipSrc} style={{ position: 'absolute', left: P.ship.x, top: P.ship.y, width: P.ship.w, height: P.ship.h }} /> : null}
      {doc.footer.map((col, ci) => (
        <View fixed key={col.heading} style={{ position: 'absolute', left: P.footerColX[ci] ?? 45, top: P.footerTop }}>
          <Text style={{ fontFamily: CARGO_PDF_FAMILY, fontSize: 10.5, fontWeight: 700, color: '#A97B50', lineHeight: '13pt' }}>{col.heading}</Text>
          {col.lines.map((segs, li) => (
            <View key={li} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              {segs.map((s, si) => <Text key={si} style={{ fontFamily: CARGO_PDF_FAMILY, fontSize: s.sup ? 5.2 : 8.6, color: '#3D4A5C', lineHeight: s.sup ? 1 : '11pt' }}>{s.text.replace(/^ /, '\u00A0')}</Text>)}
            </View>
          ))}
        </View>
      ))}
    </>
  )
}

export function CargoPdfDocument({ document: doc }: { document: CargoDocument }) {
  return (
    <Document title="Quotation Slip — Marine Cargo" author={doc.template.insurerName}>
      <Page size="A4" style={S.page}>
        <Chrome doc={doc} />
        <View style={{ position: 'absolute', left: P.title.x, top: P.title.y }}>
          <Text style={[S.t, S.bold, { textDecoration: 'underline', marginLeft: P.title.indent }]}>{doc.header.title}</Text>
          <Text style={[S.t, { marginTop: 8.3 }]}>No   : {doc.header.numberLine}</Text>
          <Text style={S.t}>Date : {doc.header.dateLine}</Text>
        </View>
        {doc.blocks.map((b, i) => <BlockPdf key={i} b={b} prev={doc.blocks[i - 1]} />)}
      </Page>
    </Document>
  )
}

export function createCargoPdfElement(document: CargoDocument, assetBase: string) {
  registerCargoPdfFonts(assetBase)
  return <CargoPdfDocument document={document} /> as unknown as React.ReactElement<DocumentProps>
}
