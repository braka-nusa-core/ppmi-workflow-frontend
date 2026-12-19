// FILE: components/finance-documents/InvoicePaperPreview.tsx
// Invoice preview laid out like the PPMI invoice sample supplied by the client.
// Reads ONLY the InvoicePaper model (lib/finance-documents/invoice.ts). Fixed
// wording/letterhead below is copied from that sample; the paper stays
// PROVISIONAL until PPMI approves it. Reuses ScaledPaper and the existing
// PPMI logo asset (public/pdf-assets/ppmi-header.png).
'use client'

import type { CSSProperties } from 'react'
import { ScaledPaper } from '@/components/quotation-templates/shared/ScaledPaper'
import type { InvoicePaper } from '@/lib/finance-documents/invoice'

const FONT: CSSProperties = { fontFamily: 'Arial, "Liberation Sans", Helvetica, sans-serif', fontSize: 12.5, lineHeight: '17px', color: '#111' }
const BLUE = '#1f4fa3'
const TH: CSSProperties = { background: BLUE, color: '#fff', fontWeight: 700, fontSize: 11.5, padding: '5px 6px', textAlign: 'center', border: '1px solid #fff' }
const BORDER = '1px solid #222'

export function InvoicePaperPreview({ paper: p }: { paper: InvoicePaper }) {
  const balance = p.amounts[p.amounts.length - 1]
  const rows = p.amounts.slice(0, -1)
  return (
    <div className="space-y-2 min-w-0" data-testid="invoice-paper-preview">
      <p className="text-[11px] text-[#6b5413] rounded border border-[#e6d3a3] bg-[#fdf8e8] px-2.5 py-1.5" role="note">
        <strong>Provisional preview</strong> following the supplied PPMI invoice sample; not yet approved as the template. Fields this form does not hold print as a dash.
      </p>
      <div className="text-[11px] text-gray-600 rounded border border-gray-200 bg-white px-2.5 py-1.5" data-testid="invoice-not-printed">
        <span className="font-semibold">Entered in the form, not on the sample paper:</span>
        {p.notPrinted.map((f) => <span key={f.label} className="ml-2">{f.label}: <strong>{f.value}</strong></span>)}
      </div>
      {p.warnings.map((w) => (
        <p key={w} className="text-[11px] text-[#8c1f1f] rounded border border-[#f0a0a0] bg-[#fdecea] px-2.5 py-1.5" role="alert">{w}</p>
      ))}
      <ScaledPaper>
        <div style={{ ...FONT, background: '#fff', padding: '28px 30px', minHeight: 620, boxShadow: '0 1px 6px rgba(7,25,52,0.18)' }}>
          {/* Letterhead + division badge */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #e6b94a', paddingBottom: 8 }}>
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element -- fixed static asset inside a scaled paper */}
              <img src="/pdf-assets/ppmi-header.png" alt="PT Pandi Proteksi Marine Indonesia" style={{ width: 230, height: 'auto', display: 'block' }} />
              <div style={{ fontSize: 11, marginTop: 2 }}>MULTIKA BUILDING 2<sup>nd</sup> Floor #206</div>
              <div style={{ fontSize: 11 }}>Jl. Raya Mampang Prapatan Raya Kav. 71-73</div>
              <div style={{ fontSize: 11 }}>Jakarta 12790 - Indonesia</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ display: 'inline-block', border: '2px solid #333', padding: '2px 18px', fontSize: 18, fontWeight: 700, color: '#555' }}>{p.divisionBadge}</div>
              <div style={{ fontSize: 28, fontWeight: 800, marginTop: 14 }}>INVOICE</div>
            </div>
          </div>

          {/* Bill To + invoice header block */}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginTop: 12 }}>
            <div data-preview-section="billing" style={{ flex: 1, minWidth: 0 }}>
              <div>Bill To :</div>
              <div style={{ fontWeight: 700 }}>{p.billTo.name}</div>
              <div style={{ whiteSpace: 'pre-line' }}>{p.billTo.address}</div>
              <div>{p.billTo.contact}</div>
            </div>
            <div data-preview-section="invoice" style={{ width: 300 }}>
              {p.header.map((f) => (
                <div key={f.label} style={{ display: 'grid', gridTemplateColumns: '90px 14px 1fr' }}>
                  <span style={{ fontWeight: f.label === 'INVOICE NO' ? 700 : 400 }}>{f.label}</span><span>:</span><span style={{ fontWeight: f.label === 'INVOICE NO' ? 700 : 400 }}>{f.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Table */}
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12, tableLayout: 'fixed' }}>
            <colgroup><col style={{ width: 38 }} /><col /><col style={{ width: 110 }} /><col style={{ width: 150 }} /><col style={{ width: 52 }} /><col style={{ width: 120 }} /></colgroup>
            <thead>
              <tr><th style={TH}>No.</th><th style={TH}>Vessel Description</th><th style={TH}>Date Of Sailing</th><th style={TH}>TSI</th><th style={TH}>Rate</th><th style={TH}>Total</th></tr>
            </thead>
            <tbody>
              <tr style={{ verticalAlign: 'top' }}>
                <td data-preview-section="billing-line" style={{ border: BORDER, padding: '8px 6px', textAlign: 'center' }}>1.</td>
                <td style={{ borderTop: BORDER, borderBottom: BORDER, padding: '8px 6px', overflowWrap: 'anywhere' }}>
                  <div style={{ fontWeight: 700 }}>{p.line.vesselName}</div>
                  <div>Policy No : {p.line.policyNo}</div>
                  <div style={{ marginTop: 10 }}>Voyage :</div>
                  <div style={{ marginTop: 4 }}>- From : {p.line.voyageFrom}</div>
                  <div>- To : {p.line.voyageTo}</div>
                  <div style={{ marginTop: 4 }}>- Subject Interest : {p.line.subjectInterest}</div>
                  <div style={{ marginTop: 10, color: '#d12a4f', fontSize: 11 }}>
                    <div>Note :</div>
                    <div>The amount is not tax include,please pay for full payment..</div>
                    <div>Due time of payment is 14 days after invoice date.</div>
                  </div>
                </td>
                <td style={{ borderTop: BORDER, borderBottom: BORDER, borderLeft: BORDER, padding: '8px 6px', textAlign: 'center' }}>{p.line.sailing}</td>
                <td style={{ borderTop: BORDER, borderBottom: BORDER, borderLeft: BORDER, padding: '8px 6px' }}>{p.line.tsi}</td>
                <td style={{ borderTop: BORDER, borderBottom: BORDER, padding: '8px 6px' }}>{p.line.rate}</td>
                <td data-preview-section="payment" style={{ borderTop: BORDER, borderBottom: BORDER, borderRight: BORDER, padding: '8px 6px' }}>
                  <div>{p.line.total}</div>
                  <div style={{ marginTop: 14, fontSize: 11.5 }}>
                    {rows.map((f) => (<div key={f.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}><span>- {f.label}</span><span>{f.value}</span></div>))}
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, background: BLUE, color: '#fff', padding: '1px 3px', marginTop: 2 }}><span>- {balance.label}</span><span>{balance.value}</span></div>
                  </div>
                  <div style={{ marginTop: 10, fontWeight: 700 }}>The Sum Of :</div>
                  <div style={{ fontWeight: 700 }}>{p.sumOf}</div>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Payment method */}
          <div data-preview-section="bank" style={{ display: 'flex', gap: 24, marginTop: 16, alignItems: 'flex-start' }}>
            <table style={{ flex: 1, borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <thead><tr><th style={{ border: BORDER, padding: '2px 6px', textAlign: 'left', fontWeight: 400 }}>Payment Method :</th><th style={{ border: BORDER, padding: '2px 6px', textAlign: 'left', fontWeight: 400 }}>Details :</th></tr></thead>
              <tbody><tr style={{ verticalAlign: 'top' }}>
                <td style={{ border: BORDER, padding: '6px', fontWeight: 700, overflowWrap: 'anywhere' }}>
                  <div>{p.payment.bankName}</div>
                  <div>Beneficiary : {p.payment.beneficiary}</div>
                  <div>Account No : {p.payment.accountNo}</div>
                  {p.payment.branchSwift !== '—' && <div style={{ fontWeight: 400 }}>{p.payment.branchSwift}</div>}
                </td>
                <td style={{ border: BORDER, padding: '6px', fontWeight: 700, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{p.payment.details}</td>
              </tr></tbody>
            </table>
            <div style={{ width: 170, textAlign: 'center', paddingTop: 60, fontWeight: 700, fontSize: 11.5 }}>Head Finance</div>
          </div>
          <div style={{ fontSize: 11, marginTop: 8 }}>
            <div>Email Proof Of Payment :</div>
            <div style={{ color: '#1a6fc0' }}>spvfinanceppmi@gmail.com &amp; finance.ppmi@gmail.com,</div>
            <div style={{ color: '#1a6fc0' }}>wulandari.pandiproteksi@gmail.com, &amp; admfinance.ppmi@gmail.com</div>
          </div>
        </div>
      </ScaledPaper>
    </div>
  )
}
