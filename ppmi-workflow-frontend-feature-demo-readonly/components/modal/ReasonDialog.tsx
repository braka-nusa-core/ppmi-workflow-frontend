'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { BaseModal, ModalHeader, ModalBody, ModalFooter } from './BaseModal'

interface ReasonDialogProps {
  open: boolean
  onClose: () => void
  /** Called with the trimmed, non-empty reason. */
  onSubmit: (reason: string) => void
  title: string
  description?: string
  label?: string
  submitLabel?: string
  variant?: 'primary' | 'danger'
  loading?: boolean
  /** Server-side error of the last attempt, shown inline. */
  error?: string | null
  maxLength?: number
}

/** Dialog that requires a written reason/notes before the action (replaces window.prompt). */
export function ReasonDialog({
  open, onClose, onSubmit, title, description, label = 'Reason', submitLabel = 'Submit',
  variant = 'primary', loading, error, maxLength = 2000,
}: ReasonDialogProps) {
  const [value, setValue] = useState('')
  useEffect(() => { if (open) setValue('') }, [open])
  const trimmed = value.trim()

  return (
    <BaseModal open={open} onClose={onClose} size="sm">
      <ModalHeader title={title} onClose={onClose} />
      <ModalBody>
        {description && <p className="text-[12px] text-[#7a8fa3] mb-3">{description}</p>}
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1" htmlFor="reason-dialog-input">
          {label} <span className="text-[#8c1f1f]">*</span>
        </label>
        <textarea
          id="reason-dialog-input"
          value={value}
          maxLength={maxLength}
          rows={4}
          onChange={(e) => setValue(e.target.value)}
          className="w-full rounded border border-[#d5e3ef] px-3 py-2 text-[13px] text-[#18273a] focus:outline-none focus:ring-2 focus:ring-[#123d6b]"
        />
        {error && <p role="alert" className="text-[12px] text-[#8c1f1f] mt-2">{error}</p>}
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>Cancel</Button>
        <Button
          variant={variant === 'danger' ? 'danger' : 'primary'} size="sm" loading={loading}
          disabled={trimmed.length === 0} onClick={() => onSubmit(trimmed)}
        >
          {submitLabel}
        </Button>
      </ModalFooter>
    </BaseModal>
  )
}
