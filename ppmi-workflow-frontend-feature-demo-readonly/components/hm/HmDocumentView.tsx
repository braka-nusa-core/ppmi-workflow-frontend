// FILE: components/hm/HmDocumentView.tsx
// The SAVED H&M quotation shown AS ITS PAPER (the official three-page H&M quotation slip) — the same document model,
// preview component and PDF renderer the H&M editor uses. It renders what the backend stores (GET /quotations/:id,
// GET /hm/quotations/:id, and the terms / warranties / objects lists) through the same mapping layer the editor uses to
// reopen a quotation (buildFormData), so the detail page, the editor and the PDF can never disagree.
// No local repository, no browser storage, no editable controls: changes are made in the editor (the Edit action).
'use client'

import { useEffect, useMemo, useState } from 'react'
import { Download, FileText, Lock } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { CardSection } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { quotationObjectHooks, quotationTermHooks, quotationWarrantyHooks } from '@/hooks/useQuotations'
import { HmPreview } from '@/components/quotation-templates/hm/HmPreview'
import { buildHmDocument } from '@/lib/quotation-templates/hm/buildDocument'
import { renderHmPdfBlob } from '@/lib/quotation-templates/hm/exportPdf'
import { buildFormData } from '@/lib/quotation-templates/hm/mapping'
import { HM_TEMPLATE } from '@/lib/quotation-templates/hm/template'
import { downloadBlob } from '@/lib/quotation-templates/shared/pdf'
import type { HmQuotationDetail } from '@/types/hm'
import type { Quotation } from '@/types/quotation'

const safeName = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '-')

export function HmDocumentView({ quotation, hm }: { quotation: Quotation; hm: HmQuotationDetail }) {
  const termsQ = quotationTermHooks.useList(quotation.id)
  const warrantiesQ = quotationWarrantyHooks.useList(quotation.id)
  const objectsQ = quotationObjectHooks.useList(quotation.id)
  const loading = termsQ.isLoading || warrantiesQ.isLoading || objectsQ.isLoading
  const failed = termsQ.isError || warrantiesQ.isError || objectsQ.isError
  const ready = termsQ.data && warrantiesQ.data && objectsQ.data

  // Saved data → form state (the editor's own reopen mapping) → document model (the editor's own builder).
  const document = useMemo(() => (ready ? buildHmDocument(HM_TEMPLATE, buildFormData({ quotation, hm, terms: termsQ.data!, warranties: warrantiesQ.data!, objects: objectsQ.data! })) : null), [quotation, hm, ready, termsQ.data, warrantiesQ.data, objectsQ.data])
  const docKey = useMemo(() => JSON.stringify(document), [document])

  const [busy, setBusy] = useState(false)
  const [pdfError, setPdfError] = useState<string | null>(null)
  const [pdf, setPdf] = useState<string | null>(null)
  // A changed document (after an edit) makes any generated PDF stale — drop it rather than show old values.
  useEffect(() => { setPdf((old) => { if (old) URL.revokeObjectURL(old); return null }) }, [docKey])
  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf) }, [pdf])

  const version = quotation.templateVersion || HM_TEMPLATE.templateVersion
  const versionDiffers = Boolean(quotation.templateVersion) && quotation.templateVersion !== HM_TEMPLATE.templateVersion

  const previewPdf = async () => {
    if (!document) return
    setBusy(true); setPdfError(null)
    try { const url = URL.createObjectURL(await renderHmPdfBlob(document)); setPdf((old) => { if (old) URL.revokeObjectURL(old); return url }) }
    catch (e) { setPdfError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  const exportPdf = async () => {
    if (!document) return
    setBusy(true); setPdfError(null)
    try { downloadBlob(await renderHmPdfBlob(document), `Quotation-Slip-HM-${safeName(quotation.quotationNumber)}.pdf`) }
    catch (e) { setPdfError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  const retry = () => { void termsQ.refetch(); void warrantiesQ.refetch(); void objectsQ.refetch() }

  return (
    <div className="flex flex-col gap-4 min-w-0" data-testid="hm-document-view">
      <CardSection title="Quotation document" description="The saved quotation as it prints on the Hull & Machinery quotation paper. Read-only — use Edit to change it.">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded border border-gray-200 bg-gray-50 px-2 py-1 text-[11px] text-gray-600" data-testid="document-readonly-badge"><Lock size={10} aria-hidden /> Saved · read-only</span>
          <span className="text-[11px] text-[#9aa3ad]">
            Template version <code>{version}</code> · Wording from the supplied “QS Kapal Tug &amp; Barge - 280” paper.
            {versionDiffers && <> Saved on version <code>{quotation.templateVersion}</code>; shown with the current H&amp;M layout.</>}
          </span>
          <span className="ml-auto flex gap-2">
            <Button size="sm" icon={<FileText size={12} />} onClick={() => void previewPdf()} loading={busy} disabled={!document}>Generate PDF preview</Button>
            <Button size="sm" variant="primary" icon={<Download size={12} />} onClick={() => void exportPdf()} loading={busy} disabled={!document}>Export PDF</Button>
          </span>
        </div>
      </CardSection>

      {pdfError && <div className="rounded border border-[#f5b4b4] bg-[#fdecea] px-3 py-2 text-xs text-[#9b2020]" role="alert">PDF generation failed: {pdfError}</div>}
      {pdf && <CardSection title="PDF preview"><iframe title="H&M PDF preview" src={pdf} className="w-full h-[78vh] rounded border border-gray-300 bg-white" /></CardSection>}

      <CardSection title="Document" description="Continuous preview of the document; the exported PDF paginates onto A4">
        {loading ? (
          <Spinner size="sm" label="Loading clauses, warranties and vessel…" />
        ) : failed || !document ? (
          <div className="rounded border border-[#f5b4b4] bg-[#fdecea] px-3 py-2 text-xs text-[#9b2020]" role="alert" data-testid="hm-document-error">
            The clauses, warranties or vessel of this quotation could not be loaded, so the paper is not shown (it would be incomplete).{' '}
            <button type="button" className="underline font-semibold" onClick={retry}>Try again</button>
          </div>
        ) : (
          <div data-testid="hm-template-preview"><HmPreview document={document} /></div>
        )}
      </CardSection>
    </div>
  )
}
