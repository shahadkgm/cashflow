import type {
  CashEntryType,
  CategoryScope,
  KhataEntryType,
  PartyType,
  RecurringInterval,
  ReminderStatus,
} from '../constants/finance'

export type {
  CashEntryType,
  CategoryScope,
  KhataEntryType,
  PartyType,
  RecurringInterval,
  ReminderStatus,
}

export interface AuthUserDTO {
  id: string
  name: string
  username: string
  email: string
  createdAt: string
}

export interface PartyDTO {
  id: string
  name: string
  phone: string
  email: string
  address: string
  type: PartyType
  openingBalancePaise: number
  openingBalanceDirection: KhataEntryType
  notes: string
  isArchived: boolean
  createdAt: string
  updatedAt: string
}

export interface PartySummaryDTO extends PartyDTO {
  totalYouGavePaise: number
  totalYouGotPaise: number
  /**
   * Positive = party owes owner (Receivable).
   * Negative = owner owes party (Payable).
   */
  netBalancePaise: number
  lastTransactionDateKey: string | null
  entryCount: number
  maxDecimalPlaces?: number
  allTimeBalancePaise?: number
  allTimeMaxDecimalPlaces?: number
}

export interface KhataEntryDTO {
  id: string
  partyId: string
  partyName?: string
  partyType?: PartyType
  type: KhataEntryType
  amountPaise: number
  decimalPlaces?: number
  dateKey: string
  description: string
  notes: string
  linkedCashEntryId: string | null
  runningBalancePaise?: number
  createdAt: string
  updatedAt: string
}

export interface CategoryAmountSummaryDTO {
  category: string
  totalYouGotPaise: number
  totalYouGavePaise: number
  netBalancePaise: number
  entryCount: number
  maxDecimalPlaces: number
}

export interface NoteOptionDTO {
  id: string
  label: string
  createdAt: string
  updatedAt: string
}

export interface CashEntryDTO {
  id: string
  type: CashEntryType
  amountPaise: number
  dateKey: string
  categoryId: string | null
  categoryName: string
  description: string
  partyId: string | null
  partyName: string | null
  linkedSourceType: 'khata' | 'income' | 'expense' | null
  linkedSourceId: string | null
  createdAt: string
  updatedAt: string
}

export interface IncomeEntryDTO {
  id: string
  amountPaise: number
  dateKey: string
  categoryId: string | null
  categoryName: string
  description: string
  linkedCashEntryId: string | null
  createdAt: string
  updatedAt: string
}

export interface ExpenseEntryDTO {
  id: string
  amountPaise: number
  dateKey: string
  categoryId: string | null
  categoryName: string
  description: string
  isRecurring: boolean
  recurringInterval: RecurringInterval | null
  linkedCashEntryId: string | null
  createdAt: string
  updatedAt: string
}

export interface CategoryDTO {
  id: string
  name: string
  scope: CategoryScope
  color: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface ReminderDTO {
  id: string
  partyId: string
  partyName: string
  partyType: PartyType
  partyPhone: string
  amountPaise: number
  dueDateKey: string
  direction: 'receivable' | 'payable'
  notes: string
  completedAt: string | null
  status: ReminderStatus
  createdAt: string
  updatedAt: string
}

export type UnifiedTransactionSource = 'khata' | 'cashbook' | 'income' | 'expense'
export type UnifiedTransactionFlow = 'inflow' | 'outflow'

export interface UnifiedTransactionDTO {
  id: string
  source: UnifiedTransactionSource
  flow: UnifiedTransactionFlow
  subTypeLabel: string
  amountPaise: number
  dateKey: string
  description: string
  categoryName: string | null
  partyId: string | null
  partyName: string | null
  isLinkedWithCashBook: boolean
  linkedCashEntryId: string | null
  createdAt: string
}

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface CashBookSummaryDTO {
  currentCashBalancePaise: number
  todayCashInPaise: number
  todayCashOutPaise: number
  todayNetCashFlowPaise: number
  monthCashInPaise: number
  monthCashOutPaise: number
  monthNetCashFlowPaise: number
}

export interface DailyCashLedgerDTO {
  dateKey: string
  openingBalancePaise: number
  totalCashInPaise: number
  totalCashOutPaise: number
  closingBalancePaise: number
  entries: CashEntryDTO[]
}

export type ChartGranularity = 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface DashboardSummaryDTO {
  totalReceivablePaise: number
  totalPayablePaise: number
  todayCashInPaise: number
  todayCashOutPaise: number
  currentCashBalancePaise: number
  monthIncomePaise: number
  monthExpensePaise: number
  netMonthlyBalancePaise: number
  prevMonthIncomePaise: number
  prevMonthExpensePaise: number
  prevMonthNetBalancePaise: number
  yesterdayCashInPaise: number
  yesterdayCashOutPaise: number
  todaySummary: {
    dateKey: string
    cashInPaise: number
    cashOutPaise: number
    incomePaise: number
    expensePaise: number
    khataGivenPaise: number
    khataGotPaise: number
    transactionCount: number
  }
  monthlySummary: {
    monthLabel: string
    incomePaise: number
    expensePaise: number
    netProfitPaise: number
    cashInPaise: number
    cashOutPaise: number
    savingsRatePercent: number | null
  }
  topCustomersOutstanding: PartySummaryDTO[]
  topSuppliersOutstanding: PartySummaryDTO[]
  upcomingReminders: ReminderDTO[]
  recentTransactions: UnifiedTransactionDTO[]
  expenseBreakdown: Array<{
    categoryName: string
    color: string
    amountPaise: number
    percentage: number
  }>
  receivableVsPayable: {
    customerReceivablePaise: number
    supplierPayablePaise: number
    totalReceivablePaise: number
    totalPayablePaise: number
  }
}

export interface DashboardChartSeriesPoint {
  label: string
  periodKey: string
  incomePaise: number
  expensePaise: number
  cashInPaise: number
  cashOutPaise: number
  netCashFlowPaise: number
}

export interface ReportsOverviewDTO {
  startDateKey: string
  endDateKey: string
  totalIncomePaise: number
  totalExpensePaise: number
  netProfitPaise: number
  totalCashInPaise: number
  totalCashOutPaise: number
  netCashFlowPaise: number
  currentCashBalancePaise: number
  totalReceivablePaise: number
  totalPayablePaise: number
  customerReceivablePaise: number
  supplierPayablePaise: number
  incomeByCategory: Array<{ categoryName: string; amountPaise: number; count: number; percentage: number }>
  expenseByCategory: Array<{ categoryName: string; amountPaise: number; count: number; percentage: number }>
  periodTrend: DashboardChartSeriesPoint[]
  partyOutstanding: PartySummaryDTO[]
}
