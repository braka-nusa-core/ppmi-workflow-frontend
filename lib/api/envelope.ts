import { fromWire } from '@/lib/api/wireMapper'

/**
 * Backend response envelope. ResponseInterceptor wraps every handler result as
 * `{ success: true, message?, data? }` — `data` is omitted entirely when the
 * handler returns a falsy value (e.g. DELETE routes), and TransformIdInterceptor
 * renames every `id` key to `_id` on the wire.
 */
export interface WireEnvelope<T = unknown> {
  success: boolean
  message?: string
  data?: T
}

/**
 * Opens the envelope and maps `_id` → `id` recursively.
 * Returns `undefined` when the response carries no `data`; callers that
 * require a payload should type the generic accordingly or guard the result.
 */
export function unwrap<T>(res: WireEnvelope | null | undefined): T {
  return fromWire<T>(res?.data)
}
