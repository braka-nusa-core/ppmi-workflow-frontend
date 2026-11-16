// FILE: app/dashboard/quotations/hm/new/page.tsx
// ACTIVE H&M create route (ROUTES.quotations.hmNew): reached from Quotations → "New Quotation" for the H&M technical
// department (and from the generic form when the H&M insurance type is chosen). Same page structure as P&I / Cargo.
import type { Metadata } from 'next'
import { PageHeader } from '@/components/layout/PageHeader'
import { HmQuotationClient } from '@/components/quotation-templates/hm/HmQuotationClient'
import { ROUTES } from '@/config/routes'

export const metadata: Metadata = { title: 'New H&M Quotation | PPMI Flow' }

export default function NewHmQuotationPage() {
  return (
    <div className="page-container">
      <PageHeader
        title="New H&M Quotation"
        description="Create a Hull & Machinery quotation slip on the official PPMI paper — with a live three-page document preview and PDF."
        breadcrumbs={[{ label: 'Quotations', href: ROUTES.quotations.list }, { label: 'New H&M quotation' }]}
      />
      <HmQuotationClient />
    </div>
  )
}
