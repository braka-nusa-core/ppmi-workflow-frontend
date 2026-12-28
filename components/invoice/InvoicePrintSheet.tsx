import type { InvoiceDetail, InvoiceItem } from '@/types/invoice'

const cell = { border: '1px solid #222', padding: '5px 6px', verticalAlign: 'top' as const }

/** Printed by the browser ("Save as PDF"); only `.print-sheet` shows on paper (app/globals.css). */
export function InvoicePrintSheet({ invoice: v, items, screen = false }: {
  invoice: InvoiceDetail
  items: InvoiceItem[]
  /** Show on screen (create/edit live preview) instead of only on paper. */
  screen?: boolean
}) {
  const money = (value?: string | null) =>
    value ? `${v.currency} ${Number(value).toLocaleString('id-ID', { minimumFractionDigits: 2 })}` : '-'
  const date = (value?: string | Date | null) =>
    value ? new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'

  return (
    <div className={screen ? undefined : 'print-sheet'} data-print-sheet={screen ? undefined : true} style={{ ...(screen ? { background: '#fff', padding: 32 } : {}), fontFamily: 'Arial, sans-serif', fontSize: 12, color: '#111' }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static letterhead for print */}
      <img src="/pdf-assets/ppmi-header.png" alt="PT Pandi Proteksi Marine Indonesia" style={{ width: 230 }} />
      <h1 style={{ textAlign: 'right', fontSize: 26, fontWeight: 800 }}>INVOICE</h1>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 24, margin: '8px 0 14px' }}>
        <div>
          <div>Bill To :</div>
          <strong>{v.billToName ?? '-'}</strong>
          <div style={{ whiteSpace: 'pre-line' }}>{v.billToAddress}</div>
        </div>
        <div>
          <div>Invoice No : <strong>{v.invoiceNumber}</strong></div>
          <div>Issue Date : {date(v.issueDate)}</div>
          <div>Due Date : {date(v.dueDate)}</div>
          <div>Insurance : {v.insuranceTypeLabel ?? '-'}</div>
          <div>Cover : {v.coverName ?? '-'}</div>
          <div>Vessel : {v.vesselName ?? '-'}</div>
        </div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>{['No.', 'Description', 'Sum Insured', 'Rate', 'Total'].map((h) => <th key={h} style={cell}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={item.id ?? i}>
              <td style={cell}>{i + 1}</td>
              <td style={cell}>
                <strong>{item.description}</strong>
                {item.policyNumber && <div>Policy No : {item.policyNumber}</div>}
                {(item.voyageFrom || item.voyageTo) && <div>Voyage : {item.voyageFrom ?? '-'} to {item.voyageTo ?? '-'}</div>}
                {item.subjectInterest && <div>Subject Interest : {item.subjectInterest}</div>}
              </td>
              <td style={cell}>{money(item.sumInsured)}</td>
              <td style={cell}>{item.rate ? `${item.rate}%` : '-'}</td>
              <td style={cell}>{money(item.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginLeft: 'auto', width: 300, marginTop: 10 }}>
        {([['Gross Premium', v.grossPremium], ['Discount', v.discount], ['Stamp Duty', v.stampDutyPolicyCost], ['Balance Due', v.balanceDue]] as const).map(([label, value]) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontWeight: label === 'Balance Due' ? 700 : 400 }}>
            <span>{label}</span><span>{money(value)}</span>
          </div>
        ))}
      </div>
      {v.amountInWords && <p style={{ marginTop: 8 }}><strong>The Sum Of :</strong> {v.amountInWords}</p>}
      <div style={{ marginTop: 14 }}>
        <strong>Payment Method</strong>
        <div>{v.bankName ?? '-'}</div>
        <div>Beneficiary : {v.bankAccountName ?? '-'}</div>
        <div>Account No : {v.bankAccountNumber ?? '-'}</div>
        {v.paymentDetail && <div style={{ whiteSpace: 'pre-line' }}>{v.paymentDetail}</div>}
      </div>
      <div style={{ marginLeft: 'auto', width: 220, textAlign: 'center', marginTop: 70 }}>
        <strong>{v.signerName ?? ''}</strong>
        <div style={{ borderTop: '1px solid #222' }}>{v.signerTitle ?? 'Direktur'}</div>
      </div>
    </div>
  )
}
