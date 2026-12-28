// Voucher helpers — request building and rule checks mirrored from vouchers.service.ts (UX only; the backend is authoritative).
import { toMoneyString } from '@/lib/money'
import type { VoucherFilters, VoucherPayload, VoucherType, VoucherStatus, VoucherDocument } from '@/types/voucher'

export function dateToISO(d: string | undefined | null): string | undefined {
  if (!d) return undefined
  return d.includes('T') ? d : `${d}T00:00:00.000Z`
}

export function requireNotes(notes: string): string {
  const n = notes.trim()
  if (!n) throw new Error('Notes are required')
  return n
}

export function buildVoucherQuery(f: VoucherFilters): Record<string, string | number> {
  const p: Record<string, string | number> = {}
  if (f.type) p.type = f.type
  if (f.status) p.status = f.status
  if (f.currency) p.currency = f.currency
  if (f.q?.trim()) p.q = f.q.trim()
  if (f.voucherDateFrom) p.voucherDateFrom = f.voucherDateFrom
  if (f.voucherDateTo) p.voucherDateTo = f.voucherDateTo
  if (f.dueDateFrom) p.dueDateFrom = f.dueDateFrom
  if (f.dueDateTo) p.dueDateTo = f.dueDateTo
  if (f.invoiceId) p.invoiceId = f.invoiceId
  if (f.outgoingPaymentId) p.outgoingPaymentId = f.outgoingPaymentId
  if (f.page) p.page = f.page
  if (f.limit) p.limit = f.limit
  return p
}

/** Links each type may carry (backend LINKS_BY_TYPE) — any other link field is rejected by the backend. */
export const LINKS_BY_TYPE: Record<VoucherType, ('invoiceId' | 'incomingPaymentId' | 'outgoingPaymentId' | 'outgoingInstallmentId')[]> = {
  PREMIUM_INSURED: ['invoiceId', 'incomingPaymentId'],
  PREMIUM_INSURANCE: ['outgoingPaymentId', 'outgoingInstallmentId'],
  GENERAL: [],
  OPERATIONAL: [],
  PETTY_CASH: [],
}

/** Types outside the premium flow: typed by hand, and marked as paid once approved. */
export const OFFICE_TYPES: readonly VoucherType[] = ['GENERAL', 'OPERATIONAL', 'PETTY_CASH']

export interface VoucherFormValues {
  type: VoucherType | ''
  voucherNumber: string
  voucherDate: string
  dueDate: string
  currency: 'IDR' | 'USD' | ''
  amount: string
  description: string
  payee: string
  bankId: string
  invoiceId: string
  incomingPaymentId: string
  outgoingPaymentId: string
  outgoingInstallmentId: string
  signedByName: string
  acknowledgedByName: string
}

export const EMPTY_VOUCHER_FORM: VoucherFormValues = {
  type: '', voucherNumber: '', voucherDate: '', dueDate: '', currency: '', amount: '', description: '', payee: '', bankId: '',
  invoiceId: '', incomingPaymentId: '', outgoingPaymentId: '', outgoingInstallmentId: '', signedByName: '', acknowledgedByName: '',
}

/** Rule check before anything is sent. Returns field → message. */
export function voucherFormErrors(v: VoucherFormValues): Partial<Record<keyof VoucherFormValues, string>> {
  const e: Partial<Record<keyof VoucherFormValues, string>> = {}
  if (!v.type) { e.type = 'Voucher type is required'; return e }
  if (v.type === 'PREMIUM_INSURED' && !v.invoiceId) e.invoiceId = 'Invoice is required for a Premium — Insured voucher'
  if (v.type === 'PREMIUM_INSURED' && v.incomingPaymentId && !v.invoiceId) e.incomingPaymentId = 'Select the invoice first'
  if (v.type === 'PREMIUM_INSURANCE' && !v.outgoingPaymentId) e.outgoingPaymentId = 'Outgoing payment is required for a Premium — Insurance voucher'
  if (OFFICE_TYPES.includes(v.type)) {
    const name = v.type === 'GENERAL' ? 'General' : v.type === 'OPERATIONAL' ? 'Operational' : 'Petty Cash'
    if (v.type === 'GENERAL' && !v.payee.trim()) e.payee = 'Payee is required for a General voucher'
    if (!v.description.trim()) e.description = `Description is required for a ${name} voucher`
    if (!v.currency) e.currency = `Currency is required for a ${name} voucher`
    if (!v.amount.trim()) e.amount = `Amount is required for a ${name} voucher`
  }
  if (v.type !== 'GENERAL' && v.dueDate) e.dueDate = 'Only a General voucher can have a due date'
  if (v.amount.trim()) {
    try { toMoneyString(v.amount) } catch (err) { e.amount = (err as Error).message }
  }
  return e
}

const nz = (s: string): string | undefined => (s.trim() ? s.trim() : undefined)

/** Form → request body. Only the links allowed for the type are sent; empty optional fields are omitted. */
export function buildVoucherPayload(v: VoucherFormValues, editing = false): VoucherPayload & { type: VoucherType } {
  const errors = voucherFormErrors(v)
  const first = Object.values(errors)[0]
  if (first) throw new Error(first)
  const type = v.type as VoucherType
  const allowed = new Set(LINKS_BY_TYPE[type])
  const p: VoucherPayload & { type: VoucherType } = { type }
  if (nz(v.voucherNumber)) p.voucherNumber = v.voucherNumber.trim()
  if (v.voucherDate) p.voucherDate = dateToISO(v.voucherDate)
  if (type === 'GENERAL' && v.dueDate) p.dueDate = dateToISO(v.dueDate)
  if (v.currency) p.currency = v.currency
  if (v.amount.trim()) p.amount = toMoneyString(v.amount)
  if (nz(v.description)) p.description = v.description.trim()
  if (nz(v.payee)) p.payee = v.payee.trim()
  if (v.bankId) p.bankId = v.bankId
  if (allowed.has('invoiceId') && v.invoiceId) p.invoiceId = v.invoiceId
  if (allowed.has('incomingPaymentId') && v.incomingPaymentId) p.incomingPaymentId = v.incomingPaymentId
  if (allowed.has('outgoingPaymentId') && v.outgoingPaymentId) p.outgoingPaymentId = v.outgoingPaymentId
  if (allowed.has('outgoingInstallmentId') && v.outgoingInstallmentId) p.outgoingInstallmentId = v.outgoingInstallmentId
  if (nz(v.signedByName)) p.signedByName = v.signedByName.trim()
  if (nz(v.acknowledgedByName)) p.acknowledgedByName = v.acknowledgedByName.trim()
  // PATCH keeps whatever is not sent, so a field the user emptied must be sent as null.
  if (editing) {
    if (!v.bankId) p.bankId = null
    if (!nz(v.description)) p.description = null
    if (!nz(v.payee)) p.payee = null
    if (!nz(v.signedByName)) p.signedByName = null
    if (!nz(v.acknowledgedByName)) p.acknowledgedByName = null
    if (type === 'GENERAL' && !v.dueDate) p.dueDate = null
  }
  return p
}

/** Voucher row → form values (edit). */
export function voucherToForm(d: VoucherDocument): VoucherFormValues {
  const day = (s: string | null) => (s ? s.slice(0, 10) : '')
  return {
    type: d.type, voucherNumber: d.voucherNumber, voucherDate: day(d.voucherDate), dueDate: day(d.dueDate),
    currency: d.currency, amount: d.amount ?? '', description: d.description ?? '', payee: d.payee ?? '', bankId: d.bankId ?? '',
    invoiceId: d.invoiceId ?? '', incomingPaymentId: d.incomingPaymentId ?? '', outgoingPaymentId: d.outgoingPaymentId ?? '',
    outgoingInstallmentId: d.outgoingInstallmentId ?? '', signedByName: d.signedByName ?? '', acknowledgedByName: d.acknowledgedByName ?? '',
  }
}

// ── Which actions exist for a voucher (permission × status × maker rule) ──────────────
export const EDITABLE_VOUCHER_STATUSES: readonly VoucherStatus[] = ['DRAFT', 'REJECTED']

export function getVoucherActions(
  v: Pick<VoucherDocument, 'status' | 'type' | 'paidAt' | 'createdById'>,
  perms: { canUpdate: boolean; canDelete: boolean; canApprove: boolean; userId: string | null },
) {
  const editable = EDITABLE_VOUCHER_STATUSES.includes(v.status)
  const isMaker = !!perms.userId && v.createdById === perms.userId
  return {
    canEdit:     perms.canUpdate && editable,
    canSubmit:   perms.canUpdate && editable,
    canDelete:   perms.canDelete && editable,
    canDecide:   perms.canApprove && v.status === 'WAITING_APPROVAL' && !isMaker,
    canMarkPaid: perms.canUpdate && OFFICE_TYPES.includes(v.type) && v.status === 'APPROVED' && !v.paidAt,
    isMaker,
  }
}
