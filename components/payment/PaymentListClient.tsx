'use client'

import { useRouter } from 'next/navigation'
import { FileText } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'

/**
 * Global Payment List — Backend does NOT support global payment listing.
 * Payments are always invoice-scoped. Users must navigate to individual
 * invoices to view and record payments.
 *
 * This page serves as a redirect/guidance page.
 */
export function PaymentListClient() {
  const router = useRouter()

  return (
    <>
      <PageHeader
        title="Incoming Payments"
        description="View and manage payments received from clients"
        breadcrumbs={[{ label: 'Payments' }]}
      />

      <div className="flex items-center justify-center min-h-[400px] px-4">
        <div className="text-center max-w-md">
          <div className="flex items-center justify-center w-14 h-14 rounded-lg bg-[#e8f3fb] mx-auto mb-4">
            <FileText size={24} className="text-[#123d6b]" strokeWidth={1.5} />
          </div>
          <h2 className="text-[16px] font-semibold text-[#18273a] mb-2">View Payments by Invoice</h2>
          <p className="text-[13px] text-[#7a8fa3] mb-6">
            Payments are managed within each invoice. Navigate to an invoice to view its payment history, record new payments, or manage existing ones.
          </p>
          <Button
            variant="primary"
            onClick={() => router.push('/dashboard/invoice')}
          >
            Go to Invoices
          </Button>
        </div>
      </div>
    </>
  )
}
