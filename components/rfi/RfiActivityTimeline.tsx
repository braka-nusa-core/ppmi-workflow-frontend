import { FilePlus, CheckSquare, Paperclip, Send, CheckCircle } from 'lucide-react'
import { formatDateTime } from '@/lib/format'

// Backend activity events — not exposed via separate endpoint
// History is logged internally but not returned in RFI detail
// Timeline section removed from detail UI — no backend support

export function RfiActivityTimeline() {
  return (
    <div className="card">
      <div className="card-header">
        <h3 className="text-[13px] font-semibold text-[#18273a]">Activity Timeline</h3>
      </div>
      <div className="px-4 py-3">
        <p className="text-[12px] text-[#7a8fa3] py-4 text-center">Activity tracking is managed internally and not exposed via the API.</p>
      </div>
    </div>
  )
}
