'use client'

import { X, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { BaseModal, ModalHeader, ModalBody, ModalFooter } from './BaseModal'

interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
  variant?: 'danger' | 'warning' | 'primary'
  loading?: boolean
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'primary',
  loading,
}: ConfirmDialogProps) {
  const variantStyles = {
    danger: 'bg-[#d93025] hover:bg-[#b71c1c] text-white',
    warning: 'bg-[#f59e0b] hover:bg-[#d97706] text-white',
    primary: 'bg-[#123d6b] hover:bg-[#0d2d4e] text-white',
  }

  return (
    <BaseModal open={open} onClose={onClose} size="sm">
      <ModalHeader title={title} onClose={onClose} />
      <ModalBody>
        <div className="flex items-start gap-3">
          {variant !== 'primary' && (
            <div className={`flex items-center justify-center w-10 h-10 rounded-full flex-shrink-0 ${
              variant === 'danger' ? 'bg-[#fee]' : 'bg-[#fef3c7]'
            }`}>
              <AlertTriangle size={20} className={variant === 'danger' ? 'text-[#d93025]' : 'text-[#f59e0b]'} />
            </div>
          )}
          <p className="text-[13px] text-[#18273a] leading-relaxed">{message}</p>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          className={variantStyles[variant]}
          loading={loading}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </ModalFooter>
    </BaseModal>
  )
}
