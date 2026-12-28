'use client'

import { apiErrorMessage } from '@/lib/api/errorMessage'
import { InvoiceStatusBadge } from './InvoiceStatusBadge'
import { formatCurrency, formatDate } from '@/lib/format'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { fetchInvoiceList } from '@/lib/api/invoice'
import type { InvoiceFilters } from '@/types/invoice'

export function InvoiceListClient() {
  const router = useRouter()
  const [filters, setFilters] = useState<InvoiceFilters>({ page: 1, limit: 50 })

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['invoice-list', filters],
    queryFn: () => fetchInvoiceList(filters),
    // Keep the current rows on screen while searching or paging.
    placeholderData: (previous) => previous,
  })

  return (
    <div className="page-container">
      <PageHeader
        title="Invoices"
        description="Manage invoices"
        breadcrumbs={[{ label: 'Invoices' }]}
        actions={
          <Button
            data-nav
            variant="primary"
            icon={<Plus size={14} />}
            onClick={() => router.push('/dashboard/invoice/new')}
          >
            New Invoice
          </Button>
        }
      />

      <div className="mt-6">
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="flex-1 min-w-[220px] relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search invoices..."
              className="w-full pl-10 pr-4 py-2 border rounded-lg text-sm"
              value={filters.q ?? ''}
              onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
            />
          </div>
          <select
            value={filters.status ?? ''}
            onChange={(e) => setFilters({ ...filters, status: e.target.value as any, page: 1 })}
            className="px-3 py-2 border rounded-lg text-sm"
          >
            <option value="">All Status</option>
            <option value="INVOICE_ISSUED">Invoice Issued</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="PAID">Paid</option>
          </select>
          <select
            value={filters.currency ?? ''}
            onChange={(e) => setFilters({ ...filters, currency: e.target.value as any, page: 1 })}
            className="px-3 py-2 border rounded-lg text-sm"
          >
            <option value="">All Currency</option>
            <option value="IDR">IDR</option>
            <option value="USD">USD</option>
          </select>
        </div>

        {isLoading && <p role="status" className="text-sm text-gray-500">Loading invoices…</p>}
        {isError && (
          <p role="alert" className="mb-3 text-sm text-[#8c1f1f]">
            {apiErrorMessage(error, 'Could not load invoices.')} <button type="button" className="underline" onClick={() => refetch()}>Try again</button>
          </p>
        )}

        {data && (
          <>
            <div className="border rounded-lg overflow-x-auto bg-white">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">Invoice Number</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">RFI</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">Bill To</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">Amount</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">Status</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-700">Issue Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(data.items ?? []).map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => router.push(`/dashboard/invoice/${inv.id}`)}
                      className="hover:bg-gray-50 cursor-pointer"
                    >
                      <td className="px-4 py-3 font-medium text-gray-900">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3 text-gray-600">{inv.requestInvoiceNumber ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{inv.billToName ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-900">
                        {inv.grandTotal ? formatCurrency(Number(inv.grandTotal), inv.currency) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <InvoiceStatusBadge status={inv.status} />
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {inv.issueDate ? formatDate(inv.issueDate) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {(data.items ?? []).length === 0 && (
                <div className="p-8 text-center text-gray-500">
                  {filters.q || filters.status || filters.currency
                    ? 'No invoices match your search or filters.'
                    : 'No invoices yet. Click New Invoice to create one from an approved request.'}
                </div>
              )}
            </div>

            {/* Pagination */}
            {data.total > 0 && (
              <div className="flex items-center justify-between mt-4 px-2">
                <p className="text-sm text-gray-600">
                  Showing {Math.min((data.page - 1) * data.limit + 1, data.total)} to {Math.min(data.page * data.limit, data.total)} of {data.total} invoices
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFilters({ ...filters, page: data.page - 1 })}
                    disabled={data.page <= 1}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-gray-700">
                    Page {data.page} of {Math.ceil(data.total / data.limit)}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFilters({ ...filters, page: data.page + 1 })}
                    disabled={data.page >= Math.ceil(data.total / data.limit)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
