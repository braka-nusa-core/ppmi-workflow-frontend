'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Check, CheckCircle2, Edit2, ExternalLink, Trash2, Truck, Upload } from 'lucide-react'
import {
  fetchShipmentDetail, updateShipment, deliverShipment, completeShipment,
  uploadShipmentDocument, deleteShipmentDocument,
} from '@/lib/api/shipment'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { isoToDateInput } from '@/lib/adapters/shipment'
import {
  shipmentFormSchema, deliverShipmentSchema, shipmentDocumentSchema, shipmentFileError, SHIPMENT_FILE_ACCEPT,
  type ShipmentFormData, type DeliverShipmentFormData,
} from '@/lib/validations/shipment'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Input, Textarea } from '@/components/ui/Input'
import { FormField } from '@/components/form/FormField'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ShipmentStatusBadge } from './ShipmentStatusBadge'
import { useShipmentPermissions } from '@/hooks/useShipmentPermissions'
import { useToast } from '@/context/ToastContext'
import { formatDate, formatDateShort } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import type { ShipmentAttachment, ShipmentDocument } from '@/types/shipment'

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
    onSuccess: async () => { setConfirmComplete(false); await invalidate(); success('Shipment Completed', 'The shipment is now completed.') },
    // The backend lists exactly what blocks completion (unpaid invoice, underwriters not fully paid).
    onError: (err) => { setConfirmComplete(false); toastError('Cannot complete shipment', apiErrorMessage(err, 'Could not complete the shipment.')) },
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
        description={`Invoice ${shp.invoiceNumber}`}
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
                <Info label="Invoice">
                  <Link href={`/dashboard/invoice/${shp.invoiceId}`} className="text-[#123d6b] hover:underline">{shp.invoiceNumber}</Link>
                  {shp.invoiceStatus && <span className="ml-2 text-[11px] text-[#7a8fa3]">({shp.invoiceStatus.replace('_', ' ').toLowerCase()})</span>}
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

          <DocumentsSection
            shp={shp}
            canUpdate={canUpdate}
            onUploaded={invalidate}
            onDelete={(d) => setDocToDelete(d)}
            deleting={docDeleteMutation.isPending}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirmComplete}
        title="Complete this shipment?"
        message="Completion requires the invoice to be fully paid and every insurance participant to be fully paid. The backend checks this and will list anything that is missing."
        confirmLabel={completeMutation.isPending ? 'Completing…' : 'Complete'}
        variant="warning"
        onConfirm={() => completeMutation.mutate()}
        onCancel={() => setConfirmComplete(false)}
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

function DocumentsSection({ shp, canUpdate, onUploaded, onDelete, deleting }: {
  shp: ShipmentDocument; canUpdate: boolean; onUploaded: () => Promise<unknown>; onDelete: (d: ShipmentAttachment) => void; deleting: boolean
}) {
  const { success, error: toastError } = useToast()
  const [documentType, setDocumentType] = useState('')
  const [typeError, setTypeError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const upload = useMutation({
    mutationFn: ({ type, file }: { type: string; file: File }) => uploadShipmentDocument(shp.id, type, file),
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
            <FormField label="Document Type" required error={typeError ?? fileError ?? undefined} hint="Free text, e.g. Policy, Cover Note, Receipt (PDF, image or Office file, max 50 MB)">
              <Input value={documentType} onChange={(e) => setDocumentType(e.target.value)} error={!!typeError} />
            </FormField>
            <div className="sm:pt-6">
              <Button variant="secondary" size="sm" icon={<Upload size={13} />} loading={upload.isPending} onClick={() => fileRef.current?.click()}>Upload File</Button>
              <input ref={fileRef} type="file" accept={SHIPMENT_FILE_ACCEPT} className="hidden"
                onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
            </div>
          </div>
        )}
        {shp.documents.length === 0 ? (
          <p className="text-center text-[12px] text-[#7a8fa3] py-6">No documents uploaded yet.</p>
        ) : (
          <ul className="divide-y divide-[#edf1f5]">
            {shp.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#18273a] break-all">{d.fileName}</p>
                  <p className="text-[11px] text-[#7a8fa3]">{d.documentType} · {formatDateShort(d.createdAt)}</p>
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
