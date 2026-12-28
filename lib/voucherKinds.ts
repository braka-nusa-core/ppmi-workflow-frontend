/** Office expense vouchers: own backend types with their own number series (vouchers.service.ts NUMBER_SERIES). */
export const OFFICE_KINDS = {
  OPERATIONAL: { label: 'Operational Voucher', code: 'OPV-PPMI', example: 'Pembelian:\n- Kabel listrik 15 meter' },
  PETTY_CASH:  { label: 'Petty Cash',          code: 'FIN-PPMI', example: 'Pengajuan petty cash weekly (tgl. 12 - 26 Juni 2026)' },
} as const

export type OfficeKind = keyof typeof OFFICE_KINDS

export const isOfficeKind = (value: string): value is OfficeKind => value in OFFICE_KINDS

/** By type; the number code covers older rows that were saved as GENERAL. */
export function officeKindOf(type?: string | null, voucherNumber?: string | null): OfficeKind | '' {
  if (type && isOfficeKind(type)) return type
  if (type !== 'GENERAL') return ''
  return (Object.keys(OFFICE_KINDS) as OfficeKind[]).find((k) => voucherNumber?.includes(`/${OFFICE_KINDS[k].code}/`)) ?? ''
}

/** Matches PPMI's sample sheets: own title, no bank row. */
export function asOfficePaper<T extends { title: string; bankOfAccount: string; signatories: { role: string; name: string }[] }>(paper: T, kind: OfficeKind | ''): T {
  if (!kind) return paper
  const roles = ['Sign for and on behalf of', 'Approved by']
  return { ...paper, title: OFFICE_KINDS[kind].label, bankOfAccount: '', signatories: paper.signatories.map((s, i) => ({ ...s, role: roles[i] ?? s.role })) }
}
