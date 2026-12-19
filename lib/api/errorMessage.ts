// FILE: lib/api/errorMessage.ts
// The API client rejects with a plain ApiError object ({ status, message, details? }), not an Error.
// This turns it into the text to show: the backend's own message (with Zod field details when present).
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (!err || typeof err !== 'object') return fallback
  const e = err as { message?: unknown; details?: unknown }
  const base = typeof e.message === 'string' && e.message.trim() ? e.message.trim() : fallback
  if (Array.isArray(e.details)) {
    const rows = e.details
      .map((d) => {
        if (!d || typeof d !== 'object' || !('message' in d)) return ''
        const field = (d as { field?: unknown }).field
        return `${field ? `${String(field)}: ` : ''}${String((d as { message: unknown }).message)}`
      })
      .filter(Boolean)
    if (rows.length) return `${base} (${rows.join('; ')})`
  }
  return base
}
