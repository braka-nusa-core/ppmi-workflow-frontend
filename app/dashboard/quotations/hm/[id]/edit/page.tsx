// FILE: app/dashboard/quotations/hm/[id]/edit/page.tsx
// ACTIVE H&M edit route (ROUTES.quotations.hmEdit): opened from the H&M quotation detail page, and by the generic
// /quotations/:id/edit entry for H&M quotations. Saving PATCHes this quotation.
import type { Metadata } from 'next'
import { PageHeader } from '@/components/layout/PageHeader'
import { HmQuotationClient } from '@/components/quotation-templates/hm/HmQuotationClient'
import { ROUTES } from '@/config/routes'

export const metadata: Metadata = { title: 'Edit H&M Quotation | PPMI Flow' }

export default function EditHmQuotationPage({ params }: { params: { id: string } }) {
  return (
    <div className="page-container">
      <PageHeader
        title="Edit H&M Quotation"
        description="Edit the saved quotation on the official PPMI paper. Changes update this quotation; the live preview and PDF follow your edits."
        breadcrumbs={[{ label: 'Quotations', href: ROUTES.quotations.list }, { label: 'Quotation', href: ROUTES.quotations.detail(params.id) }, { label: 'Edit' }]}
      />
      <HmQuotationClient initialId={params.id} />
    </div>
  )
}
