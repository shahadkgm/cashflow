import { z } from 'zod'
import {
  CASH_ENTRY_TYPES,
  CATEGORY_SCOPES,
  KHATA_ENTRY_TYPES,
  PARTY_TYPES,
  RECURRING_INTERVALS,
} from '../constants/finance'
import { isValidDateKey } from '../utils/date'

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid record identifier')

export const dateKeySchema = z
  .string()
  .trim()
  .refine((val) => isValidDateKey(val), 'Date must be a valid YYYY-MM-DD date')

export const positivePaiseSchema = z
  .number()
  .int('Amount must be a valid integer unit')
  .positive('Amount must be greater than zero')
  .max(1_000_000_000_000, 'Amount is too large')

export const nonNegativePaiseSchema = z
  .number()
  .int('Amount must be a valid integer unit')
  .min(0, 'Amount cannot be negative')
  .max(1_000_000_000_000, 'Amount is too large')

export const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Username or email is required').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
})

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Invalid email address').max(120),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128),
})

export const partyCreateSchema = z.object({
  name: z.string().trim().min(2, 'Party name is required').max(100),
  phone: z.string().trim().max(24).default(''),
  email: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Invalid email address')
    .default(''),
  address: z.string().trim().max(250).default(''),
  type: z.enum(PARTY_TYPES),
  openingBalancePaise: nonNegativePaiseSchema.default(0),
  openingBalanceDirection: z.enum(KHATA_ENTRY_TYPES).default('you_gave'),
  notes: z.string().trim().max(500).default(''),
})

export const partyUpdateSchema = partyCreateSchema.extend({
  id: objectIdSchema,
})

export const partyListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  type: z.enum(['all', ...PARTY_TYPES]).optional().default('all'),
  includeArchived: z.boolean().optional().default(false),
  startDateKey: dateKeySchema.optional(),
  endDateKey: dateKeySchema.optional(),
})

export const khataEntryCreateSchema = z.object({
  partyId: objectIdSchema,
  type: z.enum(KHATA_ENTRY_TYPES),
  amountPaise: positivePaiseSchema,
  decimalPlaces: z.number().int().min(2).max(4).optional(),
  dateKey: dateKeySchema,
  description: z.string().trim().min(1, 'Please select a note option').max(300),
  notes: z.string().trim().max(500).optional().default(''),
  syncToCashBook: z.boolean().default(false),
})

export const noteOptionCreateSchema = z.object({
  label: z.string().trim().min(1, 'Option name is required').max(100),
})

export const noteOptionUpdateSchema = noteOptionCreateSchema.extend({
  id: objectIdSchema,
})

export const khataEntryUpdateSchema = khataEntryCreateSchema.extend({
  id: objectIdSchema,
})

export const khataListQuerySchema = z.object({
  partyId: objectIdSchema,
  search: z.string().trim().max(100).optional(),
  startDateKey: dateKeySchema.optional(),
  endDateKey: dateKeySchema.optional(),
})

export const cashEntryCreateSchema = z.object({
  type: z.enum(CASH_ENTRY_TYPES),
  amountPaise: positivePaiseSchema,
  dateKey: dateKeySchema,
  categoryId: objectIdSchema.nullable().optional().default(null),
  categoryName: z.string().trim().min(1, 'Category is required').max(60),
  description: z.string().trim().max(300).default(''),
  partyId: objectIdSchema.nullable().optional().default(null),
  syncToKhata: z.boolean().default(false),
})

export const cashEntryUpdateSchema = cashEntryCreateSchema.extend({
  id: objectIdSchema,
})

export const cashListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  type: z.enum(['all', ...CASH_ENTRY_TYPES]).optional().default('all'),
  categoryName: z.string().trim().max(60).optional(),
  startDateKey: dateKeySchema.optional(),
  endDateKey: dateKeySchema.optional(),
  page: z.number().int().min(1).optional().default(1),
  pageSize: z.number().int().min(1).max(100).optional().default(20),
})

export const incomeEntryCreateSchema = z.object({
  amountPaise: positivePaiseSchema,
  dateKey: dateKeySchema,
  categoryId: objectIdSchema.nullable().optional().default(null),
  categoryName: z.string().trim().min(1, 'Category is required').max(60),
  description: z.string().trim().max(300).default(''),
  syncToCashBook: z.boolean().default(true),
})

export const incomeEntryUpdateSchema = incomeEntryCreateSchema.extend({
  id: objectIdSchema,
})

export const expenseEntryCreateSchema = z.object({
  amountPaise: positivePaiseSchema,
  dateKey: dateKeySchema,
  categoryId: objectIdSchema.nullable().optional().default(null),
  categoryName: z.string().trim().min(1, 'Category is required').max(60),
  description: z.string().trim().max(300).default(''),
  isRecurring: z.boolean().default(false),
  recurringInterval: z.enum(RECURRING_INTERVALS).nullable().optional().default(null),
  syncToCashBook: z.boolean().default(true),
})

export const expenseEntryUpdateSchema = expenseEntryCreateSchema.extend({
  id: objectIdSchema,
})

export const incomeExpenseQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  categoryName: z.string().trim().max(60).optional(),
  startDateKey: dateKeySchema.optional(),
  endDateKey: dateKeySchema.optional(),
  page: z.number().int().min(1).optional().default(1),
  pageSize: z.number().int().min(1).max(100).optional().default(20),
})

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(50),
  scope: z.enum(CATEGORY_SCOPES),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code')
    .default('#5537EE'),
})

export const categoryUpdateSchema = categoryCreateSchema.extend({
  id: objectIdSchema,
})

export const reminderCreateSchema = z.object({
  partyId: objectIdSchema,
  amountPaise: positivePaiseSchema,
  dueDateKey: dateKeySchema,
  direction: z.enum(['receivable', 'payable']).default('receivable'),
  notes: z.string().trim().max(300).default(''),
})

export const reminderUpdateSchema = reminderCreateSchema.extend({
  id: objectIdSchema,
})

export const unifiedTransactionsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  source: z
    .enum(['all', 'khata', 'cashbook', 'income', 'expense'])
    .optional()
    .default('all'),
  flow: z.enum(['all', 'inflow', 'outflow']).optional().default('all'),
  partyId: objectIdSchema.optional(),
  categoryName: z.string().trim().max(60).optional(),
  startDateKey: dateKeySchema.optional(),
  endDateKey: dateKeySchema.optional(),
  sortOrder: z.enum(['newest', 'oldest']).optional().default('newest'),
  page: z.number().int().min(1).optional().default(1),
  pageSize: z.number().int().min(1).max(100).optional().default(20),
})

export const chartQuerySchema = z.object({
  granularity: z.enum(['daily', 'weekly', 'monthly', 'yearly']).default('monthly'),
})

export const reportsQuerySchema = z.object({
  preset: z.enum(['daily', 'weekly', 'monthly', 'yearly', 'custom']).default('monthly'),
  startDateKey: dateKeySchema.optional(),
  endDateKey: dateKeySchema.optional(),
})
