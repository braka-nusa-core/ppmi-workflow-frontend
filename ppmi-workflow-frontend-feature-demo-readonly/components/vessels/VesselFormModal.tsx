// FILE: components/vessels/VesselFormModal.tsx
// Create / edit a vessel (one modal for both). Real <form> so Enter submits; Header/Footer come from the
// shared BaseModal parts (the shared FormModal submits via button click only, so it is not used here).
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { BaseModal, ModalBody, ModalFooter, ModalHeader } from '@/components/modal/BaseModal'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/context/ToastContext'
import { useCreateVessel, useUpdateVessel } from '@/hooks/useVessels'
import { DUPLICATE_VESSEL_MESSAGE, isDuplicateVesselError, mapVesselFieldErrors } from '@/lib/api/vessels'
import {
  createVesselFormSchema, emptyVesselFormValues, hasVesselChanges, toCreatePayload, toUpdatePayload, vesselToFormValues,
} from '@/lib/validations/vessel'
import type { Vessel, VesselFormValues } from '@/types/vessel'

interface Props {
  open: boolean
  /** Omit for create; pass the vessel for edit. */
  vessel?: Vessel | null
  onClose: () => void
  /** Called after a successful save, with the saved vessel. */
  onSaved?: (saved: Vessel) => void
}

const errStatus = (e: unknown) => (e as { status?: number } | null)?.status

export function VesselFormModal({ open, vessel, onClose, onSaved }: Props) {
  const isEdit = !!vessel
  const toast = useToast()
  const create = useCreateVessel()
  const update = useUpdateVessel()
  const saving = create.isPending || update.isPending
  const submitting = useRef(false) // blocks a second submit before React re-renders
  const [formError, setFormError] = useState<string | null>(null)

  // Keyed by content, so a background refetch that returns identical data never resets what the user typed.
  const initialKey = JSON.stringify(vessel ? vesselToFormValues(vessel) : emptyVesselFormValues())
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initial = useMemo<VesselFormValues>(() => JSON.parse(initialKey), [initialKey])
  const schema = useMemo(() => createVesselFormSchema(isEdit ? initial : undefined), [isEdit, initial])
  const { register, handleSubmit, reset, setError, watch, formState: { errors } } =
    useForm<VesselFormValues>({ resolver: zodResolver(schema), defaultValues: initial })

  // Fresh values every time the modal opens or a different vessel is edited.
  useEffect(() => {
    if (open) { reset(initial); setFormError(null); create.reset(); update.reset(); submitting.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, vessel?.id, reset])

  const values = watch()
  const dirty = isEdit ? hasVesselChanges(initial, values) : true

  const onSubmit = handleSubmit(async (data) => {
    if (submitting.current) return
    submitting.current = true
    setFormError(null)
    try {
      const saved = isEdit
        ? await update.mutateAsync({ id: vessel!.id, payload: toUpdatePayload(initial, data) })
        : await create.mutateAsync(toCreatePayload(data))
      toast.success(isEdit ? 'Vessel updated' : 'Vessel created', saved.name)
      onSaved?.(saved)
      onClose()
    } catch (err) {
      const status = errStatus(err)
      if (isDuplicateVesselError(err)) {
        setFormError(DUPLICATE_VESSEL_MESSAGE)
      } else if (status === 400 && Object.keys(mapVesselFieldErrors(err)).length > 0) {
        for (const [field, message] of Object.entries(mapVesselFieldErrors(err))) setError(field as keyof VesselFormValues, { message })
        setFormError('Please correct the highlighted fields.')
      } else if (status === 401 || status === 403) {
        setFormError(`You do not have permission to ${isEdit ? 'edit' : 'create'} vessels.`)
      } else if (status === 404) {
        setFormError('This vessel no longer exists. Close this dialog and refresh the list.')
      } else {
        setFormError((err as { message?: string } | null)?.message || 'Could not save the vessel. Please try again.')
      }
    } finally {
      submitting.current = false
    }
  })

  const close = () => { if (!saving) onClose() }

  return (
    <BaseModal open={open} onClose={close} size="md" closeOnBackdrop={false}>
      <ModalHeader
        title={isEdit ? 'Edit Vessel' : 'Add Vessel'}
        description={isEdit ? 'Update the vessel master record. Existing quotations keep their own copy of vessel details.' : 'Register a new vessel in the Vessel Master.'}
        onClose={close}
      />
      <form onSubmit={onSubmit} noValidate className="flex flex-col min-h-0 flex-1" aria-label={isEdit ? 'Edit vessel' : 'Add vessel'}>
        <ModalBody>
          <div className="flex flex-col gap-4">
            {formError && (
              <div role="alert" className="flex items-start gap-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <AlertCircle size={14} className="mt-0.5 flex-shrink-0" aria-hidden />
                <span>{formError}</span>
              </div>
            )}
            <FormField label="Vessel Name" htmlFor="vessel-name" required error={errors.name?.message}>
              <Input id="vessel-name" {...register('name')} autoFocus disabled={saving} placeholder="e.g. MV Samudra Jaya" error={!!errors.name} />
            </FormField>
            <FormField label="Vessel Type" htmlFor="vessel-vesselType" error={errors.vesselType?.message}>
              <Input id="vessel-vesselType" {...register('vesselType')} disabled={saving} placeholder="e.g. Tug Boat" error={!!errors.vesselType} />
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Built Year" htmlFor="vessel-builtYear" error={errors.builtYear?.message}>
                <Input id="vessel-builtYear" {...register('builtYear')} inputMode="numeric" disabled={saving} placeholder="e.g. 2012" error={!!errors.builtYear} />
              </FormField>
              <FormField label="GT/GRT" htmlFor="vessel-grossTonnage" error={errors.grossTonnage?.message} hint="Up to 2 decimals, dot as separator">
                <Input id="vessel-grossTonnage" {...register('grossTonnage')} inputMode="decimal" disabled={saving} placeholder="e.g. 299.50" error={!!errors.grossTonnage} />
              </FormField>
            </div>
            <FormField label="Vessel Class" htmlFor="vessel-vesselClass" error={errors.vesselClass?.message}>
              <Input id="vessel-vesselClass" {...register('vesselClass')} disabled={saving} placeholder="e.g. BKI" error={!!errors.vesselClass} />
            </FormField>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="secondary" onClick={close} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="primary" loading={saving} disabled={isEdit && !dirty}>
            {isEdit ? 'Save Changes' : 'Create Vessel'}
          </Button>
        </ModalFooter>
      </form>
    </BaseModal>
  )
}
