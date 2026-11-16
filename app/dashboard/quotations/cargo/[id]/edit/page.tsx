// FILE: app/dashboard/quotations/cargo/[id]/edit/page.tsx
// ACTIVE Cargo edit route (ROUTES.quotations.cargoEdit): opened from the Cargo quotation detail page, and by the
// generic /quotations/:id/edit entry for Cargo quotations. Saving PATCHes this quotation.
import type { Metadata } from 'next'
import { PageHeader } from '@/components/layout/PageHeader'
import { CargoQuotationClient } from '@/components/quotation-templates/cargo/CargoQuotationClient'
import { ROUTES } from '@/config/routes'

export const metadata: Metadata = { title: 'Edit Cargo Quotation | PPMI Flow' }

export default function CargoEditPage({ params }: { params: { id: string } }) {
  return (
    <div className="page-container">
      <PageHeader
        title="Edit Cargo Quotation"
        description="Edit the saved quotation on the official PPMI paper. Changes update this quotation; the live preview and PDF follow your edits."
        breadcrumbs={[{ label: 'Quotations', href: ROUTES.quotations.list }, { label: 'Quotation', href: ROUTES.quotations.detail(params.id) }, { label: 'Edit' }]}
      />
      <CargoQuotationClient initialId={params.id} />
    </div>
  )
}
