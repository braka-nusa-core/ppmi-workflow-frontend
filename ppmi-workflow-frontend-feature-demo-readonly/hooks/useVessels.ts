// FILE: hooks/useVessels.ts
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { createVessel, fetchVesselDetail, fetchVessels, updateVessel } from '@/lib/api/vessels'
import { clientDirectoryKeys } from '@/hooks/useClientDirectory'
import type { CreateVesselPayload, UpdateVesselPayload, VesselListQuery } from '@/types/vessel'

// Separate from the single-vessel key used by the client directory (['client-directory','vessel',id]).
export const vesselKeys = {
  all:  ['vessels'] as const,
  list: (q: VesselListQuery) => ['vessels', 'list', q] as const,
  detail: (id: string) => ['vessels', 'detail', id] as const,
}

/** Paged / searchable vessel list. `enabled` should reflect the vessel:read permission. */
export function useVessels(q: VesselListQuery, enabled = true) {
  return useQuery({
    queryKey: vesselKeys.list(q),
    queryFn:  () => fetchVessels(q),
    enabled,
    placeholderData: keepPreviousData,
    // Authorization failures will not fix themselves — don't retry them.
    retry: (count, err) => {
      const status = (err as { status?: number })?.status
      return status !== 401 && status !== 403 && count < 2
    },
  })
}

/** Single vessel with its policies. `enabled` should reflect the vessel:read permission. */
export function useVessel(id: string, enabled = true) {
  return useQuery({
    queryKey: vesselKeys.detail(id),
    queryFn:  () => fetchVesselDetail(id),
    enabled,
    // Authorization failures and "not found" will not fix themselves — don't retry them.
    retry: (count, err) => {
      const status = (err as { status?: number })?.status
      return status !== 401 && status !== 403 && status !== 404 && count < 2
    },
  })
}

/** Create a vessel (vessel:create). Refreshes every vessel list / detail query. */
export function useCreateVessel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateVesselPayload) => createVessel(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: vesselKeys.all }),
  })
}

/**
 * Update a vessel (vessel:update). Refreshes the Vessel Master list + detail (['vessels', …]) and the
 * vessel entry used by Client Detail and the P&I / H&M vessel pickers (['client-directory','vessel',id]).
 * Saved quotations keep their own vessel copies and are not touched.
 */
export function useUpdateVessel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateVesselPayload }) => updateVessel(id, payload),
    onSuccess: (_vessel, { id }) => Promise.all([
      qc.invalidateQueries({ queryKey: vesselKeys.all }),
      qc.invalidateQueries({ queryKey: clientDirectoryKeys.vessel(id) }),
    ]),
  })
}
