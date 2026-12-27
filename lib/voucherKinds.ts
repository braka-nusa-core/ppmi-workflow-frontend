/**
 * Office expense vouchers. The backend has no type of their own yet, so they are saved as GENERAL and told apart
 * by the number code. WHEN THE API IS READY: change `apiType`, drop `manualNumber`, and read the kind from the type.
 */
export const OFFICE_KINDS = {
  OPERATIONAL: { label: 'Operational Voucher', code: 'OPV-PPMI', apiType: 'GENERAL', manualNumber: true, example: 'Pembelian:\n- Kabel listrik 15 meter' },
  PETTY_CASH:  { label: 'Petty Cash',          code: 'FIN-PPMI', apiType: 'GENERAL', manualNumber: true, example: 'Pengajuan petty cash weekly (tgl. 12 - 26 Juni 2026)' },
} as const

export type OfficeKind = keyof typeof OFFICE_KINDS

export const isOfficeKind = (value: string): value is OfficeKind => value in OFFICE_KINDS

export function officeKindOf(voucherNumber?: string | null): OfficeKind | '' {
  return (Object.keys(OFFICE_KINDS) as OfficeKind[]).find((k) => voucherNumber?.includes(`/${OFFICE_KINDS[k].code}/`)) ?? ''
}

export function officeNumberError(kind: OfficeKind, voucherNumber: string): string | undefined {
  const { code } = OFFICE_KINDS[kind]
  return new RegExp(`^\\d{3}/${code}/(0[1-9]|1[0-2])-\\d{4}$`).test(voucherNumber.trim())
    ? undefined
    : `Use the format 001/${code}/MM-YYYY`
}

/** Matches PPMI's sample sheets: own title, no bank row. */
export function asOfficePaper<T extends { title: string; bankOfAccount: string; signatories: { role: string; name: string }[] }>(paper: T, kind: OfficeKind | ''): T {
  if (!kind) return paper
  const roles = ['Sign for and on behalf of', 'Approved by']
  return { ...paper, title: OFFICE_KINDS[kind].label, bankOfAccount: '', signatories: paper.signatories.map((s, i) => ({ ...s, role: roles[i] ?? s.role })) }
}
