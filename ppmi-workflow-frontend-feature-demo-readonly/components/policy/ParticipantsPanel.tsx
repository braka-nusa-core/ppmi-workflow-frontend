'use client'

// Leader & Member placement.
//
// The backend (PUT quotations/:id/placement) takes the WHOLE participant set at once and only accepts a complete one:
// exactly one LEADER, each company once, shares > 0, total exactly 100.00. So placement is edited as one draft —
// not leader / member one by one — and saved with a single PUT. The panel is only editable once the policy has been
// Correction (meeting 18 Nov 2026): leader/member and shares are decided FIRST, so the same panel is also
// used on an INSURANCE_APPROVED quotation (no policy yet — see QuotationPlacementPanel) and stays editable on a
// POLICY_ISSUED policy until the placement is completed. Validation is run before anything is sent to the API.

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Plus, Trash2, ShieldCheck, CheckCircle2, AlertTriangle, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/context/ToastContext'
import { useInsuranceCompanies } from '@/hooks/useInsuranceCompanies'
import { replacePlacement, validatePlacement } from '@/lib/api/policy'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { placementIssues, placementTotal, type PlacementDraftRow } from '@/lib/validations/policy'
import type { ParticipantRole, PolicyParticipant, ValidatePlacementResult } from '@/types/policy'

interface ParticipantsPanelProps {
  quotationId:  string
  participants: PolicyParticipant[]
  totalShare:   number
  /** The backend accepts a placement PUT while the quotation is INSURANCE_APPROVED or its policy POLICY_ISSUED (not yet completed). */
  open:         boolean
  /** policy:create — the permission PUT /quotations/:id/placement requires. */
  canEdit:      boolean
  /** Present once a policy exists; enables "Validate Placement" (GET /policies/:id → isComplete). */
  policyId?:    string
  /** Called after a successful save so the caller can refresh its queries. */
  onSaved:      () => void
}

interface DraftRow { key: string; insuranceCompanyId: string; role: ParticipantRole; share: string }

let seq = 0
const newKey = () => `row-${++seq}`

const toDraft = (participants: PolicyParticipant[]): DraftRow[] =>
  participants.length
    ? participants.map((p) => ({ key: newKey(), insuranceCompanyId: p.insuranceCompanyId, role: p.role, share: String(p.sharePercentage) }))
    : [{ key: newKey(), insuranceCompanyId: '', role: 'leader', share: '' }]

const asRows = (rows: DraftRow[]): PlacementDraftRow[] =>
  rows.map((r) => ({ insuranceCompanyId: r.insuranceCompanyId, role: r.role, sharePercentage: r.share.trim() === '' ? undefined : Number(r.share) }))

export function ParticipantsPanel({ quotationId, participants, totalShare, open, canEdit, policyId, onSaved }: ParticipantsPanelProps) {
  const { success, error: toastError } = useToast()

  const [editing, setEditing] = useState(false)
  const [rows, setRows] = useState<DraftRow[]>([])
  const [validation, setValidation] = useState<ValidatePlacementResult | null>(null)

  const companiesQ = useInsuranceCompanies(editing)

  const canModify = canEdit && open

  const saveMutation = useMutation({
    mutationFn: () => {
      // Same rules as the backend (replacePlacementSchema) — nothing invalid is ever sent.
      const issues = placementIssues(asRows(rows))
      if (issues.length > 0) return Promise.reject(new Error(issues[0]))
      return replacePlacement(quotationId, rows.map((r) => ({
        insuranceCompanyId: r.insuranceCompanyId, role: r.role, sharePercentage: Number(r.share),
      })))
    },
    onSuccess: () => {
      onSaved()
      success('Placement Saved', 'The leader and members have been saved.')
      setEditing(false); setValidation(null)
    },
    onError: (err) => toastError('Save failed', apiErrorMessage(err, 'Could not save the placement. Please try again.')),
  })

  const validateMutation = useMutation({
    mutationFn: () => validatePlacement(policyId as string),
    onSuccess: (result) => setValidation(result),
    onError: (err) => toastError('Validation failed', apiErrorMessage(err, 'Could not validate the placement. Please try again.')),
  })

  const startEdit = () => { setRows(toDraft(participants)); setValidation(null); setEditing(true) }
  const patch = (key: string, p: Partial<DraftRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)))
  const draftIssues = editing ? placementIssues(asRows(rows)) : []
  const draftTotal  = editing ? placementTotal(asRows(rows)) : 0

  const companyOptions = (current: string) =>
    (companiesQ.data ?? []).filter((c) => c.id === current || !rows.some((r) => r.insuranceCompanyId === c.id))

  const shownTotal = editing ? draftTotal : totalShare

  return (
    <div className="card" data-testid="placement-panel">
      <div className="card-header flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-[#18273a]">Leader &amp; Member Placement</h3>
        <div className="flex items-center gap-2">
          {canModify && !editing && (
            <Button variant="secondary" size="sm" icon={<Pencil size={12} />} onClick={startEdit}>
              Edit Placement
            </Button>
          )}
          {editing && (
            <Button variant="secondary" size="sm" icon={<Plus size={12} />} onClick={() => setRows((rs) => [...rs, { key: newKey(), insuranceCompanyId: '', role: 'member', share: '' }])}>
              Add Participant
            </Button>
          )}
        </div>
      </div>

      <div className="data-table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 130 }}>Role</th>
              <th>Insurance Company</th>
              <th style={{ width: 130 }}>Share</th>
              <th style={{ width: 50 }}></th>
            </tr>
          </thead>
          <tbody>
            {!editing && participants.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-[12px] text-[#7a8fa3] py-6">
                  {canModify ? 'No leader or members yet. Use Edit Placement to add them.' : 'No leader or members added yet.'}
                </td>
              </tr>
            )}

            {!editing && participants.map((p) => (
              <tr key={p.id}>
                <td>
                  <span className={
                    p.role === 'leader'
                      ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border bg-[#e8f3fb] text-[#123d6b] border-[#93c4e5]'
                      : 'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border bg-[#f7f9fb] text-[#3a5068] border-[#b5cede]'
                  }>
                    {p.role === 'leader' && <ShieldCheck size={10} />}
                    {p.role}
                  </span>
                </td>
                <td><span className="text-[13px] text-[#18273a]">{p.insuranceCompanyName ?? p.insuranceCompanyId}</span></td>
                <td><span className="text-[13px] font-mono font-medium text-[#3a5068]">{p.sharePercentage}%</span></td>
                <td></td>
              </tr>
            ))}

            {editing && rows.map((r, i) => (
              <tr key={r.key}>
                <td>
                  <select
                    aria-label={`Role row ${i + 1}`} className="form-input w-full" value={r.role}
                    onChange={(e) => patch(r.key, { role: e.target.value as ParticipantRole })}
                  >
                    <option value="leader">Leader</option>
                    <option value="member">Member</option>
                  </select>
                </td>
                <td>
                  <select
                    aria-label={`Insurance company row ${i + 1}`} className="form-input w-full" value={r.insuranceCompanyId}
                    onChange={(e) => patch(r.key, { insuranceCompanyId: e.target.value })}
                  >
                    <option value="">{companiesQ.isLoading ? 'Loading companies…' : 'Select insurance company'}</option>
                    {companyOptions(r.insuranceCompanyId).map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
                  </select>
                </td>
                <td>
                  <input
                    aria-label={`Share row ${i + 1}`} type="number" step="0.01" min={0} max={100} className="form-input w-full"
                    value={r.share} onChange={(e) => patch(r.key, { share: e.target.value })}
                  />
                </td>
                <td>
                  <button
                    type="button" aria-label={`Remove row ${i + 1}`}
                    className="p-1 rounded hover:bg-[#fdf2e8] text-[#7a8fa3] hover:text-[#9b2020]"
                    onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                  >
                    <Trash2 size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {companiesQ.isError && editing && (
        <p role="alert" className="mx-4 mb-2 text-[11px] text-[#8c1f1f]">The insurance companies could not be loaded.</p>
      )}

      {/* Running total */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-[#edf1f5]">
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-[#7a8fa3]">Total Share:</span>
          <span data-testid="placement-total" className={shownTotal === 100 ? 'text-[13px] font-mono font-semibold text-[#1a6b3a]' : 'text-[13px] font-mono font-semibold text-[#9b2020]'}>
            {shownTotal}%
          </span>
        </div>
        <div className="flex items-center gap-2">
          {editing ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => { setEditing(false); setRows([]) }}>Cancel</Button>
              <Button variant="primary" size="sm" loading={saveMutation.isPending} disabled={draftIssues.length > 0} onClick={() => saveMutation.mutate()}>
                Save Placement
              </Button>
            </>
          ) : (
            canEdit && policyId && (
              <Button variant="secondary" size="sm" loading={validateMutation.isPending} onClick={() => validateMutation.mutate()}>
                Validate Placement
              </Button>
            )
          )}
        </div>
      </div>

      {editing && draftIssues.length > 0 && (
        <ul role="alert" data-testid="placement-issues" className="mx-4 mb-4 list-disc pl-5 text-[12px] text-[#7a3800]">
          {draftIssues.map((i) => <li key={i}>{i}</li>)}
        </ul>
      )}

      {!editing && validation && (
        <div
          className="flex items-start gap-2.5 px-4 py-3 mx-4 mb-4 rounded-lg"
          style={validation.valid ? { background: '#eaf6f0', border: '1px solid #96d6b4' } : { background: '#fdf2e8', border: '1px solid #f0b87a' }}
        >
          {validation.valid
            ? <CheckCircle2 size={14} className="text-[#1a6b3a] flex-shrink-0 mt-0.5" />
            : <AlertTriangle size={14} className="text-[#7a3800] flex-shrink-0 mt-0.5" />}
          <p className={validation.valid ? 'text-[12px] text-[#1a5c38]' : 'text-[12px] text-[#7a3800]'}>
            {validation.message ?? (validation.valid
              ? `Total share is ${validation.totalShare}% — placement is valid.`
              : `Total share is ${validation.totalShare}% — must equal 100%.`)}
          </p>
        </div>
      )}
    </div>
  )
}
