// ─── App Info ────────────────────────────────────────────────────
export const APP_NAME    = 'PPMI Flow'
export const APP_VERSION = '0.1.0'
export const COMPANY     = 'PT Pandi Proteksi Marine Indonesia'

// ─── API ─────────────────────────────────────────────────────────
// Single source of truth for the backend origin. The backend has no global route
// prefix and listens on PORT (default 3000), so the default is the bare origin.
export const DEFAULT_API_BASE_URL = 'http://localhost:3000'
export function resolveApiBaseUrl(raw: string | undefined): string {
  const v = (raw ?? '').trim().replace(/\/+$/, '')
  return v || DEFAULT_API_BASE_URL
}
export const API_BASE_URL = resolveApiBaseUrl(process.env.NEXT_PUBLIC_API_URL)

// Write safety switch (UAT/production separation). Non-GET requests are rejected
// client-side unless NEXT_PUBLIC_API_WRITES_ENABLED is exactly "true". Only
// POST /auth/login is always allowed. Enable only after the target backend + database are
// confirmed NOT to be production.
export const API_WRITES_ENABLED = process.env.NEXT_PUBLIC_API_WRITES_ENABLED === 'true'
export const API_WRITES_DISABLED_MESSAGE =
  'Write requests are disabled in this environment (NEXT_PUBLIC_API_WRITES_ENABLED is not "true").'
export const API_TIMEOUT  = 30_000 // 30 seconds

// ─── Pagination ───────────────────────────────────────────────────
export const DEFAULT_PAGE_SIZE = 25
export const PAGE_SIZE_OPTIONS = [25, 50, 100] as const

// ─── Divisions ───────────────────────────────────────────────────
export const DIVISIONS = {
  PI: { key: 'PI' as const, label: 'P&I', fullLabel: 'Protection & Indemnity' },
  HM: { key: 'HM' as const, label: 'H&M', fullLabel: 'Hull & Machinery' },
  CARGO: { key: 'CARGO' as const, label: 'Cargo', fullLabel: 'Cargo' },
}

// ─── Currency ─────────────────────────────────────────────────────
export const CURRENCIES = {
  IDR: { code: 'IDR', symbol: 'Rp', locale: 'id-ID' },
  USD: { code: 'USD', symbol: '$',  locale: 'en-US' },
}

// ─── Date Formats ────────────────────────────────────────────────
export const DATE_FORMAT         = 'dd MMM yyyy'      // 15 Jan 2025
export const DATE_FORMAT_SHORT   = 'dd/MM/yyyy'       // 15/01/2025
export const DATE_FORMAT_API     = 'yyyy-MM-dd'       // 2025-01-15
export const DATETIME_FORMAT     = 'dd MMM yyyy HH:mm'// 15 Jan 2025 14:30

// ─── Local Storage Keys ──────────────────────────────────────────
export const LS_DIVISION_KEY = 'ppmi_active_division'
export const LS_AUTH_KEY     = 'ppmi_auth_token'
export const LS_AUTH_USER_KEY = 'ppmi_auth_user'
export const LS_TABLE_PREFS  = 'ppmi_table_prefs'

// ─── Query Stale Times ───────────────────────────────────────────
export const STALE_TIME_DEFAULT  = 60 * 1000        // 1 minute
export const STALE_TIME_SHORT    = 30 * 1000        // 30 seconds
export const STALE_TIME_LONG     = 5 * 60 * 1000   // 5 minutes
