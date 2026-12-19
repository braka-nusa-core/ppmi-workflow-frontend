// FILE: lib/demo/api/outgoingPayment.ts
// DEMO FACADE for lib/api/outgoingPayment.ts — see lib/demo/api/policy.ts for the mechanism.
import * as real from '../../api/outgoingPayment'
import { demoFind, demoList } from '../query'
import { getDemoDataset } from '../registry'

export * from '../../api/outgoingPayment'

export const fetchOutgoingPaymentList: typeof real.fetchOutgoingPaymentList = async (policyId) =>
  demoList(getDemoDataset().outgoing, { policyId }, {
    searchFields: ['docNumber', 'insurer'],
    filters:      {},
  }) as unknown as Awaited<ReturnType<typeof real.fetchOutgoingPaymentList>>

export const fetchOutgoingPaymentDetail: typeof real.fetchOutgoingPaymentDetail = async (policyId, paymentId) => {
  const list = await fetchOutgoingPaymentList(policyId)
  const payment = list.participants
    .flatMap(p => p.outgoingPayment ? [p.outgoingPayment] : [])
    .find(p => p.id === paymentId)
  if (!payment) throw new Error('Outgoing payment not found')
  return payment
}
