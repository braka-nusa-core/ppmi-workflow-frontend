// Request For Invoice paper (P&I / H&M), laid out like the PPMI templates. Values come from the RFI and its quotation;
// what the records do not hold (vessel, inception date, premium wording) is typed before printing.
'use client'

import { useQuery } from '@tanstack/react-query'
import { EditableTemplate } from '@/components/finance-documents/EditableTemplate'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { fetchPolicyDetail } from '@/lib/api/policy'
import { fetchQuotation } from '@/lib/api/quotations'
import { longDate } from '@/lib/finance-documents/format'
import { templateAmount } from '@/lib/finance-documents/papers'
import type { RfiDetail } from '@/types/rfi'

export function RfiPaper({ rfi }: { rfi: RfiDetail }) {
  const { data: q, isLoading } = useQuery({
    queryKey: ['rfi-paper', rfi.policyId],
    queryFn: async () => fetchQuotation((await fetchPolicyDetail(rfi.policyId)).quotationId),
    retry: false,
  })
  if (isLoading) return <LoadingSkeleton />

  const type = /h.?&?.?m|hull/i.test(rfi.insuranceType) ? 'H & M' : /p.?&.?i|pni|protection/i.test(rfi.insuranceType) ? 'P & I' : rfi.insuranceType
  const period = q?.periodStart && q?.periodEnd ? `${longDate(q.periodStart)} - ${longDate(q.periodEnd)}` : q?.periodText ?? ''
  const premium = [
    q?.sumInsured ? templateAmount(q.sumInsured, q.sumInsuredCurrency) : q?.premium ? templateAmount(q.premium, q.sumInsuredCurrency) : '',
    q?.rate ? `${String(Number(q.rate)).replace('.', ',')}%` : '',
  ].filter(Boolean).join('/')

  return (
    <EditableTemplate key={q?.id ?? 'manual'} initial={{
      title: 'REQUEST FOR INVOICE',
      subtitle: type,
      meta: [
        { label: 'Voucher No', value: rfi.requestNumber },
        { label: 'Date Of Inception', value: q?.periodStart ? longDate(q.periodStart) : '' },
        { label: 'Type Of Insurance', value: type.replace(/ /g, '') },
      ],
      rows: [
        { label: 'The Insured', value: q?.insured || rfi.clientName },
        { label: 'Quotation Slip No', value: rfi.quotationNumber },
        { label: 'Name Of Vessel', value: '' },
        { label: 'Period of Date', value: period },
        { label: 'Address', value: q?.address ?? '' },
        { label: 'Currency/ Amount/ Premium Payment/ Rate', value: premium },
      ],
      attachments: ['Policy Insurance', 'CN/DN', 'Sign QS / Renew From The Insured', 'Sign QS / Renew From The Insurance'],
      signatures: [{ role: 'Signed for and on Behalf of:' }, { role: 'Approved By:' }],
    }} />
  )
}
