// FILE: lib/quotation-templates/hm/context.ts
// Client + insurance-type context the backend needs but the paper does not show (same shape/role as Cargo's).

export interface HmNewClient { name: string; address: string; phone: string; email: string; contactPerson: string }
export interface HmClientContext { clientMode: 'existing' | 'new'; clientId: string; newClient: HmNewClient }
export const emptyHmContext = (): HmClientContext => ({ clientMode: 'existing', clientId: '', newClient: { name: '', address: '', phone: '', email: '', contactPerson: '' } })
export interface HmSavedInfo { quotationId: string; quotationNumber: string; status: string; clientId: string }
export interface HmContextBridge {
  /** Current choice + the resolved id of the InsuranceType whose code is 'HM' (null until loaded / if missing). */
  get(): HmClientContext & { insuranceTypeId: string | null }
  loaded(info: HmSavedInfo): void
}
