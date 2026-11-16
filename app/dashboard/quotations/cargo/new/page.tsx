// FILE: app/dashboard/quotations/cargo/new/page.tsx
// ACTIVE Cargo create route (ROUTES.quotations.cargoNew): reached from Quotations → "New Quotation" for the Cargo
// technical department. Same page structure as the P&I creation page (header + context + workspace).
import type { Metadata } from 'next'
import { PageHeader } from '@/components/layout/PageHeader'
import { CargoQuotationClient } from '@/components/quotation-templates/cargo/CargoQuotationClient'
import { ROUTES } from '@/config/routes'

export const metadata: Metadata = { title: 'Cargo Quotation | PPMI Flow' }

export default function CargoNewPage() {
  return (
    <div className="page-container">
      <PageHeader
        title="New Cargo Quotation"
        description="Create a Marine Cargo quotation slip on the official PPMI paper — with a live three-page document preview and PDF."
        breadcrumbs={[{ label: 'Quotations', href: ROUTES.quotations.list }, { label: 'New Cargo quotation' }]}
      />
      <CargoQuotationClient />
    </div>
  )
}
