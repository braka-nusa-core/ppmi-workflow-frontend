/** Edit of a recorded AR payment (rules of incoming-payments.service.ts update; the backend stays authoritative). */
export interface PaymentEditValues {
  amount: string; paidDate: string; paymentMethod: string; bankId: string; receiptNumber: string; notes: string
}

/** Only changed fields are sent: a verified payment refuses any change to its locked fields. */
export function paymentEditChanges(before: PaymentEditValues, after: PaymentEditValues) {
  const changed = (k: keyof PaymentEditValues) => after[k].trim() !== before[k].trim()
  return {
    ...(changed('amount')        && { paidAmount: Number(after.amount) }),
    ...(changed('paidDate')      && { paidDate: after.paidDate }),
    ...(changed('paymentMethod') && { paymentMethod: after.paymentMethod }),
    ...(changed('bankId')        && { bankId: after.bankId }),
    ...(changed('receiptNumber') && { receiptNumber: after.receiptNumber.trim() }),
    ...(changed('notes')         && { notes: after.notes.trim() }),
  }
}
