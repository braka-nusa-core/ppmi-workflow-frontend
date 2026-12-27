'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/context/ToastContext'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { deleteVoucherAttachment, uploadVoucherAttachment } from '@/lib/api/voucher'

interface Attachment { id: string; fileName: string; url: string }

interface Props {
  voucherId: string
  documents: Attachment[]
  canUpload: boolean
  /** The backend only allows removal while the voucher is DRAFT or REJECTED. */
  canRemove: boolean
}

export function VoucherAttachments({ voucherId, documents, canUpload, canRemove }: Props) {
  const qc = useQueryClient()
  const { success, error } = useToast()
  const refresh = () => qc.invalidateQueries({ queryKey: ['voucher-detail', voucherId] })

  const upload = useMutation({
    mutationFn: (file: File) => uploadVoucherAttachment(voucherId, file),
    onSuccess: () => { refresh(); success('File Attached', 'The attachment was saved.') },
    onError: (e) => error('Upload failed', apiErrorMessage(e, 'Could not upload the file.')),
  })
  const remove = useMutation({
    mutationFn: (documentId: string) => deleteVoucherAttachment(voucherId, documentId),
    onSuccess: refresh,
    onError: (e) => error('Remove failed', apiErrorMessage(e, 'Could not remove the file.')),
  })

  return (
    <div className="card">
      <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">Attachments</h3></div>
      <div className="px-4 py-3 text-[13px] space-y-2">
        {documents.length === 0 && <p className="text-[#7a8fa3]">No receipt or transfer slip attached yet.</p>}
        {documents.map((d) => (
          <div key={d.id} className="flex items-center justify-between gap-3">
            <a href={d.url} target="_blank" rel="noopener noreferrer" className="underline text-[#123d6b] truncate">{d.fileName}</a>
            {canRemove && (
              <button type="button" className="text-[12px] text-[#9b2020]" disabled={remove.isPending}
                onClick={() => { if (window.confirm(`Remove ${d.fileName}?`)) remove.mutate(d.id) }}>
                Remove
              </button>
            )}
          </div>
        ))}
        {canUpload && (
          <label className="block">
            <span className="block text-[12px] text-[#7a8fa3] mb-1">{upload.isPending ? 'Uploading…' : 'Attach a PDF or image'}</span>
            <input type="file" accept="application/pdf,image/*" disabled={upload.isPending}
              onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = '' }} />
          </label>
        )}
      </div>
    </div>
  )
}
