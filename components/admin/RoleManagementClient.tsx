// FILE: components/admin/RoleManagementClient.tsx
'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { API_WRITES_ENABLED } from '@/config/constants'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import {
  createAccount, createUnit, deleteAccount, fetchAccounts, fetchDivisions, fetchPermissions,
  fetchUnitPermissions, saveUnitPermissions, updateAccount,
  type Account, type AccountInput, type Division,
} from '@/lib/api/admin'

const TABS = ['Divisi', 'Hak Akses', 'Akun'] as const
type Tab = (typeof TABS)[number]

/** Toast on success / failure, then reload every admin list (also after a partial failure). */
function useSave<V>(fn: (v: V) => Promise<unknown>, done: string, after?: () => void) {
  const qc = useQueryClient()
  const { success, error } = useToast()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => { success(done); after?.() },
    onError: (e) => error('Gagal menyimpan', apiErrorMessage(e, 'Silakan coba lagi.')),
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  })
}

function Failed({ error }: { error: unknown }) {
  return <p role="alert" className="text-[12px] text-[#8c1f1f]">{apiErrorMessage(error, 'Data tidak dapat dimuat.')}</p>
}

export function RoleManagementClient() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('Divisi')
  const allowed = !!user?.isSuperAdmin
  const divisionsQ = useQuery({ queryKey: ['admin', 'divisions'], queryFn: fetchDivisions, enabled: allowed })
  const divisions = divisionsQ.data ?? []

  return (
    <div className="page-container">
      <PageHeader title="Role Management" description="Divisi, hak akses, dan akun pengguna" breadcrumbs={[{ label: 'Administration' }]} />
      {!allowed ? (
        <p role="alert" className="text-sm text-[#8c1f1f]">Halaman ini hanya untuk Superadmin.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {!API_WRITES_ENABLED && (
            <p role="status" className="text-[12px] text-[#7a3800]">Mode baca saja: penyimpanan dinonaktifkan di environment ini.</p>
          )}
          <div className="flex gap-2">
            {TABS.map((t) => (
              <Button key={t} size="sm" variant={tab === t ? 'primary' : 'secondary'} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</Button>
            ))}
          </div>
          {divisionsQ.isError && <Failed error={divisionsQ.error} />}
          {divisionsQ.isLoading ? <p className="text-[12px]">Memuat…</p>
            : tab === 'Divisi' ? <Units divisions={divisions} />
            : tab === 'Hak Akses' ? <Access divisions={divisions} />
            : <Accounts divisions={divisions} />}
        </div>
      )}
    </div>
  )
}

function Units({ divisions }: { divisions: Division[] }) {
  const [name, setName] = useState('')
  const [parentId, setParentId] = useState('')
  const save = useSave(() => createUnit(name, parentId || undefined), 'Unit dibuat', () => setName(''))

  return (
    <>
      <div className="card"><div className="card-body grid gap-3 md:grid-cols-3 items-end">
        <label className="text-xs font-medium">Nama
          <input className="form-input w-full mt-1" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="text-xs font-medium">Jenis / induk
          <select className="form-input w-full mt-1" value={parentId} onChange={(e) => setParentId(e.target.value)}>
            <option value="">Divisi baru</option>
            {divisions.map((d) => <option key={d.id} value={d.id}>Departemen di bawah {d.name}</option>)}
          </select>
        </label>
        <div>
          <Button variant="primary" disabled={!name.trim() || !API_WRITES_ENABLED} loading={save.isPending} onClick={() => save.mutate(undefined)}>Simpan</Button>
        </div>
      </div></div>
      <div className="data-table-wrapper"><table className="data-table">
        <thead><tr><th>Divisi</th><th>Departemen</th></tr></thead>
        <tbody>
          {divisions.length === 0 && <tr><td colSpan={2}>Belum ada divisi.</td></tr>}
          {divisions.map((d) => (
            <tr key={d.id}>
              <td>{d.name}</td>
              <td>{d.children.map((c) => `${c.name} (${c._count?.users ?? 0} akun)`).join(', ') || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  )
}

function Access({ divisions }: { divisions: Division[] }) {
  const [unitId, setUnitId] = useState('')
  const [draft, setDraft] = useState<string[] | null>(null)
  const allQ = useQuery({ queryKey: ['admin', 'permissions'], queryFn: fetchPermissions })
  const unitQ = useQuery({ queryKey: ['admin', 'unit-permissions', unitId], queryFn: () => fetchUnitPermissions(unitId), enabled: !!unitId })
  const saved = (unitQ.data ?? []).map((p) => p.id)
  const checked = draft ?? saved
  const save = useSave(() => saveUnitPermissions(unitId, saved, checked), 'Hak akses disimpan', () => setDraft(null))
  const resources = Array.from(new Set((allQ.data ?? []).map((p) => p.resource)))
  const toggle = (id: string) => setDraft(checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id])

  return (
    <div className="card"><div className="card-body space-y-4">
      <label className="block text-xs font-medium max-w-sm">Divisi
        <select className="form-input w-full mt-1" value={unitId} onChange={(e) => { setUnitId(e.target.value); setDraft(null) }}>
          <option value="">Pilih divisi</option>
          {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>
      <p className="text-[11px] text-[#7a8fa3]">Semua departemen di bawah divisi ini memakai hak akses yang sama.</p>
      {allQ.isError && <Failed error={allQ.error} />}
      {unitQ.isError && <Failed error={unitQ.error} />}
      {allQ.data?.length === 0 && <p className="text-[12px]">Daftar permission di backend masih kosong.</p>}
      {unitId && unitQ.data && (
        <>
          {resources.map((r) => (
            <fieldset key={r} className="flex flex-wrap gap-x-4 gap-y-1">
              <legend className="text-xs font-semibold">{r}</legend>
              {(allQ.data ?? []).filter((p) => p.resource === r).map((p) => (
                <label key={p.id} className="text-xs flex items-center gap-1" title={p.description ?? ''}>
                  <input type="checkbox" checked={checked.includes(p.id)} onChange={() => toggle(p.id)} />{p.action}
                </label>
              ))}
            </fieldset>
          ))}
          <Button variant="primary" disabled={!draft || !API_WRITES_ENABLED} loading={save.isPending} onClick={() => save.mutate(undefined)}>Simpan hak akses</Button>
        </>
      )}
    </div></div>
  )
}

const EMPTY: AccountInput = { fullname: '', email: '', phone: '', password: '', role: 'USER', organizationUnitId: '' }

function Accounts({ divisions }: { divisions: Division[] }) {
  const [form, setForm] = useState<AccountInput>(EMPTY)
  const [editId, setEditId] = useState('')
  const [deleteId, setDeleteId] = useState('')
  const accountsQ = useQuery({ queryKey: ['admin', 'accounts'], queryFn: fetchAccounts })
  const reset = () => { setForm(EMPTY); setEditId('') }
  const save = useSave(() => (editId ? updateAccount(editId, form) : createAccount(form)), editId ? 'Akun diperbarui' : 'Akun dibuat', reset)
  const remove = useSave((id: string) => deleteAccount(id), 'Akun dihapus', () => { setDeleteId(''); reset() })
  const set = (p: Partial<AccountInput>) => setForm((f) => ({ ...f, ...p }))

  // GET /users returns the unit's name and parent, not its id.
  const unitIdOf = (a: Account) => {
    const u = a.organizationUnit
    if (!u) return ''
    if (u.type === 'DIVISION') return divisions.find((d) => d.name === u.name)?.id ?? ''
    return divisions.find((d) => d.name === u.parent?.name)?.children.find((c) => c.name === u.name)?.id ?? ''
  }
  const edit = (a: Account) => {
    setEditId(a.id)
    setForm({ fullname: a.fullname, email: a.email, phone: a.phone ?? '', password: '', role: a.role, organizationUnitId: unitIdOf(a) })
  }

  const passwordOk = editId && !form.password ? true : form.password.length >= 6
  const valid = !!form.fullname.trim() && /^\S+@\S+\.\S+$/.test(form.email.trim()) && passwordOk
    && (form.role === 'SUPERADMIN' || !!form.organizationUnitId)

  const text = (key: 'fullname' | 'email' | 'phone' | 'password', label: string, type = 'text') => (
    <label className="text-xs font-medium">{label}
      <input type={type} autoComplete={key === 'password' ? 'new-password' : 'off'} className="form-input w-full mt-1"
        value={form[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  )

  return (
    <>
      <div className="card"><div className="card-body space-y-3">
        <h2 className="text-sm font-semibold">{editId ? 'Ubah akun' : 'Akun baru'}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {text('fullname', 'Nama lengkap')}
          {text('email', 'Email', 'email')}
          {text('phone', 'Telepon (opsional)')}
          {text('password', editId ? 'Password baru (kosongkan jika tetap)' : 'Password (min. 6)', 'password')}
          <label className="text-xs font-medium">Role
            <select className="form-input w-full mt-1" value={form.role} onChange={(e) => set({ role: e.target.value as AccountInput['role'] })}>
              <option value="USER">User</option>
              <option value="SUPERADMIN">Superadmin (akses penuh)</option>
            </select>
          </label>
          <label className="text-xs font-medium">Divisi / departemen
            <select className="form-input w-full mt-1" value={form.organizationUnitId} onChange={(e) => set({ organizationUnitId: e.target.value })}>
              <option value="">Pilih unit</option>
              {divisions.map((d) => (
                <optgroup key={d.id} label={d.name}>
                  <option value={d.id}>{d.name} (divisi)</option>
                  {d.children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        </div>
        {form.role === 'SUPERADMIN' && (
          <p className="text-[11px] text-[#7a3800]">Superadmin bisa melakukan semua hal dan tidak muncul di daftar akun di bawah.</p>
        )}
        <div className="flex gap-2">
          <Button variant="primary" disabled={!valid || !API_WRITES_ENABLED} loading={save.isPending} onClick={() => save.mutate(undefined)}>{editId ? 'Simpan perubahan' : 'Buat akun'}</Button>
          {editId && <Button variant="ghost" onClick={reset}>Batal</Button>}
        </div>
      </div></div>

      {accountsQ.isError && <Failed error={accountsQ.error} />}
      <div className="data-table-wrapper"><table className="data-table">
        <thead><tr><th>Nama</th><th>Email</th><th>Unit</th><th>Aksi</th></tr></thead>
        <tbody>
          {accountsQ.data?.length === 0 && <tr><td colSpan={4}>Belum ada akun.</td></tr>}
          {(accountsQ.data ?? []).map((a) => (
            <tr key={a.id}>
              <td>{a.fullname}</td>
              <td>{a.email}</td>
              <td>{a.organizationUnit ? [a.organizationUnit.parent?.name, a.organizationUnit.name].filter(Boolean).join(' / ') : '—'}</td>
              <td className="flex gap-2">
                <Button size="sm" onClick={() => edit(a)}>Ubah</Button>
                {deleteId === a.id ? (
                  <>
                    <Button size="sm" variant="danger" disabled={!API_WRITES_ENABLED} loading={remove.isPending} onClick={() => remove.mutate(a.id)}>Ya, hapus</Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleteId('')}>Batal</Button>
                  </>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setDeleteId(a.id)}>Hapus</Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  )
}
