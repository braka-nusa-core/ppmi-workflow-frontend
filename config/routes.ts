// FILE: config/routes.ts
// ─── ROUTES ──────────────────────────────────────────────────────
// Single source of truth for every application route path.
// config/navigation.ts and any non-navigation component that needs
// a route must import from here rather than hardcoding path strings.

export const ROUTES = {
  overview: '/dashboard/overview',

  /**
   * @deprecated LEGACY — targets the old `/qs` backend resource, which
   * no longer exists on the current backend (current backend only has
   * `/quotations`, `/pni`, `/hm`, `/cargo`). Kept only because
   * `app/dashboard/qs/*` and `components/qs/*` still reference it and
   * have not been removed — `components/policy/PolicyCreateClient.tsx`
   * still reads a legacy QS doc via `lib/api/qs.ts` for its
   * "linked QS" display, so that one API module can't be deleted yet.
   * Do NOT link to this from new navigation, dashboard cards, or any
   * new QS work — use `ROUTES.quotations` below instead.
   */
  qs: {
    list: '/dashboard/qs',
    new:  '/dashboard/qs/new',
    detail: (id: string) => `/dashboard/qs/${id}`,
    edit:   (id: string) => `/dashboard/qs/${id}/edit`,
  },

  // New quotation domain (backend resource: /quotations). Deliberately
  // separate from `qs` above — that's the legacy module's routes and
  // targets a different, incompatible backend resource.
  quotations: {
    list:   '/dashboard/quotations',
    new:    '/dashboard/quotations/new',
    detail: (id: string) => `/dashboard/quotations/${id}`,
    edit:   (id: string) => `/dashboard/quotations/${id}/edit`,
    // P&I-specific create/edit (Phase 2B) — the generic `new`/`edit`
    // above post to POST/PATCH /quotations and cannot represent a P&I
    // quotation's nested vessels/insurance blocks/etc. `detail` above
    // is still the shared landing page after a P&I save, per the
    // existing quotation detail architecture (base Quotation id).
    // P&I creation = the insurer-template page (client's required flow). The old form at /pni/new now redirects here.
    pniNew: '/dashboard/quotations/pni/template-prototype',
    // Edit entry for a saved P&I quotation. For clubs that have an insurer template it redirects to
    // `pniTemplateEdit`; only clubs with NO template (legacy) keep the old P&I form here.
    pniEdit: (id: string) => `/dashboard/quotations/pni/${id}/edit`,
    // THE P&I edit experience: the template editor opened on the saved quotation (`?id=`).
    pniTemplateEdit: (id: string) => `/dashboard/quotations/pni/template-prototype?id=${encodeURIComponent(id)}`,
    // Legacy URL of the former read-only template page; now redirects to `detail` (the detail page IS the document).
    pniTemplate: (id: string) => `/dashboard/quotations/pni/${id}/template`,
    // H&M-specific create/edit (Phase 3B) — two-step create
    // (POST /quotations then POST /hm/quotations/:id) behind one form.
    hmNew:   '/dashboard/quotations/hm/new',
    hmEdit:  (id: string) => `/dashboard/quotations/hm/${id}/edit`,
    // Cargo-specific create/edit — pages already exist at these paths.
    cargoNew:  '/dashboard/quotations/cargo/new',
    cargoEdit: (id: string) => `/dashboard/quotations/cargo/${id}/edit`,
  },

  // Client Management directory (GET /clients, /vessel-policies, /vessels).
  clients: {
    list:   '/dashboard/clients',
    detail: (id: string) => `/dashboard/clients/${id}`,
  },

  // Vessel Master (read-only; GET /vessels, GET /vessels/:id).
  vessels: {
    list:   '/dashboard/vessels',
    detail: (id: string) => `/dashboard/vessels/${id}`,
  },

  policy: {
    list: '/dashboard/policy',
    new:  '/dashboard/policy/new',
    detail: (id: string) => `/dashboard/policy/${id}`,
    edit:   (id: string) => `/dashboard/policy/${id}/edit`,
  },

  rfi: {
    list: '/dashboard/rfi',
    new:  '/dashboard/rfi/new',
    detail: (id: string) => `/dashboard/rfi/${id}`,
    edit:   (id: string) => `/dashboard/rfi/${id}/edit`,
  },

  invoice: {
    list: '/dashboard/invoice',
    new:  '/dashboard/invoice/new',
    detail: (id: string) => `/dashboard/invoice/${id}`,
    edit:   (id: string) => `/dashboard/invoice/${id}/edit`,
  },

  voucher: {
    list: '/dashboard/voucher',
    new:  '/dashboard/voucher/new',
    detail: (id: string) => `/dashboard/voucher/${id}`,
    edit:   (id: string) => `/dashboard/voucher/${id}/edit`,
  },

  payment: {
    list: '/dashboard/payment',
    new:  '/dashboard/payment/new',
    detail: (id: string, invoiceId?: string) => `/dashboard/payment/${id}${invoiceId ? `?invoiceId=${invoiceId}` : ''}`,
  },

  outgoingPayment: {
    list: '/dashboard/outgoing-payment',
    new:  '/dashboard/outgoing-payment/new',
    detail: (id: string, policyId?: string) => `/dashboard/outgoing-payment/${id}${policyId ? `?policyId=${policyId}` : ''}`,
  },

  shipment: {
    list: '/dashboard/shipment',
    new:  '/dashboard/shipment/new',
    detail: (id: string) => `/dashboard/shipment/${id}`,
  },

  finance: {
    monitor:      '/dashboard/finance',
    overdue:      '/dashboard/finance/overdue',
    verification: '/dashboard/finance/verification',
  },

  reports: '/dashboard/reports',

  admin: '/dashboard/admin',
} as const