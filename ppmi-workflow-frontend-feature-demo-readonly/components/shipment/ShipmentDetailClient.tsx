'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Circle, Edit2, ExternalLink, Plus, Trash2, Truck, Upload } from 'lucide-react'
import {
  fetchShipmentDetail, updateShipment, deliverShipment, completeShipment,
  uploadShipmentDocument, deleteShipmentDocument, addShipmentInvoices, removeShipmentInvoice,
} from '@/lib/api/shipment'
import { fetchInvoiceList } from '@/lib/api/invoice'
import { SHIPMENT_DOCUMENT_TYPES, documentTypeLabel, missingRequirements, parseCompletionProblems, type ShipmentDocumentType } from '@/lib/shipmentDocuments'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { isoToDateInput } from '@/lib/adapters/shipment'
import {
  shipmentFormSchema, deliverShipmentSchema, shipmentDocumentSchema, shipmentFileError, SHIPMENT_FILE_ACCEPT,
  type ShipmentFormData, type DeliverShipmentFormData,
} from '@/lib/validations/shipment'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { FormField } from '@/components/form/FormField'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ShipmentStatusBadge } from './ShipmentStatusBadge'
import { useShipmentPermissions } from '@/hooks/useShipmentPermissions'
import { useToast } from '@/context/ToastContext'
import { formatDate, formatDateShort } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import type { ShipmentAttachment, ShipmentDocument, ShipmentInvoiceRef } from '@/types/shipment'

const STEPS = ['SHIPPED', 'DELIVERED', 'COMPLETED'] as const
type Panel = 'edit' | 'deliver' | null

export function ShipmentDetailClient({ id }: { id: string }) {
  const router = useRouter()
  const qc = useQueryClient()
  const { success, error: toastError } = useToast()
  const { canUpdate } = useShipmentPermissions()
  const [panel, setPanel] = useState<Panel>(null)
  const [confirmComplete, setConfirmComplete] = useState(false)
  const [docToDelete, setDocToDelete] = useState<ShipmentAttachment | null>(null)
  const [invoiceToRemove, setInvoiceToRemove] = useState<ShipmentInvoiceRef | null>(null)
  // Every reason the backend gave for refusing completion (one message, split into its individual problems).
  const [blockers, setBlockers] = useState<string[]>([])

  const { data: shp, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['shipment-detail', id],
    queryFn: () => fetchShipmentDetail(id),
  })

  const invalidate = () => Promise.all([
    qc.invalidateQueries({ queryKey: ['shipment-detail', id] }),
    qc.invalidateQueries({ queryKey: ['shipment-list'] }),
    qc.invalidateQueries({ queryKey: ['invoice-shipments'] }),
  ])

  const updateMutation = useMutation({
    mutationFn: (d: ShipmentFormData) => updateShipment(id, d),
    onSuccess: async () => { await invalidate(); setPanel(null); success('Shipment Updated', 'Shipment details have been saved.') },
    onError: (err) => toastError('Update failed', apiErrorMessage(err, 'Could not update the shipment.')),
  })
  const deliverMutation = useMutation({
    mutationFn: (d: DeliverShipmentFormData) => deliverShipment(id, d),
    onSuccess: async () => { await invalidate(); setPanel(null); success('Marked as Delivered', 'The received date has been recorded.') },
    onError: (err) => toastError('Could not mark as delivered', apiErrorMessage(err, 'Could not update the shipment.')),
  })
  const completeMutation = useMutation({
    mutationFn: () => completeShipment(id),
    onSuccess: async () => { setConfirmComplete(false); setBlockers([]); await invalidate(); success('Shipment Completed', 'The shipment is now completed.') },
    // The backend lists exactly what blocks completion (unpaid invoices, insurers not fully paid, missing documents).
    onError: (err) => {
      setConfirmComplete(false)
      const problems = parseCompletionProblems(apiErrorMessage(err, 'Could not complete the shipment.'))
      setBlockers(problems)
      toastError('Cannot complete shipment', problems.length > 1 ? `${problems.length} problems — see the list on this page.` : problems[0] ?? 'Could not complete the shipment.')
    },
  })
  const addInvoicesMutation = useMutation({
    mutationFn: (invoiceIds: string[]) => addShipmentInvoices(id, invoiceIds),
    onSuccess: async () => { await invalidate(); success('Invoices Added', 'The invoices were added to the shipment.') },
    onError: (err) => toastError('Could not add invoices', apiErrorMessage(err, 'Could not add the invoices.')),
  })
  const removeInvoiceMutation = useMutation({
    mutationFn: (invoiceId: string) => removeShipmentInvoice(id, invoiceId),
    onSuccess: async () => { setInvoiceToRemove(null); await invalidate(); success('Invoice Removed', 'The invoice is no longer part of the shipment.') },
    onError: (err) => { setInvoiceToRemove(null); toastError('Could not remove invoice', apiErrorMessage(err, 'Could not remove the invoice.')) },
  })
  const docDeleteMutation = useMutation({
    mutationFn: (documentId: string) => deleteShipmentDocument(id, documentId),
    onSuccess: async () => { setDocToDelete(null); await invalidate(); success('Document Deleted', 'The document has been removed.') },
    onError: (err) => { setDocToDelete(null); toastError('Delete failed', apiErrorMessage(err, 'Could not delete the document.')) },
  })

  if (isLoading) return <div className="page-container"><LoadingSkeleton /></div>
  if (isError || !shp) {
    return (
      <div className="page-container flex items-center justify-center min-h-[400px]">
        <ErrorState message="Failed to load shipment" description={apiErrorMessage(error, 'The shipment could not be loaded.')} onRetry={() => refetch()} />
      </div>
    )
  }

  const completed = shp.status === 'COMPLETED'
  const stepIndex = STEPS.indexOf(shp.status)

  return (
    <>
      <PageHeader
        title="Shipment"
        description={shp.invoices.length > 1 ? `${shp.invoices.length} invoices` : `Invoice ${shp.invoiceNumber}`}
        breadcrumbs={[{ label: 'Shipment', href: ROUTES.shipment.list }, { label: shp.invoiceNumber }]}
        actions={
          <>
            <Button variant="ghost" size="sm" icon={<ArrowLeft size={13} />} onClick={() => router.push(ROUTES.shipment.list)}>Back</Button>
            {canUpdate && !completed && (
              <Button variant="secondary" size="sm" icon={<Edit2 size={13} />} onClick={() => setPanel(panel === 'edit' ? null : 'edit')}>Edit</Button>
            )}
            {canUpdate && shp.status === 'SHIPPED' && (
              <Button variant="primary" size="sm" icon={<Truck size={13} />} onClick={() => setPanel(panel === 'deliver' ? null : 'deliver')}>Mark Delivered</Button>
            )}
            {canUpdate && shp.status === 'DELIVERED' && (
              <Button variant="primary" size="sm" icon={<CheckCircle2 size={13} />} onClick={() => setConfirmComplete(true)}>Complete Shipment</Button>
            )}
          </>
        }
      />

      <div className="page-container">
        <div className="space-y-6 max-w-4xl">
          {/* Status flow */}
          <ol className="flex flex-wrap items-center gap-2" aria-label="Shipment status">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium border ${i <= stepIndex ? 'bg-[#e8f3fb] text-[#123d6b] border-[#93c4e5]' : 'bg-white text-[#9aa3ad] border-[#d5e3ef]'}`}>
                  {i < stepIndex || completed ? <Check size={12} /> : null}
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </span>
                {i < STEPS.length - 1 && <span className="text-[#9aa3ad]">→</span>}
              </li>
            ))}
          </ol>

          {panel === 'edit' && !completed && (
            <section className="card">
              <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">Edit Shipment</h3></div>
              <div className="card-body">
                <EditForm shp={shp} saving={updateMutation.isPending} onCancel={() => setPanel(null)} onSubmit={(d) => updateMutation.mutate(d)} />
              </div>
            </section>
          )}
          {panel === 'deliver' && shp.status === 'SHIPPED' && (
            <section className="card">
              <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">Mark as Delivered</h3></div>
              <div className="card-body">
                <DeliverForm receiver={shp.receiver} saving={deliverMutation.isPending} onCancel={() => setPanel(null)} onSubmit={(d) => deliverMutation.mutate(d)} />
              </div>
            </section>
          )}

          <section className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-[#18273a]">Shipment Information</h3>
              <ShipmentStatusBadge status={shp.status} />
            </div>
            <div className="card-body">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Info label={shp.invoices.length > 1 ? 'Invoices' : 'Invoice'} wide={shp.invoices.length > 1}>
                  <ul className="space-y-1">
                    {shp.invoices.map((i) => (
                      <li key={i.id}>
                        <Link href={`/dashboard/invoice/${i.id}`} className="text-[#123d6b] hover:underline">{i.invoiceNumber}</Link>
                        {i.vesselName && <span className="ml-2 text-[11px] text-[#7a8fa3]">{i.vesselName}</span>}
                        {i.status && <span className="ml-2 text-[11px] text-[#7a8fa3]">({i.status.replace('_', ' ').toLowerCase()})</span>}
                      </li>
                    ))}
                  </ul>
                </Info>
                <Info label="Courier">{shp.courier ?? '—'}</Info>
                <Info label="Resi / Tracking Number"><span className="font-mono">{shp.trackingNumber ?? '—'}</span></Info>
                <Info label="Shipment Date">{shp.shipmentDate ? formatDate(shp.shipmentDate) : '—'}</Info>
                <Info label="Recipient Name">{shp.receiver ?? '—'}</Info>
                <Info label="Received Date">{shp.receivedDate ? formatDate(shp.receivedDate) : '—'}</Info>
                {shp.notes && <Info label="Notes" wide><span className="whitespace-pre-wrap">{shp.notes}</span></Info>}
              </dl>
            </div>
          </section>

          {blockers.length > 0 && (
            <section role="alert" className="card border-[#f0a0a0] bg-[#fdecea]">
              <div className="card-body flex items-start gap-2">
                <AlertTriangle size={14} className="text-[#8c1f1f] mt-0.5 flex-shrink-0" />
                <div className="text-[12px] text-[#8c1f1f]">
                  <p className="font-semibold">The shipment cannot be completed yet ({blockers.length} {blockers.length === 1 ? 'problem' : 'problems'})</p>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
                </div>
              </div>
            </section>
          )}

          <InvoicesSection
            shp={shp}
            canEdit={canUpdate && !completed}
            adding={addInvoicesMutation.isPending}
            onAdd={(ids) => addInvoicesMutation.mutate(ids)}
            onRemove={(i) => setInvoiceToRemove(i)}
          />

          <DocumentsSection
            shp={shp}
            canUpdate={canUpdate && !completed}
            onUploaded={invalidate}
            onDelete={(d) => setDocToDelete(d)}
            deleting={docDeleteMutation.isPending}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirmComplete}
        title="Complete this shipment?"
        message="Completion requires every invoice to be PAID, every insurer's outgoing payment to be FULLY_PAID and the required documents (RFI, CN/DN, Cover Note or Policy). If anything is missing, all problems are listed on this page."
        confirmLabel={completeMutation.isPending ? 'Completing…' : 'Complete'}
        variant="warning"
        onConfirm={() => completeMutation.mutate()}
        onCancel={() => setConfirmComplete(false)}
      />
      <ConfirmDialog
        open={!!invoiceToRemove}
        title="Remove this invoice from the shipment?"
        message={invoiceToRemove ? `${invoiceToRemove.invoiceNumber} will no longer be part of this shipment. A shipment must keep at least one invoice.` : ''}
        confirmLabel={removeInvoiceMutation.isPending ? 'Removing…' : 'Remove'}
        variant="danger"
        onConfirm={() => invoiceToRemove && removeInvoiceMutation.mutate(invoiceToRemove.id)}
        onCancel={() => setInvoiceToRemove(null)}
      />
      <ConfirmDialog
        open={!!docToDelete}
        title="Delete this document?"
        message={docToDelete ? `${docToDelete.fileName} will be removed from the shipment.` : ''}
        confirmLabel={docDeleteMutation.isPending ? 'Deleting…' : 'Delete'}
        variant="danger"
        onConfirm={() => docToDelete && docDeleteMutation.mutate(docToDelete.id)}
        onCancel={() => setDocToDelete(null)}
      />
    </>
  )
}

function Info({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">{label}</dt>
      <dd className="text-[13px] text-[#18273a] mt-1">{children}</dd>
    </div>
  )
}

function EditForm({ shp, saving, onSubmit, onCancel }: { shp: ShipmentDocument; saving: boolean; onSubmit: (d: ShipmentFormData) => void; onCancel: () => void }) {
  const { register, handleSubmit } = useForm<ShipmentFormData>({
    resolver: zodResolver(shipmentFormSchema),
    defaultValues: {
      courier: shp.courier ?? '', trackingNumber: shp.trackingNumber ?? '', shipmentDate: isoToDateInput(shp.shipmentDate),
      receiver: shp.receiver ?? '', notes: shp.notes ?? '',
    },
  })
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <FormField label="Courier"><Input {...register('courier')} /></FormField>
      <FormField label="Resi / Tracking Number"><Input {...register('trackingNumber')} /></FormField>
      <FormField label="Shipment Date"><Input type="date" {...register('shipmentDate')} /></FormField>
      <FormField label="Recipient Name"><Input {...register('receiver')} /></FormField>
      <FormField label="Notes" className="sm:col-span-2"><Textarea rows={3} {...register('notes')} /></FormField>
      <div className="sm:col-span-2 flex gap-2">
        <Button type="submit" size="sm" variant="primary" loading={saving}>Save Changes</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}

function DeliverForm({ receiver, saving, onSubmit, onCancel }: { receiver?: string; saving: boolean; onSubmit: (d: DeliverShipmentFormData) => void; onCancel: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm<DeliverShipmentFormData>({
    resolver: zodResolver(deliverShipmentSchema),
    defaultValues: { receivedDate: new Date().toISOString().slice(0, 10), receiver: receiver ?? '' },
  })
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <FormField label="Received Date" required error={errors.receivedDate?.message}><Input type="date" error={!!errors.receivedDate} {...register('receivedDate')} /></FormField>
      <FormField label="Recipient Name" hint="Optional; keeps the current recipient when empty"><Input {...register('receiver')} /></FormField>
      <div className="sm:col-span-2 flex gap-2">
        <Button type="submit" size="sm" variant="primary" loading={saving}>Confirm Delivery</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}

function InvoicesSection({ shp, canEdit, adding, onAdd, onRemove }: {
  shp: ShipmentDocument; canEdit: boolean; adding: boolean; onAdd: (ids: string[]) => void; onRemove: (i: ShipmentInvoiceRef) => void
}) {
  const [pick, setPick] = useState('')
  const { data: all } = useQuery({ queryKey: ['invoice-list', { picker: true }], queryFn: () => fetchInvoiceList({ limit: 100 }), enabled: canEdit })
  const linked = new Set(shp.invoices.map((i) => i.id))
  const options = (all?.items ?? []).filter((i) => !linked.has(i.id)).map((i) => ({ value: i.id, label: i.invoiceNumber }))

  return (
    <section className="card">
      <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">Invoices ({shp.invoices.length})</h3></div>
      <div className="card-body">
        <ul className="divide-y divide-[#edf1f5]">
          {shp.invoices.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-2 py-2">
              <div className="text-[13px]">
                <span className="font-mono">{i.invoiceNumber}</span>
                {i.vesselName && <span className="ml-2 text-[11px] text-[#7a8fa3]">{i.vesselName}</span>}
                {i.status && <span className={`ml-2 text-[11px] ${i.status === 'PAID' ? 'text-[#1a5c38]' : 'text-[#7a5000]'}`}>{i.status.replace('_', ' ').toLowerCase()}</span>}
              </div>
              {canEdit && shp.invoices.length > 1 && (
                <Button variant="ghost" size="sm" aria-label={`Remove ${i.invoiceNumber}`} onClick={() => onRemove(i)}><Trash2 size={14} className="text-red-500" /></Button>
              )}
            </li>
          ))}
        </ul>
        {canEdit && (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <div className="min-w-[220px]">
              <Select placeholder="Add an invoice…" value={pick} onChange={(e) => setPick(e.target.value)} options={options} />
            </div>
            <Button variant="secondary" size="sm" icon={<Plus size={13} />} loading={adding} disabled={!pick}
              onClick={() => { onAdd([pick]); setPick('') }}>Add Invoice</Button>
          </div>
        )}
      </div>
    </section>
  )
}

function DocumentsSection({ shp, canUpdate, onUploaded, onDelete, deleting }: {
  shp: ShipmentDocument; canUpdate: boolean; onUploaded: () => Promise<unknown>; onDelete: (d: ShipmentAttachment) => void; deleting: boolean
}) {
  const { success, error: toastError } = useToast()
  const [documentType, setDocumentType] = useState<ShipmentDocumentType | ''>('')
  const [typeError, setTypeError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const upload = useMutation({
    mutationFn: ({ type, file }: { type: ShipmentDocumentType; file: File }) => uploadShipmentDocument(shp.id, type, file),
    onSuccess: async () => { await onUploaded(); setDocumentType(''); success('Document Uploaded', 'The document has been added to the shipment.') },
    onError: (err) => toastError('Upload failed', apiErrorMessage(err, 'Could not upload the document.')),
  })

  const pick = (file: File | undefined) => {
    if (!file) return
    const parsed = shipmentDocumentSchema.safeParse({ documentType })
    if (!parsed.success) { setTypeError(parsed.error.issues[0].message); return }
    const err = shipmentFileError(file)
    setFileError(err)
    setTypeError(null)
    if (err) return
    upload.mutate({ type: parsed.data.documentType, file })
  }

  return (
    <section className="card">
      <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">Documents</h3></div>
      <div className="card-body">
        {canUpdate && (
          <div className="mb-4 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start">
            <FormField label="Document Type" required error={typeError ?? fileError ?? undefined} hint="Required: RFI, CN/DN and a Cover Note or Policy (PDF, image or Office file, max 50 MB)">
              <Select
                placeholder="Select document type" value={documentType} error={!!typeError}
                onChange={(e) => setDocumentType(e.target.value as ShipmentDocumentType | '')}
                options={SHIPMENT_DOCUMENT_TYPES.map((t) => ({ value: t, label: documentTypeLabel(t) }))}
              />
            </FormField>
            <div className="sm:pt-6">
              <Button variant="secondary" size="sm" icon={<Upload size={13} />} loading={upload.isPending} onClick={() => fileRef.current?.click()}>Upload File</Button>
              <input ref={fileRef} type="file" accept={SHIPMENT_FILE_ACCEPT} className="hidden"
                onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
            </div>
          </div>
        )}
        <Checklist shp={shp} />
        {shp.documents.length === 0 ? (
          <p className="text-center text-[12px] text-[#7a8fa3] py-6">No documents uploaded yet.</p>
        ) : (
          <ul className="divide-y divide-[#edf1f5]">
            {shp.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#18273a] break-all">{d.fileName}</p>
                  <p className="text-[11px] text-[#7a8fa3]">{documentTypeLabel(d.documentType)} · {formatDateShort(d.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {d.url && <a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] text-[#123d6b] hover:underline"><ExternalLink size={13} />Open</a>}
                  {canUpdate && <Button variant="ghost" size="sm" aria-label={`Delete ${d.fileName}`} disabled={deleting} onClick={() => onDelete(d)}><Trash2 size={14} className="text-red-500" /></Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/** Required-document checklist from the backend (RFI, CN/DN, and Cover Note OR Policy). */
function Checklist({ shp }: { shp: ShipmentDocument }) {
  const missing = missingRequirements(shp.checklist)
  const rows = shp.checklist.filter((r) => r.required)
  if (rows.length === 0) return null
  return (
    <div className="mb-4 rounded border border-[#d5e3ef] p-3" aria-label="Required documents checklist">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-2">Required documents</p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {rows.map((r) => (
          <li key={r.documentType} className="flex items-center gap-2 text-[12px]">
            {r.satisfied ? <CheckCircle2 size={13} className="text-[#1a5c38]" /> : <Circle size={13} className="text-[#9aa3ad]" />}
            <span className={r.satisfied ? 'text-[#18273a]' : 'text-[#7a5000]'}>{documentTypeLabel(r.documentType)}</span>
            {r.alternatives.length > 0 && <span className="text-[11px] text-[#7a8fa3]">or {r.alternatives.map(documentTypeLabel).join(', ')}</span>}
            {r.uploaded && <span className="text-[11px] text-[#1a5c38]">uploaded</span>}
          </li>
        ))}
      </ul>
      <p className={`text-[11px] mt-2 ${missing.length === 0 ? 'text-[#1a5c38]' : 'text-[#7a5000]'}`}>
        {missing.length === 0 ? 'All required documents are uploaded.' : `Still missing: ${missing.join('; ')}`}
      </p>
    </div>
  )
}
