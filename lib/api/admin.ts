// FILE: lib/api/admin.ts
// Role management. Backend: /users and /organizations, both SUPERADMIN only.
// Access rights belong to a DIVISION; a DEPARTMENT uses its parent's (GET /profile).
import { del, get, patch, post } from './client'
import { unwrap, type WireEnvelope } from './envelope'

export type UnitType = 'DIVISION' | 'DEPARTMENT'
export type AccountRole = 'USER' | 'SUPERADMIN'

export interface Department { id: string; name: string; type: UnitType; _count?: { users: number } }
export interface Division { id: string; name: string; type: UnitType; children: Department[] }
export interface Permission { id: string; resource: string; action: string; description?: string | null }
export interface Account {
  id: string
  fullname: string
  email: string
  phone: string | null
  role: AccountRole
  organizationUnit: { name: string; type: UnitType; parent: { name: string } | null } | null
}
export interface AccountInput {
  fullname: string
  email: string
  phone: string
  password: string
  role: AccountRole
  organizationUnitId: string
}

const read = async <T>(url: string): Promise<T> => unwrap<T>(await get<WireEnvelope>(url))

export const fetchDivisions = () => read<Division[]>('/organizations')
export const fetchPermissions = () => read<Permission[]>('/organizations/permissions')
export const fetchUnitPermissions = (id: string) => read<Permission[]>(`/organizations/${id}/permissions`)
export const fetchAccounts = () => read<Account[]>('/users')

export const createUnit = (name: string, parentId?: string) =>
  post('/organizations', parentId
    ? { name: name.trim(), type: 'DEPARTMENT', parentId }
    : { name: name.trim(), type: 'DIVISION' })

export function diffPermissions(saved: string[], next: string[]) {
  return { add: next.filter((id) => !saved.includes(id)), remove: saved.filter((id) => !next.includes(id)) }
}

export async function saveUnitPermissions(unitId: string, saved: string[], next: string[]) {
  const { add, remove } = diffPermissions(saved, next)
  if (add.length) await post(`/organizations/${unitId}/permissions`, { permissionIds: add })
  for (const id of remove) await del(`/organizations/${unitId}/permissions/${id}`)
}

/** Blank phone / unit / password are left out: phone is unique in the database and '' is not a unit id. */
export function accountPayload(input: AccountInput) {
  return Object.fromEntries(
    Object.entries({ ...input, fullname: input.fullname.trim(), email: input.email.trim(), phone: input.phone.trim() })
      .filter(([, v]) => v !== ''),
  )
}

export const createAccount = (input: AccountInput) => post('/users', accountPayload(input))
export const updateAccount = (id: string, input: AccountInput) => patch(`/users/${id}`, accountPayload(input))
export const deleteAccount = (id: string) => del(`/users/${id}`)
