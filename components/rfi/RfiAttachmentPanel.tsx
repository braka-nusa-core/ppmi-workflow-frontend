'use client'

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Upload, FileText, File, Trash2, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/lib/format'
import { useToast } from '@/context/ToastContext'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { uploadRfiDocument, deleteRfiDocument } from '@/lib/api/rfi'
import { ConfirmModal } from '@/components/modal/BaseModal'
import { useModal } from '@/hooks/useModal'
import type { RfiDocument, RfiDocumentType } from '@/types/rfi'

const ACCEPTED = '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png'
const MAX_SIZE_MB = 10

const DOCUMENT_TYPE_OPTIONS: { value: RfiDocumentType; label: string; required: boolean }[] = [
  { value: 'POLICY_DOCUMENT',    label: 'Policy Document', required: true },
  { value: 'SIGNED_QS',          label: 'Signed Quotation Slip', required: true },
  { value: 'CN_DN',              label: 'Credit/Debit Note', required: true },
  { value: 'RENEWAL_ATTACHMENT', label: 'Renewal Attachment', required: false },
  { value: 'OTHER',              label: 'Other Document', required: false },
]

function formatFileSize(bytes: number): string {
  if (bytes < 1024)        return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getFileIcon(filename: string) {
  const ext = filename.split('.').pop()?.toLowerCase()
  if (ext === 'pdf')                        return { icon: FileText, color: 'text-[#8c1f1f]', bg: 'bg-[#fdecea]' }
  if (['doc', 'docx'].includes(ext ?? ''))  return { icon: FileText, color: 'text-[#123d6b]', bg: 'bg-[#e8f3fb]' }
  if (['xls', 'xlsx'].includes(ext ?? ''))  return { icon: FileText, color: 'text-[#1a5c38]', bg: 'bg-[#eaf6f0]' }
  return { icon: File, color: 'text-[#3a5068]', bg: 'bg-[#f0f4f7]' }
}

interface RfiAttachmentPanelProps {
  rfiId:     string
  documents: RfiDocument[]
  canEdit:   boolean
}

export function RfiAttachmentPanel({ rfiId, documents, canEdit }: RfiAttachmentPanelProps) {
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()
  const [isDragging, setDragging] = useState(false)
  const [selectedType, setSelectedType] = useState<RfiDocumentType>('POLICY_DOCUMENT')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const deleteModal = useModal<RfiDocument>()

  // One file per type (except "Other"): an uploaded type is locked until its file is deleted.
  const uploaded = new Set(documents.map((d) => d.documentType))
  const isLocked = (type: RfiDocumentType) => type !== 'OTHER' && uploaded.has(type)
  const nextType = DOCUMENT_TYPE_OPTIONS.find((o) => !isLocked(o.value))!.value
  const locked = isLocked(selectedType)

  useEffect(() => {
    if (locked) setSelectedType(nextType)
  }, [locked, nextType])

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['rfi-detail', rfiId] })
    queryClient.invalidateQueries({ queryKey: ['rfi-list'] })
  }

  const uploadMutation = useMutation({
    mutationFn: ({ file, documentType }: { file: File; documentType: RfiDocumentType }) =>
      uploadRfiDocument(rfiId, file, documentType),
    onSuccess: () => {
      invalidate()
      success('File Uploaded', 'The document has been uploaded.')
    },
    onError: (err) => toastError('Upload failed', apiErrorMessage(err, 'Could not upload the file.')),
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteRfiDocument(rfiId, deleteModal.data!.id),
    onSuccess: () => {
      invalidate()
      success('Document Removed', 'The file has been removed.')
      deleteModal.close()
    },
    onError: () => toastError('Remove failed', 'Could not remove the file. Please try again.'),
  })

  const addFiles = (incoming: FileList | null) => {
    if (!incoming || locked || uploadMutation.isPending) return
    const files = Array.from(incoming).slice(0, selectedType === 'OTHER' ? undefined : 1)
    for (const file of files) {
      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        toastError('File too large', `${file.name} is larger than ${MAX_SIZE_MB}MB.`)
        continue
      }
      uploadMutation.mutate({ file, documentType: selectedType })
    }
    // Lets the same file be picked again after it is deleted.
    if (inputRef.current) inputRef.current.value = ''
  }

  const selectedLabel = DOCUMENT_TYPE_OPTIONS.find((opt) => opt.value === selectedType)?.label || selectedType

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="text-[13px] font-semibold text-[#18273a]">Documents</h3>
      </div>

      <div className="px-4 pt-3">
        {canEdit && (
          <div className="space-y-3 mb-4">
            <div className="relative">
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#b5cede] bg-white hover:border-[#7a8fa3] text-[12px] text-[#3a5068]"
              >
                <span>{selectedLabel}</span>
                <ChevronDown size={14} className={cn('transition-transform', dropdownOpen && 'rotate-180')} />
              </button>
              {dropdownOpen && (
                <div className="absolute z-10 top-full mt-1 w-full bg-white border border-[#b5cede] rounded-lg shadow-md">
                  {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isLocked(opt.value)}
                      onClick={() => {
                        setSelectedType(opt.value)
                        setDropdownOpen(false)
                      }}
                      className={cn(
                        'w-full text-left px-3 py-2 text-[12px] hover:bg-[#f0f4f7] border-b border-[#f0f4f7] last:border-0',
                        'disabled:cursor-not-allowed disabled:bg-[#f7f9fb] disabled:text-[#9aa3ad]',
                        selectedType === opt.value && 'bg-[#e8f3fb] text-[#123d6b] font-medium'
                      )}
                    >
                      <span className="flex items-center justify-between">
                        <span>{opt.label}</span>
                        {uploaded.has(opt.value)
                          ? <span className="text-[10px] text-[#1a5c38]">Uploaded ✓</span>
                          : opt.required && <span className="text-[10px] text-[#9b2020]">Required</span>}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files) }}
              onClick={() => inputRef.current?.click()}
              className={cn(
                'flex flex-col items-center justify-center gap-2 py-6 rounded-lg border-2 border-dashed cursor-pointer transition-colors duration-150',
                isDragging
                  ? 'border-[#123d6b] bg-[#e8f3fb]'
                  : 'border-[#b5cede] bg-[#f7f9fb] hover:border-[#7a8fa3] hover:bg-[#f0f4f7]'
              )}
            >
              <Upload size={18} className={isDragging ? 'text-[#123d6b]' : 'text-[#7a8fa3]'} />
              <p className="text-[12px] text-[#3a5068] font-medium">
                {uploadMutation.isPending ? 'Uploading…' : <>Drop {selectedLabel} here or <span className="text-[#123d6b] underline">browse</span></>}
              </p>
              <p className="text-[11px] text-[#9aa3ad]">PDF, Word, Excel, Images — max {MAX_SIZE_MB}MB each</p>
              <input
                ref={inputRef} type="file" multiple={selectedType === 'OTHER'} accept={ACCEPTED} className="hidden"
                onChange={(e) => addFiles(e.target.files)}
              />
            </div>
          </div>
        )}
      </div>

      <ul className="px-4 py-2">
        {documents.length === 0 && (
          <li className="text-center text-[12px] text-[#7a8fa3] py-4">No documents uploaded yet.</li>
        )}
        {documents.map((doc) => {
          const { icon: Icon, color, bg } = getFileIcon(doc.fileName)
          const docType = DOCUMENT_TYPE_OPTIONS.find((opt) => opt.value === doc.documentType)
          return (
            <li key={doc.id} className="flex items-center gap-2.5 py-2 border-b border-[#f0f4f7] last:border-0">
              <div className={cn('flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0', bg)}>
                <Icon size={14} className={color} strokeWidth={1.7} />
              </div>
              <div className="flex-1 min-w-0">
                <a href={doc.url} target="_blank" rel="noreferrer" className="text-[12px] font-medium text-[#123d6b] hover:underline truncate block">
                  {doc.fileName}
                </a>
                <p className="text-[10px] text-[#9aa3ad]">
                  {docType?.label} · {doc.fileSize ? `${formatFileSize(doc.fileSize)} · ` : ''}{formatDateTime(doc.createdAt)}
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  className="p-1 rounded hover:bg-[#fdf2e8] text-[#7a8fa3] hover:text-[#9b2020] flex-shrink-0"
                  onClick={() => deleteModal.open(doc)}
                  aria-label="Delete document"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <ConfirmModal
        open={deleteModal.isOpen}
        onClose={deleteModal.close}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete Document"
        description={`Delete ${deleteModal.data?.fileName}? This action cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  )
}
