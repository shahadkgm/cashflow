import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Download, Edit2, Plus, Repeat, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useDebouncedValue } from '@/client/hooks/useDebouncedValue'
import { IncomeExpenseFormModal } from '@/client/components/forms/IncomeExpenseFormModal'
import { Badge } from '@/client/components/ui/Badge'
import { Button } from '@/client/components/ui/Button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/client/components/ui/Card'
import { ConfirmDialog } from '@/client/components/ui/ConfirmDialog'
import {
  EmptyState,
  ErrorState,
  PageLoadingSkeleton,
  Pagination,
} from '@/client/components/ui/States'
import {
  categoriesListQueryOptions,
  expenseListQueryOptions,
  useIncomeExpenseMutations,
} from '@/client/queries/financeQueries'
import { downloadCsvFile } from '@/client/utils/download'
import type { ExpenseEntryDTO } from '@/shared/types/finance'
import { formatDisplayDate, getTodayISTDateKey } from '@/shared/utils/date'
import { formatINR, paiseToRupeesString } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/expenses')({
  component: ExpensesPage,
})

function ExpensesPage() {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 350)
  const [categoryName, setCategoryName] = useState('all')
  const [startDateKey, setStartDateKey] = useState('')
  const [endDateKey, setEndDateKey] = useState('')
  const [page, setPage] = useState(1)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ExpenseEntryDTO | null>(null)
  const [deletingItem, setDeletingItem] = useState<ExpenseEntryDTO | null>(null)

  const categoriesQuery = useQuery(categoriesListQueryOptions('expense'))
  const expenseQuery = useQuery({
    ...expenseListQueryOptions({
      search: debouncedSearch || undefined,
      categoryName: categoryName === 'all' ? undefined : categoryName,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
      page,
      pageSize: 15,
    }),
    placeholderData: keepPreviousData,
  })
  const { deleteExpense } = useIncomeExpenseMutations()

  if (expenseQuery.isLoading) return <PageLoadingSkeleton />
  if (expenseQuery.isError || !expenseQuery.data) {
    return (
      <ErrorState
        message={expenseQuery.error?.message}
        onRetry={() => expenseQuery.refetch()}
      />
    )
  }

  const data = expenseQuery.data
  const categories = categoriesQuery.data ?? []

  const handleExport = () => {
    downloadCsvFile(
      `expenses-${getTodayISTDateKey()}.csv`,
      [
        'Date',
        'Category',
        'Description',
        'Recurring',
        'Amount (INR)',
      ],
      data.items.map((item) => [
        item.dateKey,
        item.categoryName,
        item.description,
        item.isRecurring ? item.recurringInterval ?? 'Yes' : 'No',
        paiseToRupeesString(item.amountPaise),
      ]),
    )
    toast.success('Expense report exported')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Expense Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Categorize spending, monitor recurring bills, and spot top expense drivers
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleExport}
          >
            Export CSV
          </Button>
          <Button
            size="sm"
            variant="danger"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingItem(null)
              setModalOpen(true)
            }}
          >
            Record Expense
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="text-xs font-medium text-slate-500">
            Expenses This Month
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-600 tabular-nums">
            {formatINR(data.monthlyTotalPaise)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-slate-500">
            Expenses This Year
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatINR(data.yearlyTotalPaise)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-slate-500">
            Highest Spending Categories (This Month)
          </div>
          {data.highestSpendingCategories.length === 0 ? (
            <div className="mt-2 text-xs text-slate-400">No expenses yet this month</div>
          ) : (
            <div className="mt-2.5 space-y-1.5">
              {data.highestSpendingCategories.slice(0, 3).map((cat) => (
                <div
                  key={cat.categoryName}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {cat.categoryName}
                  </span>
                  <span className="font-semibold tabular-nums text-rose-600">
                    {formatINR(cat.amountPaise)} ({cat.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search expense description or category..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <select
            value={categoryName}
            onChange={(e) => {
              setCategoryName(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex gap-1.5">
            <input
              type="date"
              value={startDateKey}
              onChange={(e) => {
                setStartDateKey(e.target.value)
                setPage(1)
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="date"
              value={endDateKey}
              onChange={(e) => {
                setEndDateKey(e.target.value)
                setPage(1)
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Expense History ({data.total})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.items.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No expenses recorded"
                description="Log daily spending and recurring bills to understand where your money goes."
                action={
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setEditingItem(null)
                      setModalOpen(true)
                    }}
                  >
                    + Record Expense
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto px-5 py-2">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                      <th className="py-3 font-medium">Date</th>
                      <th className="py-3 font-medium">Category</th>
                      <th className="py-3 font-medium">Description</th>
                      <th className="py-3 text-right font-medium">Amount</th>
                      <th className="py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 whitespace-nowrap text-slate-500">
                          {formatDisplayDate(item.dateKey)}
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-1.5">
                            <Badge tone="red">{item.categoryName}</Badge>
                            {item.isRecurring && (
                              <Badge tone="brand">
                                <Repeat className="h-3 w-3" />
                                {item.recurringInterval ?? 'Recurring'}
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {item.description || '—'}
                          </div>
                          {item.linkedCashEntryId && (
                            <div className="text-[10px] text-slate-400">
                              Synced with CashBook
                            </div>
                          )}
                        </td>
                        <td className="py-3 text-right font-semibold tabular-nums text-rose-600">
                          -{formatINR(item.amountPaise)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item)
                                setModalOpen(true)
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingItem(item)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                total={data.total}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <IncomeExpenseFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        mode="expense"
        editingExpense={editingItem}
      />

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={async () => {
          if (!deletingItem) return
          await deleteExpense.mutateAsync({ id: deletingItem.id })
          toast.success('Expense entry deleted')
          setDeletingItem(null)
        }}
        loading={deleteExpense.isPending}
        title="Delete Expense Entry"
        message="Deleting this expense entry will also remove its linked CashBook entry if synced."
      />
    </div>
  )
}
