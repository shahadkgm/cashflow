import type { CategoryScope, ChartGranularity } from '@/shared/types/finance'

export const queryKeys = {
  session: ['auth', 'session'] as const,
  dashboardSummary: ['dashboard', 'summary'] as const,
  dashboardChart: (granularity: ChartGranularity) =>
    ['dashboard', 'chart', granularity] as const,
  partiesRoot: ['parties'] as const,
  partiesList: (filters: Record<string, unknown>) =>
    ['parties', 'list', filters] as const,
  partyDetail: (partyId: string) => ['parties', 'detail', partyId] as const,
  khataRoot: ['khata'] as const,
  partyLedger: (partyId: string, filters: Record<string, unknown>) =>
    ['khata', 'ledger', partyId, filters] as const,
  cashRoot: ['cash'] as const,
  cashSummary: ['cash', 'summary'] as const,
  cashDaily: (dateKey: string) => ['cash', 'daily', dateKey] as const,
  cashList: (filters: Record<string, unknown>) =>
    ['cash', 'list', filters] as const,
  incomeRoot: ['income'] as const,
  incomeList: (filters: Record<string, unknown>) =>
    ['income', 'list', filters] as const,
  expenseRoot: ['expenses'] as const,
  expenseList: (filters: Record<string, unknown>) =>
    ['expenses', 'list', filters] as const,
  transactionsRoot: ['transactions'] as const,
  transactionsList: (filters: Record<string, unknown>) =>
    ['transactions', 'list', filters] as const,
  categoriesRoot: ['categories'] as const,
  categoriesList: (scope?: CategoryScope) =>
    ['categories', 'list', scope ?? 'all'] as const,
  noteOptionsRoot: ['noteOptions'] as const,
  remindersRoot: ['reminders'] as const,
  reportsRoot: ['reports'] as const,
  reportsOverview: (filters: Record<string, unknown>) =>
    ['reports', 'overview', filters] as const,
}
