'use client'

import { CheckSquare, Square } from 'lucide-react'
import type { RfiChecklistItem } from '@/types/rfi'

interface RfiChecklistPanelProps {
  checklist: RfiChecklistItem[]
}

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  POLICY_DOCUMENT:      'Policy Document',
  SIGNED_QS:            'Signed Quotation Slip',
  CN_DN:                'Credit/Debit Note',
  RENEWAL_ATTACHMENT:   'Renewal Attachment',
  OTHER:                'Other Document',
}

export function RfiChecklistPanel({ checklist }: RfiChecklistPanelProps) {
  const requiredIncomplete = checklist.filter((c) => c.required && !c.uploaded)

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="text-[13px] font-semibold text-[#18273a]">Document Checklist</h3>
        <p className="text-[11px] text-[#7a8fa3] mt-0.5">Required documents for RFI submission</p>
      </div>
      <ul className="px-4 py-2">
        {checklist.map((item) => (
          <li key={item.documentType} className="flex items-center gap-2.5 py-2 border-b border-[#f0f4f7] last:border-0">
            <div className="flex-shrink-0">
              {item.uploaded
                ? <CheckSquare size={16} className="text-[#1a6b3a]" strokeWidth={1.8} />
                : <Square size={16} className="text-[#b5cede]" strokeWidth={1.8} />}
            </div>
            <span className={item.uploaded ? 'text-[13px] text-[#18273a]' : 'text-[13px] text-[#3a5068]'}>
              {DOCUMENT_TYPE_LABELS[item.documentType] ?? item.documentType}
            </span>
            {item.required && (
              <span className="text-[10px] text-[#9b2020] ml-auto">Required</span>
            )}
          </li>
        ))}
      </ul>

      {requiredIncomplete.length > 0 && (
        <div className="px-4 py-2.5 mx-4 mb-3 rounded-lg text-[11px] text-[#7a3800]" style={{ background: '#fdf2e8', border: '1px solid #f0b87a' }}>
          {requiredIncomplete.length} required document{requiredIncomplete.length > 1 ? 's' : ''} not uploaded yet
        </div>
      )}
    </div>
  )
}
