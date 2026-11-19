// FILE: lib/clients/existingClientRoutes.ts
import { ROUTES } from '@/config/routes'
import { CLIENT_ID_PARAM } from '@/hooks/useClientPrefill'
import type { TechnicalDepartment } from '@/lib/permissions'

export interface ExistingClientRouteOption { label: string; base: string }

/**
 * Create-route options offered by Clients → "Use Existing Client".
 * - P&I user:   P&I template route only.
 * - H&M user:   H&M create route only (never the generic form).
 * - Cargo user: Cargo create route only (the generic form forwards to cargo/new and drops ?clientId).
 * - Other:      generic form (unchanged).
 * - Superadmin (no department): generic form + P&I, as before.
 */
export function getExistingClientRouteOptions(
  department: TechnicalDepartment | null | undefined,
  isSuperAdmin: boolean,
): ExistingClientRouteOption[] {
  const canPni = isSuperAdmin || department === 'P&I'
  const isHm = !isSuperAdmin && department === 'H&M'
  const isCargo = !isSuperAdmin && department === 'Cargo'
  return [
    ...(isHm ? [{ label: 'H&M Quotation', base: ROUTES.quotations.hmNew }] : []),
    ...(isCargo ? [{ label: 'Cargo Quotation', base: ROUTES.quotations.cargoNew }] : []),
    ...(department === 'P&I' || isHm || isCargo ? [] : [{ label: 'Quotation (H&M / Cargo / generic)', base: ROUTES.quotations.new }]),
    ...(canPni ? [{ label: 'P&I Quotation', base: ROUTES.quotations.pniNew }] : []),
  ]
}

export function buildExistingClientHref(base: string, clientId: string): string {
  return `${base}?${CLIENT_ID_PARAM}=${encodeURIComponent(clientId)}`
}