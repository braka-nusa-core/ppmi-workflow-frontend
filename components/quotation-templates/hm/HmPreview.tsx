// FILE: components/quotation-templates/hm/HmPreview.tsx
// HTML preview of the H&M quotation slip: real A4 pages (595.3 × 841.89 pt) over the supplied letterhead artwork,
// paginated like the paper. Blocks are measured once in a hidden strip and packed greedily into pages (first page
// from y = 117.5, continuation pages from y = 112.3, down to y = 778.1) so long clause lists flow onto the next
// page exactly as on the paper. Geometry is CSS `pt` and shared with the PDF renderer (layout.ts).
// Contains NO editor controls. Scaled to the pane by ScaledPaper.

'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ScaledPaper } from '@/components/quotation-templates/shared/ScaledPaper'
import { HM_CONTENT_HEIGHT_FIRST, HM_CONTENT_HEIGHT_NEXT, HM_PAGE as P } from '@/lib/quotation-templates/hm/layout'
import type { HmDocBlock, HmDocument } from '@/lib/quotation-templates/hm/types'

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect
const PT = (n: number) => `${n}pt`
const base: CSSProperties = { fontFamily: `${P.fontFamily}, Calibri, "Liberation Sans", Arial, sans-serif`, fontSize: PT(P.font), lineHeight: PT(P.lineHeight), color: '#000' }
const tight: CSSProperties = { lineHeight: PT(P.tightLineHeight) }
const rule: CSSProperties = { height: PT(P.ruleWidth), background: P.ruleColor, width: PT(P.textWidth) }

/** Section key of a block, for editor → preview scroll sync. */
export function sectionOf(b: HmDocBlock): string | undefined {
  switch (b.id) {
    case 'toAttn': return 'general'
    case 'infoRow': return b.row.id === 'vessel' ? 'vessel' : 'general'
    case 'heading': case 'para': return b.section
    case 'mainClause': return 'terms'
    case 'firmList': return 'warranties'
    case 'finRow': return 'financial'
    case 'confirmation': return 'confirmation'
  }
}

const trailing = (b: HmDocBlock) => (b.ruleAfter !== undefined ? b.ruleAfter : b.after)

function Content({ b }: { b: HmDocBlock }): ReactNode {
  switch (b.id) {
    case 'toAttn':
      return (
        <div style={{ lineHeight: PT(12.6) }}>
          <div style={{ display: 'flex' }}><span style={{ width: PT(85.2) }}>To</span><span style={{ width: PT(15.8) }}>:</span><span>{b.to || '……..'}</span></div>
          <div>Attn : {b.attn || 'Mr. / Ms ……..'}</div>
        </div>
      )
    case 'heading':
      return <div style={{ fontWeight: 700, paddingLeft: b.leadingSpace ? PT(2.3) : 0 }}>{b.text}</div>
    case 'infoRow': {
      const r = b.row
      return (
        <div style={{ display: 'flex', alignItems: r.center ? 'center' : 'flex-start' }}>
          <div style={{ width: PT(P.infoValueX), paddingLeft: PT(P.infoLabelX), flexShrink: 0 }}>{r.label}</div>
          <div style={{ width: PT(P.infoValueWidth), flexShrink: 0, fontWeight: r.bold ? 700 : 400 }}>
            {r.pairs
              ? r.pairs.map((p) => <div key={p.label} style={{ display: 'flex' }}><span style={{ width: PT(P.vesselTab), flexShrink: 0 }}>{p.label}</span><span style={{ overflowWrap: 'anywhere' }}>: {p.value}</span></div>)
              : r.lines.map((l, i) => <div key={i} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{l}</div>)}
          </div>
        </div>
      )
    }
    case 'mainClause':
      return <div style={tight}>{b.options.map((o, i) => <div key={o.id} style={{ paddingBottom: i < b.options.length - 1 ? PT(12.2) : 0 }}>{o.label}</div>)}</div>
    case 'para':
      return (
        <div style={{ display: 'flex', textAlign: b.align === 'justify' ? 'justify' : 'left', fontWeight: b.bold ? 700 : 400, ...(b.tight ? tight : {}), paddingLeft: b.letter ? PT(P.letterX) : 0 }}>
          {b.letter && <span style={{ width: PT(P.letterTextX - P.letterX), flexShrink: 0 }}>{b.letter}</span>}
          <span style={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>{b.text}</span>
        </div>
      )
    case 'firmList':
      return <div>{b.names.map((n) => <div key={n} style={{ display: 'flex' }}><span style={{ width: PT(P.listTextX), paddingLeft: PT(P.listDashX), flexShrink: 0, boxSizing: 'border-box' }}>-</span><span>{n}</span></div>)}</div>
    case 'finRow':
      return (
        <div style={{ display: 'flex' }}>
          <div style={{ width: PT(P.finValueX), paddingLeft: PT(P.infoLabelX), flexShrink: 0 }}>{b.label}</div>
          <div style={{ width: PT(P.finValueWidth), flexShrink: 0, fontWeight: b.bold ? 700 : 400 }}>
            {b.lines.map((l, i) => <div key={i} style={{ paddingTop: b.dash && i === 1 ? PT(8) : 0, whiteSpace: 'pre-wrap' }}>{l}</div>)}
          </div>
        </div>
      )
    case 'confirmation':
      return (
        <div style={{ display: 'flex' }}>
          <div style={{ width: PT(P.signRightX) }}>
            <div>Signed for and on behalf of:</div><div>PT. Pandi Proteksi Marine Indonesia</div>
            <div style={{ paddingTop: PT(50.4), paddingLeft: PT(11.3), textDecoration: 'underline' }}>( <b>Hastuni</b> )</div>
          </div>
          <div>
            <div>Confirmed &amp; Accepted by:</div>
            <div style={{ paddingTop: PT(50.4 + P.lineHeight), paddingLeft: PT(2.4), fontWeight: 700 }}>({b.customerName || '....................................'})</div>
          </div>
        </div>
      )
  }
}

function BlockView({ b, signatory }: { b: HmDocBlock; signatory: string }): ReactNode {
  const node = b.id === 'confirmation' ? <Content b={{ ...b, signatory } as HmDocBlock} /> : <Content b={b} />
  return (
    <div style={{ paddingBottom: PT(trailing(b)) }}>
      <div style={{ paddingBottom: b.ruleAfter !== undefined ? PT(b.after) : 0 }}>{node}</div>
      {b.ruleAfter !== undefined && <div style={rule} />}
    </div>
  )
}

/** Greedy page packing. `heights[i]` includes the block's trailing space; fit ignores the trailing space of a page's last block. */
export function paginateHm(blocks: readonly HmDocBlock[], heights: readonly number[], capFirst = HM_CONTENT_HEIGHT_FIRST, capNext = HM_CONTENT_HEIGHT_NEXT): number[][] {
  const pages: number[][] = [[]]
  let used = 0
  let i = 0
  while (i < blocks.length) {
    let end = i
    while (end < blocks.length - 1 && blocks[end].keepWithNext) end += 1
    const group = Array.from({ length: end - i + 1 }, (_, k) => i + k)
    const h = group.reduce((a, g) => a + (heights[g] ?? 0), 0)
    const tail = trailing(blocks[end])
    const cap = pages.length === 1 ? capFirst : capNext
    if (pages[pages.length - 1].length && used + h - tail > cap) { pages.push([]); used = 0 }
    pages[pages.length - 1].push(...group); used += h
    i = end + 1
  }
  return pages.filter((p) => p.length)
}

export function HmPreview({ document: doc }: { document: HmDocument }) {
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

  const pages = useMemo(() => paginateHm(doc.blocks, heights ?? doc.blocks.map(() => 0)), [doc.blocks, heights])
  const { letterheadSrc } = doc.branding
  const lh = P.letterheadBox

  return (
    <ScaledPaper>
      <div data-testid="template-preview" data-template="hm" style={{ ...base, position: 'relative', width: PT(P.width) }}>
        <div ref={stripRef} aria-hidden style={{ position: 'absolute', visibility: 'hidden', pointerEvents: 'none', left: 0, top: 0, width: PT(P.textWidth), ...base }}>
          {doc.blocks.map((b, i) => <div key={i}><BlockView b={b} signatory={doc.template.signatory} /></div>)}
        </div>
        {pages.map((idxs, pi) => (
          <div key={pi} data-page={pi + 1} style={{ position: 'relative', width: PT(P.width), height: PT(P.height), background: '#fff', boxShadow: '0 1px 6px rgba(0,0,0,.18)', marginBottom: pi < pages.length - 1 ? '14px' : 0, overflow: 'hidden' }}>
            {letterheadSrc
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={letterheadSrc} alt="" style={{ position: 'absolute', left: PT(lh.x), top: PT(lh.y), width: PT(lh.w), height: PT(lh.h) }} />
              : <div data-testid="hm-letterhead-placeholder" style={{ position: 'absolute', left: PT(39), top: PT(8), width: PT(186), height: PT(107), border: '1pt dashed #b8bfc7', color: '#9aa3ad', fontSize: '9pt', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>Letterhead / logo<br />placeholder</div>}
            {pi === 0 && (
              <div data-preview-section="general">
                <div style={{ position: 'absolute', left: PT(P.title.x), top: PT(P.title.y), fontWeight: 700, textDecoration: 'underline' }}>{doc.header.title}</div>
                <div style={{ position: 'absolute', left: PT(P.numberX), top: PT(P.numberY) }}>No : {doc.header.numberLine}</div>
                <div style={{ position: 'absolute', left: PT(P.numberX), top: PT(P.dateY) }}>Date : {doc.header.dateLine}</div>
              </div>
            )}
            <div style={{ position: 'absolute', left: PT(P.padLeft), top: PT(pi === 0 ? P.firstTop : P.nextTop), width: PT(P.textWidth) }}>
              {idxs.map((bi) => <div key={bi} data-preview-section={sectionOf(doc.blocks[bi])}><BlockView b={doc.blocks[bi]} signatory={doc.template.signatory} /></div>)}
            </div>
            <span className="sr-only">Page {pi + 1} of {pages.length}</span>
          </div>
        ))}
      </div>
    </ScaledPaper>
  )
}
