// FILE: lib/quotation-templates/cargo/context.ts
// The two things the backend needs that the paper does not show: WHICH client the quotation is for and the id of the
// CARGO insurance type. The UI owns the choice; the repository reads it at save time through the bridge.

export interface CargoNewClient { name: string; address: string; phone: string; email: string; contactPerson: string }

export interface CargoClientContext {
  clientMode: 'existing' | 'new'
  clientId: string
  newClient: CargoNewClient
}

export const emptyCargoContext = (): CargoClientContext => ({
  clientMode: 'existing',
  clientId: '',
  newClient: { name: '', address: '', phone: '', email: '', contactPerson: '' },
})

export interface CargoSavedInfo { quotationId: string; quotationNumber: string; status: string; clientId: string }

export interface CargoContextBridge {
  /** Current choice + the resolved id of the InsuranceType whose code is 'CARGO' (null until loaded / if missing). */
  get(): CargoClientContext & { insuranceTypeId: string | null }
  /** Called whenever a quotation is created, opened or saved, so the UI reflects the real stored context. */
  loaded(info: CargoSavedInfo): void
}
