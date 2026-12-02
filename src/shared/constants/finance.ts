export const APP_TIMEZONE = 'Asia/Kolkata' as const

export const PARTY_TYPES = ['customer', 'supplier'] as const
export type PartyType = (typeof PARTY_TYPES)[number]

export const KHATA_ENTRY_TYPES = ['you_gave', 'you_got'] as const
export type KhataEntryType = (typeof KHATA_ENTRY_TYPES)[number]

export const CASH_ENTRY_TYPES = ['cash_in', 'cash_out'] as const
export type CashEntryType = (typeof CASH_ENTRY_TYPES)[number]

export const CATEGORY_SCOPES = ['income', 'expense', 'cashbook'] as const
export type CategoryScope = (typeof CATEGORY_SCOPES)[number]

export const REMINDER_STATUSES = [
  'pending',
  'due_soon',
  'overdue',
  'paid',
] as const
export type ReminderStatus = (typeof REMINDER_STATUSES)[number]

export const RECURRING_INTERVALS = ['weekly', 'monthly', 'yearly'] as const
export type RecurringInterval = (typeof RECURRING_INTERVALS)[number]

export interface DefaultCategorySeed {
  name: string
  scope: CategoryScope
  color: string
  isDefault: true
}

export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategorySeed[] = [
  { name: 'Food', scope: 'expense', color: '#F97316', isDefault: true },
  { name: 'Travel', scope: 'expense', color: '#0EA5E9', isDefault: true },
  { name: 'Shopping', scope: 'expense', color: '#EC4899', isDefault: true },
  { name: 'Rent', scope: 'expense', color: '#8B5CF6', isDefault: true },
  { name: 'Bills', scope: 'expense', color: '#EAB308', isDefault: true },
  { name: 'Medical', scope: 'expense', color: '#EF4444', isDefault: true },
  { name: 'Education', scope: 'expense', color: '#3B82F6', isDefault: true },
  { name: 'Entertainment', scope: 'expense', color: '#A855F7', isDefault: true },
  { name: 'Personal', scope: 'expense', color: '#14B8A6', isDefault: true },
  { name: 'Business', scope: 'expense', color: '#5537EE', isDefault: true },
  { name: 'Other', scope: 'expense', color: '#64748B', isDefault: true },
]

export const DEFAULT_INCOME_CATEGORIES: DefaultCategorySeed[] = [
  { name: 'Salary', scope: 'income', color: '#10B981', isDefault: true },
  { name: 'Business Revenue', scope: 'income', color: '#5537EE', isDefault: true },
  { name: 'Freelance', scope: 'income', color: '#0EA5E9', isDefault: true },
  { name: 'Interest & Dividends', scope: 'income', color: '#14B8A6', isDefault: true },
  { name: 'Rental Income', scope: 'income', color: '#8B5CF6', isDefault: true },
  { name: 'Refund / Cashback', scope: 'income', color: '#F59E0B', isDefault: true },
  { name: 'Commission', scope: 'income', color: '#EC4899', isDefault: true },
  { name: 'Other', scope: 'income', color: '#64748B', isDefault: true },
]

export const DEFAULT_CASHBOOK_CATEGORIES: DefaultCategorySeed[] = [
  { name: 'General', scope: 'cashbook', color: '#64748B', isDefault: true },
  { name: 'Sales', scope: 'cashbook', color: '#10B981', isDefault: true },
  { name: 'Purchase', scope: 'cashbook', color: '#F97316', isDefault: true },
  { name: 'Party Settlement', scope: 'cashbook', color: '#5537EE', isDefault: true },
  { name: 'Owner Capital', scope: 'cashbook', color: '#0EA5E9', isDefault: true },
  { name: 'Office Expense', scope: 'cashbook', color: '#EF4444', isDefault: true },
  { name: 'Bank Deposit', scope: 'cashbook', color: '#14B8A6', isDefault: true },
  { name: 'Cash Withdrawal', scope: 'cashbook', color: '#8B5CF6', isDefault: true },
  { name: 'Other', scope: 'cashbook', color: '#64748B', isDefault: true },
]

export const ALL_DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  ...DEFAULT_EXPENSE_CATEGORIES,
  ...DEFAULT_INCOME_CATEGORIES,
  ...DEFAULT_CASHBOOK_CATEGORIES,
]
