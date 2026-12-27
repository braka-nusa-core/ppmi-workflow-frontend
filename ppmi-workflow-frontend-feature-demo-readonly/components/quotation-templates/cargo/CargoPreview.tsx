// FILE: components/quotation-templates/cargo/CargoPreview.tsx
// HTML preview of the Cargo quotation slip: real A4 pages (595.28 × 841.89 pt) paginated like the paper.
// Blocks are measured once in a hidden strip and packed greedily into pages of CARGO_CONTENT_HEIGHT, so a long clause
// list flows onto the next page exactly as on the reference; the Confirmation section always starts a new page.
// Geometry uses CSS `pt` and is shared (layout.ts) with the PDF renderer. Scaled to the pane by ScaledPaper.

'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ScaledPaper } from '@/components/quotation-templates/shared/ScaledPaper'
import { CARGO_CONTENT_HEIGHT, CARGO_PAGE as P, CARGO_SP as SP } from '@/lib/quotation-templates/cargo/layout'
import { DOTS } from '@/lib/quotation-templates/cargo/buildDocument'
import type { CargoBlock, CargoDocument } from '@/lib/quotation-templates/cargo/types'

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect
const PT = (n: number) => `${n}pt`
const base: CSSProperties = { fontFamily: `${P.fontFamily}, Calibri, "Liberation Sans", Arial, sans-serif`, fontSize: PT(P.font), lineHeight: PT(P.lineHeight), color: '#000' }
const clauseText: CSSProperties = { fontSize: PT(P.clauseFont), lineHeight: PT(P.clauseLineHeight) }
const line: CSSProperties = { width: PT(P.ruleLength), height: 0, borderTop: `${PT(P.ruleWidth)} solid ${P.ruleColor}` }

const SECTION: Partial<Record<CargoBlock['id'], string>> = { toAttn: 'toAttn', info: 'info', termsHeading: 'terms', mainClauses: 'terms', clause: 'terms', brokerage: 'brokerage', insurance: 'insurance', confirmation: 'confirmation' }

function BlockView({ block, prev }: { block: CargoBlock; prev?: CargoBlock }): ReactNode {
  switch (block.id) {
    case 'toAttn':
      return (
        <div style={{ paddingBottom: PT(SP.toAttnBottom) }}>
          {([['To', block.to], ['Attn', block.attn]] as const).map(([k, v]) => (
            <div key={k} style={{ display: 'flex' }}>
              <span style={{ width: PT(SP.toLabelW) }}>{k}</span><span>: {v || '……'}</span>
            </div>
          ))}
        </div>
      )
    case 'rule':
      return <div style={{ paddingTop: PT(SP.ruleBefore + (block.extraBefore ?? 0)), paddingBottom: PT(SP.ruleAfter) }}><div style={line} /></div>
    case 'info':
      return (
        <div>
          <div style={{ fontWeight: 700, paddingLeft: PT(P.labelX), paddingTop: PT(SP.infoHeadingTop), paddingBottom: PT(SP.infoHeadingAfter) }}>INSURANCE INFORMATION</div>
          {block.rows.map((r) => (
            <div key={r.id} style={{ display: 'flex', paddingBottom: PT(r.gapAfter) }}>
              <div style={{ width: PT(P.valueX), paddingLeft: PT(P.labelX), flexShrink: 0 }}>{r.label}</div>
              <div style={{ width: PT(P.ruleLength - P.valueX) }}>
                {r.lines.map((l, i) => (
                  <div key={i} style={{ display: 'flex', paddingTop: i ? PT(r.lineGap) : 0 }}>
                    {l.sub && <span style={{ width: PT(r.subWidth ?? 40), flexShrink: 0 }}>{l.sub}</span>}
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{l.sub ? ': ' : ''}{l.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )
    case 'termsHeading':
      return <div style={{ fontWeight: 700, paddingLeft: PT(P.labelX) }}>TERMS &amp; CONDITIONS</div>
    case 'mainClauses':
      return (
        <div style={{ paddingTop: PT(SP.mainClausesTop), ...clauseText }}>
          {block.options.map((o, i) => <div key={o.code} style={{ paddingBottom: i < block.options.length - 1 ? PT(SP.mainOptionGap) : 0, paddingLeft: PT(0) }}>{o.label}</div>)}
        </div>
      )
    case 'clause':
      return (
        <div style={{ display: 'flex', ...clauseText, paddingTop: PT(prev?.id === 'mainClauses' ? SP.firstClauseExtra : 0) }}>
          <span style={{ width: PT(P.clauseTextX), paddingLeft: PT(P.clauseDashX), flexShrink: 0, boxSizing: 'border-box' }}>-</span>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{block.text}</span>
        </div>
      )
    case 'brokerage':
      return (
        <div style={{ display: 'flex', paddingTop: PT(SP.brokerageTop) }}>
          <div style={{ width: PT(P.valueX), paddingLeft: PT(P.labelX), flexShrink: 0 }}>Brokerage</div><div>{block.value}</div>
        </div>
      )
    case 'insurance':
      return block.value ? (
        <div style={{ display: 'flex', paddingBottom: PT(SP.insuranceAfter) }}>
          <div style={{ width: PT(P.valueX), paddingLeft: PT(P.labelX), flexShrink: 0 }}>Insurance</div><div style={{ overflowWrap: 'anywhere' }}>{block.value}</div>
        </div>
      ) : <div />
    case 'confirmation': {
      const name: CSSProperties = { paddingTop: PT(SP.signatureSpace) }
      return (
        <div>
          <div style={{ paddingTop: PT(SP.confirmationRuleTop) }}><div style={line} /></div>
          <div style={{ fontWeight: 700, paddingTop: PT(SP.confirmationHeadingTop) }}>CONFIRMATION</div>
          <div style={{ display: 'flex', paddingTop: PT(SP.confirmationBodyTop) }}>
            <div style={{ width: PT(SP.rightColX) }}>
              <div>Signed for and on behalf of:</div><div>PT. Pandi Proteksi Marine Indonesia</div>
              <div style={{ ...name, paddingLeft: PT(SP.leftNameX) }}>({block.signatory})</div>
            </div>
            <div>
              <div>Confirmed &amp; Accepted by:</div><div>&nbsp;</div>
              <div style={{ ...name, paddingLeft: PT(SP.rightNameX), fontWeight: 700 }}>({block.customerName || '....................................'})</div>
            </div>
          </div>
        </div>
      )
    }
  }
}

/** Blocks that must stay with the block after them. */
const keepWithNext = (b: CargoBlock, _next?: CargoBlock) => b.id === 'termsHeading' || b.id === 'rule' // a rule or heading is never left alone at the bottom of a page

export function paginate(blocks: CargoDocument['blocks'], heights: number[], capacity = CARGO_CONTENT_HEIGHT): number[][] {
  const pages: number[][] = [[]]
  let used = 0
  let i = 0
  while (i < blocks.length) {
    // a group = this block plus the blocks it must stay with
    let end = i
    while (end < blocks.length - 1 && keepWithNext(blocks[end], blocks[end + 1])) end += 1
    const group = Array.from({ length: end - i + 1 }, (_, k) => i + k)
    const h = group.reduce((a, g) => a + (heights[g] ?? 0), 0)
    const cur = pages[pages.length - 1]
    if (cur.length && (blocks[i].breakBefore || used + h > capacity)) { pages.push([]); used = 0 }
    const page = pages[pages.length - 1]
    // a rule never starts a page (the paper has none at the top of continuation pages)
    if (page.length === 0 && blocks[i].id === 'rule') { i += 1; continue }
    page.push(...group); used += h
    i = end + 1
  }
  return pages.filter((p) => p.length)
}

function Letterhead({ doc }: { doc: CargoDocument }) {
  const { logoSrc } = doc.branding
  return logoSrc
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={logoSrc} alt="Letterhead" style={{ position: 'absolute', left: PT(P.logo.x), top: PT(P.logo.y), width: PT(P.logo.w), height: PT(P.logo.h), objectFit: 'contain' }} />
    : <div data-testid="cargo-logo-placeholder" style={{ position: 'absolute', left: PT(P.logo.x), top: PT(P.logo.y), width: PT(P.logo.w), height: PT(P.logo.h), border: '1pt dashed #b8bfc7', color: '#9aa3ad', fontSize: '9pt', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>Letterhead / logo<br />placeholder</div>
}

function Footer({ doc }: { doc: CargoDocument }) {
  return (
    <>
      {doc.branding.shipSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={doc.branding.shipSrc} alt="" style={{ position: 'absolute', left: PT(P.ship.x), top: PT(P.ship.y), width: PT(P.ship.w), height: PT(P.ship.h) }} />
      )}
      {doc.footer.map((col, ci) => (
        <div key={col.heading} style={{ position: 'absolute', left: PT(P.footerColX[ci] ?? 45), top: PT(P.footerTop), width: PT(150), fontSize: '8.6pt', lineHeight: '11pt', color: '#3d4a5c' }}>
          <div style={{ fontWeight: 700, fontSize: '10.5pt', lineHeight: '13pt', color: '#a97b50' }}>{col.heading}</div>
          {col.lines.map((segs, li) => <div key={li}>{segs.map((s, si) => (s.sup ? <sup key={si} style={{ fontSize: '0.65em', lineHeight: 0 }}>{s.text}</sup> : <span key={si}>{s.text}</span>))}</div>)}
        </div>
      ))}
    </>
  )
}

export function CargoPreview({ document: doc }: { document: CargoDocument }) {
  const stripRef = useRef<HTMLDivElement>(null)
  const [heights, setHeights] = useState<number[] | null>(null)
  const sig = useMemo(() => JSON.stringify(doc.blocks), [doc.blocks])

  useIsoLayoutEffect(() => {
    let live = true
    const measure = () => {
      const strip = stripRef.current
      if (!strip || !live) return
      const hs = Array.from(strip.children).map((el) => (el as HTMLElement).offsetHeight * 0.75) // CSS px → pt
      setHeights((old) => (old && old.length === hs.length && old.every((h, i) => Math.abs(h - hs[i]) < 0.2) ? old : hs))
    }
    measure()
    void document.fonts?.ready.then(measure) // metrics change once Carlito has loaded
    return () => { live = false }
  }, [sig])

  const pages = useMemo(() => paginate(doc.blocks, heights ?? doc.blocks.map(() => 0)), [doc.blocks, heights])

  return (
    <ScaledPaper>
      <div data-testid="template-preview" data-template="cargo" style={{ ...base, position: 'relative', width: PT(P.width) }}>
        {/* hidden measuring strip: same width and styles as a page's text column */}
        <div ref={stripRef} aria-hidden style={{ position: 'absolute', visibility: 'hidden', pointerEvents: 'none', left: 0, top: 0, width: PT(P.contentWidth), ...base }}>
          {doc.blocks.map((b, i) => <div key={i}><BlockView block={b} prev={doc.blocks[i - 1]} /></div>)}
        </div>
        {pages.map((idxs, pi) => (
          <div key={pi} data-page={pi + 1} style={{ position: 'relative', width: PT(P.width), height: PT(P.height), background: '#fff', boxShadow: '0 1px 6px rgba(0,0,0,.18)', marginBottom: pi < pages.length - 1 ? '14px' : 0, overflow: 'hidden' }}>
            <Letterhead doc={doc} />
            {pi === 0 && (
              <div data-preview-section="toAttn" style={{ position: 'absolute', left: PT(P.title.x), top: PT(P.title.y) }}>
                <div style={{ fontWeight: 700, textDecoration: 'underline', paddingLeft: PT(P.title.indent) }}>{doc.header.title}</div>
                <div style={{ paddingTop: PT(8.3) }}>No&nbsp;&nbsp;&nbsp;: {doc.header.numberLine}</div>
                <div>Date : {doc.header.dateLine}</div>
              </div>
            )}
            <div style={{ position: 'absolute', left: PT(P.padLeft), top: PT(P.padTop), width: PT(P.contentWidth), height: PT(CARGO_CONTENT_HEIGHT), overflow: 'hidden' }}>
              {idxs.map((bi) => {
                const b = doc.blocks[bi]
                const key = SECTION[b.id]
                return <div key={bi} data-preview-section={key}><BlockView block={b} prev={doc.blocks[bi - 1]} /></div>
              })}
            </div>
            <Footer doc={doc} />
            <span className="sr-only">Page {pi + 1} of {pages.length}</span>
          </div>
        ))}
      </div>
    </ScaledPaper>
  )
}

export { DOTS }
