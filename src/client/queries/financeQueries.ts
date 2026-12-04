import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import {
  changePasswordFn,
  getSessionFn,
  loginFn,
  logoutFn,
  updateProfileFn,
} from '@/server/api/auth'
import {
  createCashEntryFn,
  deleteCashEntryFn,
  getCashSummaryFn,
  getDailyCashLedgerFn,
  listCashEntriesFn,
  updateCashEntryFn,
} from '@/server/api/cash'
import {
  createCategoryFn,
  deleteCategoryFn,
  listCategoriesFn,
  updateCategoryFn,
} from '@/server/api/categories'
import {
  deleteUnifiedTransactionFn,
  getDashboardChartSeriesFn,
  getDashboardSummaryFn,
  getReportsOverviewFn,
  listUnifiedTransactionsFn,
} from '@/server/api/dashboard'
import {
  createExpenseFn,
  createIncomeFn,
  deleteExpenseFn,
  deleteIncomeFn,
  listExpensesFn,
  listIncomeFn,
  updateExpenseFn,
  updateIncomeFn,
} from '@/server/api/incomeExpense'
import {
  createKhataEntryFn,
  deleteKhataEntryFn,
  getPartyLedgerFn,
  updateKhataEntryFn,
} from '@/server/api/khata'
import {
  createNoteOptionFn,
  deleteNoteOptionFn,
  listNoteOptionsFn,
  updateNoteOptionFn,
} from '@/server/api/noteOptions'
import {
  createPartyFn,
  deletePartyFn,
  getPartyDetailFn,
  listPartiesFn,
  setPartyArchivedFn,
  updatePartyFn,
} from '@/server/api/parties'
import {
  createReminderFn,
  deleteReminderFn,
  listRemindersFn,
  setReminderCompletedFn,
  updateReminderFn,
} from '@/server/api/reminders'
import type {
  CashEntryType,
  CategoryScope,
  ChartGranularity,
  KhataEntryType,
  PartyType,
  RecurringInterval,
  UnifiedTransactionSource,
} from '@/shared/types/finance'
import { queryKeys } from './queryKeys'

export const sessionQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.session,
    queryFn: () => getSessionFn(),
    staleTime: 60_000,
  })

export const dashboardSummaryQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.dashboardSummary,
    queryFn: () => getDashboardSummaryFn(),
  })

export const dashboardChartQueryOptions = (granularity: ChartGranularity) =>
  queryOptions({
    queryKey: queryKeys.dashboardChart(granularity),
    queryFn: () => getDashboardChartSeriesFn({ data: { granularity } }),
  })

export const partiesListQueryOptions = (filters?: {
  search?: string
  type?: 'all' | PartyType
  includeArchived?: boolean
  startDateKey?: string
  endDateKey?: string
}) =>
  queryOptions({
    queryKey: queryKeys.partiesList(filters ?? {}),
    queryFn: () => listPartiesFn({ data: filters ?? {} }),
  })

export const partyDetailQueryOptions = (partyId: string) =>
  queryOptions({
    queryKey: queryKeys.partyDetail(partyId),
    queryFn: () => getPartyDetailFn({ data: { partyId } }),
  })

export const partyLedgerQueryOptions = (filters: {
  partyId: string
  search?: string
  startDateKey?: string
  endDateKey?: string
}) =>
  queryOptions({
    queryKey: queryKeys.partyLedger(filters.partyId, filters),
    queryFn: () => getPartyLedgerFn({ data: filters }),
  })

export const cashSummaryQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.cashSummary,
    queryFn: () => getCashSummaryFn(),
  })

export const dailyCashLedgerQueryOptions = (dateKey: string) =>
  queryOptions({
    queryKey: queryKeys.cashDaily(dateKey),
    queryFn: () => getDailyCashLedgerFn({ data: { dateKey } }),
  })

export const cashListQueryOptions = (filters: {
  search?: string
  type?: 'all' | CashEntryType
  categoryName?: string
  startDateKey?: string
  endDateKey?: string
  page?: number
  pageSize?: number
}) =>
  queryOptions({
    queryKey: queryKeys.cashList(filters),
    queryFn: () => listCashEntriesFn({ data: filters }),
  })

export const incomeListQueryOptions = (filters: {
  search?: string
  categoryName?: string
  startDateKey?: string
  endDateKey?: string
  page?: number
  pageSize?: number
}) =>
  queryOptions({
    queryKey: queryKeys.incomeList(filters),
    queryFn: () => listIncomeFn({ data: filters }),
  })

export const expenseListQueryOptions = (filters: {
  search?: string
  categoryName?: string
  startDateKey?: string
  endDateKey?: string
  page?: number
  pageSize?: number
}) =>
  queryOptions({
    queryKey: queryKeys.expenseList(filters),
    queryFn: () => listExpensesFn({ data: filters }),
  })

export const unifiedTransactionsQueryOptions = (filters: {
  search?: string
  source?: 'all' | UnifiedTransactionSource
  flow?: 'all' | 'inflow' | 'outflow'
  partyId?: string
  categoryName?: string
  startDateKey?: string
  endDateKey?: string
  sortOrder?: 'newest' | 'oldest'
  page?: number
  pageSize?: number
}) =>
  queryOptions({
    queryKey: queryKeys.transactionsList(filters),
    queryFn: () => listUnifiedTransactionsFn({ data: filters }),
  })

export const categoriesListQueryOptions = (scope?: CategoryScope) =>
  queryOptions({
    queryKey: queryKeys.categoriesList(scope),
    queryFn: () => listCategoriesFn({ data: { scope } }),
  })

export const noteOptionsListQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.noteOptionsRoot,
    queryFn: () => listNoteOptionsFn(),
  })

export const remindersListQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.remindersRoot,
    queryFn: () => listRemindersFn(),
  })

export const reportsOverviewQueryOptions = (filters: {
  preset: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'
  startDateKey?: string
  endDateKey?: string
}) =>
  queryOptions({
    queryKey: queryKeys.reportsOverview(filters),
    queryFn: () => getReportsOverviewFn({ data: filters }),
  })

export function useInvalidateFinance() {
  const qc = useQueryClient()
  return async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['dashboard'] }),
      qc.invalidateQueries({ queryKey: queryKeys.partiesRoot }),
      qc.invalidateQueries({ queryKey: queryKeys.khataRoot }),
      qc.invalidateQueries({ queryKey: queryKeys.cashRoot }),
      qc.invalidateQueries({ queryKey: queryKeys.incomeRoot }),
      qc.invalidateQueries({ queryKey: queryKeys.expenseRoot }),
      qc.invalidateQueries({ queryKey: queryKeys.transactionsRoot }),
      qc.invalidateQueries({ queryKey: queryKeys.remindersRoot }),
      qc.invalidateQueries({ queryKey: queryKeys.reportsRoot }),
    ])
  }
}

export function useLoginMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { identifier: string; password: string }) =>
      loginFn({ data }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: queryKeys.session })
    },
  })
}

export function useLogoutMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => logoutFn(),
    onSuccess: () => {
      qc.clear()
    },
  })
}

export function useUpdateProfileMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; email: string }) =>
      updateProfileFn({ data }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: queryKeys.session })
    },
  })
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      changePasswordFn({ data }),
  })
}

export function usePartyMutations() {
  const invalidate = useInvalidateFinance()
  const createParty = useMutation({
    mutationFn: (data: {
      name: string
      phone: string
      email: string
      address: string
      type: PartyType
      openingBalancePaise: number
      openingBalanceDirection: KhataEntryType
      notes: string
    }) => createPartyFn({ data }),
    onSuccess: invalidate,
  })

  const updateParty = useMutation({
    mutationFn: (data: {
      id: string
      name: string
      phone: string
      email: string
      address: string
      type: PartyType
      openingBalancePaise: number
      openingBalanceDirection: KhataEntryType
      notes: string
    }) => updatePartyFn({ data }),
    onSuccess: invalidate,
  })

  const archiveParty = useMutation({
    mutationFn: (data: { id: string; isArchived: boolean }) =>
      setPartyArchivedFn({ data }),
    onSuccess: invalidate,
  })

  const deleteParty = useMutation({
    mutationFn: (data: { id: string }) => deletePartyFn({ data }),
    onSuccess: invalidate,
  })

  return { createParty, updateParty, archiveParty, deleteParty }
}

export function useKhataMutations() {
  const invalidate = useInvalidateFinance()
  const createEntry = useMutation({
    mutationFn: (data: {
      partyId: string
      type: KhataEntryType
      amountPaise: number
      decimalPlaces?: number
      dateKey: string
      description: string
      notes?: string
      syncToCashBook: boolean
    }) => createKhataEntryFn({ data }),
    onSuccess: invalidate,
  })

  const updateEntry = useMutation({
    mutationFn: (data: {
      id: string
      partyId: string
      type: KhataEntryType
      amountPaise: number
      decimalPlaces?: number
      dateKey: string
      description: string
      notes?: string
      syncToCashBook: boolean
    }) => updateKhataEntryFn({ data }),
    onSuccess: invalidate,
  })

  const deleteEntry = useMutation({
    mutationFn: (data: { id: string }) => deleteKhataEntryFn({ data }),
    onSuccess: invalidate,
  })

  return { createEntry, updateEntry, deleteEntry }
}

export function useNoteOptionMutations() {
  const qc = useQueryClient()
  const invalidate = async () => {
    await qc.invalidateQueries({ queryKey: queryKeys.noteOptionsRoot })
  }

  const createOption = useMutation({
    mutationFn: (data: { label: string }) => createNoteOptionFn({ data }),
    onSuccess: invalidate,
  })

  const updateOption = useMutation({
    mutationFn: (data: { id: string; label: string }) =>
      updateNoteOptionFn({ data }),
    onSuccess: invalidate,
  })

  const deleteOption = useMutation({
    mutationFn: (data: { id: string }) => deleteNoteOptionFn({ data }),
    onSuccess: invalidate,
  })

  return { createOption, updateOption, deleteOption }
}

export function useCashMutations() {
  const invalidate = useInvalidateFinance()
  const createEntry = useMutation({
    mutationFn: (data: {
      type: CashEntryType
      amountPaise: number
      dateKey: string
      categoryId: string | null
      categoryName: string
      description: string
      partyId: string | null
      syncToKhata: boolean
    }) => createCashEntryFn({ data }),
    onSuccess: invalidate,
  })

  const updateEntry = useMutation({
    mutationFn: (data: {
      id: string
      type: CashEntryType
      amountPaise: number
      dateKey: string
      categoryId: string | null
      categoryName: string
      description: string
      partyId: string | null
      syncToKhata: boolean
    }) => updateCashEntryFn({ data }),
    onSuccess: invalidate,
  })

  const deleteEntry = useMutation({
    mutationFn: (data: { id: string }) => deleteCashEntryFn({ data }),
    onSuccess: invalidate,
  })

  return { createEntry, updateEntry, deleteEntry }
}

export function useIncomeExpenseMutations() {
  const invalidate = useInvalidateFinance()
  const createIncome = useMutation({
    mutationFn: (data: {
      amountPaise: number
      dateKey: string
      categoryId: string | null
      categoryName: string
      description: string
      syncToCashBook: boolean
    }) => createIncomeFn({ data }),
    onSuccess: invalidate,
  })

  const updateIncome = useMutation({
    mutationFn: (data: {
      id: string
      amountPaise: number
      dateKey: string
      categoryId: string | null
      categoryName: string
      description: string
      syncToCashBook: boolean
    }) => updateIncomeFn({ data }),
    onSuccess: invalidate,
  })

  const deleteIncome = useMutation({
    mutationFn: (data: { id: string }) => deleteIncomeFn({ data }),
    onSuccess: invalidate,
  })

  const createExpense = useMutation({
    mutationFn: (data: {
      amountPaise: number
      dateKey: string
      categoryId: string | null
      categoryName: string
      description: string
      isRecurring: boolean
      recurringInterval: RecurringInterval | null
      syncToCashBook: boolean
    }) => createExpenseFn({ data }),
    onSuccess: invalidate,
  })

  const updateExpense = useMutation({
    mutationFn: (data: {
      id: string
      amountPaise: number
      dateKey: string
      categoryId: string | null
      categoryName: string
      description: string
      isRecurring: boolean
      recurringInterval: RecurringInterval | null
      syncToCashBook: boolean
    }) => updateExpenseFn({ data }),
    onSuccess: invalidate,
  })

  const deleteExpense = useMutation({
    mutationFn: (data: { id: string }) => deleteExpenseFn({ data }),
    onSuccess: invalidate,
  })

  return {
    createIncome,
    updateIncome,
    deleteIncome,
    createExpense,
    updateExpense,
    deleteExpense,
  }
}

export function useCategoryMutations() {
  const qc = useQueryClient()
  const invalidate = async () => {
    await qc.invalidateQueries({ queryKey: queryKeys.categoriesRoot })
  }

  const createCategory = useMutation({
    mutationFn: (data: { name: string; scope: CategoryScope; color: string }) =>
      createCategoryFn({ data }),
    onSuccess: invalidate,
  })

  const updateCategory = useMutation({
    mutationFn: (data: {
      id: string
      name: string
      scope: CategoryScope
      color: string
    }) => updateCategoryFn({ data }),
    onSuccess: invalidate,
  })

  const deleteCategory = useMutation({
    mutationFn: (data: { id: string }) => deleteCategoryFn({ data }),
    onSuccess: invalidate,
  })

  return { createCategory, updateCategory, deleteCategory }
}

export function useReminderMutations() {
  const invalidate = useInvalidateFinance()
  const createReminder = useMutation({
    mutationFn: (data: {
      partyId: string
      amountPaise: number
      dueDateKey: string
      direction: 'receivable' | 'payable'
      notes: string
    }) => createReminderFn({ data }),
    onSuccess: invalidate,
  })

  const updateReminder = useMutation({
    mutationFn: (data: {
      id: string
      partyId: string
      amountPaise: number
      dueDateKey: string
      direction: 'receivable' | 'payable'
      notes: string
    }) => updateReminderFn({ data }),
    onSuccess: invalidate,
  })

  const toggleCompleted = useMutation({
    mutationFn: (data: { id: string; completed: boolean }) =>
      setReminderCompletedFn({ data }),
    onSuccess: invalidate,
  })

  const deleteReminder = useMutation({
    mutationFn: (data: { id: string }) => deleteReminderFn({ data }),
    onSuccess: invalidate,
  })

  return { createReminder, updateReminder, toggleCompleted, deleteReminder }
}

export function useDeleteUnifiedTransactionMutation() {
  const invalidate = useInvalidateFinance()
  return useMutation({
    mutationFn: (data: { source: UnifiedTransactionSource; id: string }) =>
      deleteUnifiedTransactionFn({ data }),
    onSuccess: invalidate,
  })
}
