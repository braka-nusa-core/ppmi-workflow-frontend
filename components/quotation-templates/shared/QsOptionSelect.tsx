'use client'

// Dropdown fed by GET /qs-options?group=… The empty choice keeps the paper's standard wording.
import { useQuery } from '@tanstack/react-query'
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form'
import { get } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'

interface QsOption { id: string; value: string; label: string | null }

export function QsOptionSelect<T extends FieldValues>({ control, name, group, label }: {
  control: Control<T>; name: string; group: 'SECURITY' | 'PREMIUM_WARRANTY'; label: string
}) {
  const { field } = useController({ control, name: name as Path<T> })
  const query = useQuery({
    queryKey: ['qs-options', group],
    queryFn: async () => unwrap<QsOption[] | undefined>(await get<WireEnvelope<QsOption[]>>('/qs-options', { params: { group } })) ?? [],
  })
  const value = (field.value as string | undefined) ?? ''
  const options = query.data ?? []
  // A saved value that is no longer an active option must stay visible
  const missing = value !== '' && !options.some((o) => o.value === value)

  return (
    <div className="mb-2">
      <select className="form-input w-full" aria-label={label} ref={field.ref} value={value} onBlur={field.onBlur} onChange={(e) => field.onChange(e.target.value)}>
        <option value="">Standard wording</option>
        {missing && <option value={value}>{value}</option>}
        {options.map((o) => <option key={o.id} value={o.value}>{o.label ?? o.value}</option>)}
      </select>
      {query.isError && <p role="alert" className="text-[12px] text-[#8c1f1f] mt-1">Could not load the options.</p>}
      {query.isSuccess && options.length === 0 && <p className="text-[12px] text-[#7a5000] mt-1">No options have been set up yet.</p>}
    </div>
  )
}
