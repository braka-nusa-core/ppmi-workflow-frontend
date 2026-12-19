// lib/validations/invoice.ts
// Zod schemas aligned with ppmi-workflow-backend-2 invoices.validation.ts

import { z } from 'zod'

const decimalRegex = /^\d+(\.\d+)?$/
const maxDecimals = (decimals: number) => (value: string) => (value.split('.')[1] ?? '').length <= decimals

const money = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => decimalRegex.test(v), { message: 'Must be a non-negative number' })
  .refine((v) => maxDecimals(2)(v), { message: 'Must have at most 2 decimal places' })

const rate = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => decimalRegex.test(v), { message: 'Must be a non-negative number' })
  .refine((v) => maxDecimals(4)(v), { message: 'Must have at most 4 decimal places' })

const text = z.string().trim().min(1).nullable().optional()

export const invoiceItemSchema = z.object({
  description: z.string().trim().min(1),
  policyNumber: text,
  voyageFrom: text,
  voyageTo: text,
  subjectInterest: text,
  sailingStart: z.coerce.date().nullable().optional(),
  sailingEnd: z.coerce.date().nullable().optional(),
  sumInsured: money.nullable().optional(),
  rate: rate.nullable().optional(),
  total: money.nullable().optional(),
})

export const invoiceFields = {
  invoiceNumber: z.string().trim().min(1).optional(),
  issueDate: z.coerce.date(),
  dueDate: z.coerce.date().optional(),
  paymentTermDays: z.number().int().min(0).max(365).default(14),
  currency: z.enum(['IDR', 'USD']),
  insuranceTypeLabel: text,
  billToName: z.string().trim().min(1),
  billToAddress: text,
  coverName: text,
  items: z.array(invoiceItemSchema).min(1),
  discount: money.optional(),
  stampDutyPolicyCost: money.optional(),
  bankId: z.string().min(1).nullable().optional(),
  paymentDetail: text,
  notes: text,
  signerName: text,
  signerTitle: text,
}

export const createInvoiceSchema = z.object(invoiceFields)

export type CreateInvoiceFormData = z.infer<typeof createInvoiceSchema>
