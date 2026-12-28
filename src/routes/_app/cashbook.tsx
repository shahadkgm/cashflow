import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Download,
  Edit2,
  FileDown,
  List,
  Search,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { CashEntryFormModal } from '@/client/components/forms/CashEntryFormModal'
import { useDebouncedValue } from '@/client/hooks/useDebouncedValue'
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
  cashListQueryOptions,
  cashSummaryQueryOptions,
  categoriesListQueryOptions,
  dailyCashLedgerQueryOptions,
  useCashMutations,
} from '@/client/queries/financeQueries'
import { downloadCashBookPdf, downloadCsvFile } from '@/client/utils/download'
import type { CashEntryDTO, CashEntryType } from '@/shared/types/finance'
import { formatDisplayDate, getTodayISTDateKey } from '@/shared/utils/date'
import { formatINR, paiseToRupeesString } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/cashbook')({
  component: CashBookPage,
})

function CashBookPage() {
  const [viewTab, setViewTab] = useState<'list' | 'daily'>('list')
  const [dailyDateKey, setDailyDateKey] = useState(getTodayISTDateKey())

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 350)
  const [typeFilter, setTypeFilter] = useState<'all' | CashEntryType>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [startDateKey, setStartDateKey] = useState('')
  const [endDateKey, setEndDateKey] = useState('')
  const [page, setPage] = useState(1)

  const [modalOpen, setModalOpen] = useState(false)
  const [defaultType, setDefaultType] = useState<CashEntryType>('cash_in')
  const [editingEntry, setEditingEntry] = useState<CashEntryDTO | null>(null)
  const [deletingEntry, setDeletingEntry] = useState<CashEntryDTO | null>(null)

  const summaryQuery = useQuery(cashSummaryQueryOptions())
  const categoriesQuery = useQuery(categoriesListQueryOptions('cashbook'))
  const listQuery = useQuery({
    ...cashListQueryOptions({
      search: debouncedSearch || undefined,
      type: typeFilter,
      categoryName: categoryFilter === 'all' ? undefined : categoryFilter,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
      page,
      pageSize: 15,
    }),
    placeholderData: keepPreviousData,
  })
  const dailyQuery = useQuery(dailyCashLedgerQueryOptions(dailyDateKey))
  const { deleteEntry } = useCashMutations()

  if (summaryQuery.isLoading) {
    return <PageLoadingSkeleton />
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <ErrorState
        message={summaryQuery.error?.message}
        onRetry={() => summaryQuery.refetch()}
      />
    )
  }

  const summary = summaryQuery.data
  const categories = categoriesQuery.data ?? []

  const handleExportCsv = () => {
    const rows = listQuery.data?.items ?? []
    downloadCsvFile(
      `cashbook-${getTodayISTDateKey()}.csv`,
      [
        'Date',
        'Type',
        'Category',
        'Description',
        'Linked Party',
        'Amount (INR)',
      ],
      rows.map((r) => [
        r.dateKey,
        r.type === 'cash_in' ? 'Cash In' : 'Cash Out',
        r.categoryName,
        r.description,
        r.partyName ?? '',
        paiseToRupeesString(r.amountPaise),
      ]),
    )
    toast.success('CashBook CSV exported')
  }

  const handleDownloadPdf = () => {
    downloadCashBookPdf({
      entries: listQuery.data?.items ?? [],
      summary,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
    })
    toast.success('CashBook PDF downloaded')
  }

  const handleConfirmDelete = async () => {
    if (!deletingEntry) return
    try {
      await deleteEntry.mutateAsync({ id: deletingEntry.id })
      toast.success('CashBook entry deleted')
      setDeletingEntry(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete entry')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            CashBook — Daily Money Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track daily Cash In, Cash Out, opening & closing balances
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<FileDown className="h-3.5 w-3.5" />}
            onClick={handleDownloadPdf}
          >
            Download PDF
          </Button>
          <Button
            size="sm"
            variant="success"
            leftIcon={<ArrowDownLeft className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingEntry(null)
              setDefaultType('cash_in')
              setModalOpen(true)
            }}
          >
            Cash In
          </Button>
          <Button
            size="sm"
            variant="danger"
            leftIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingEntry(null)
              setDefaultType('cash_out')
              setModalOpen(true)
            }}
          >
            Cash Out
          </Button>
        </div>
      </div>

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <SummaryStat
          label="Current Balance"
          value={formatINR(summary.currentCashBalancePaise)}
          tone={summary.currentCashBalancePaise >= 0 ? 'brand' : 'red'}
        />
        <SummaryStat
          label="Today's Cash In"
          value={formatINR(summary.todayCashInPaise)}
          tone="green"
        />
        <SummaryStat
          label="Today's Cash Out"
          value={formatINR(summary.todayCashOutPaise)}
          tone="red"
        />
        <SummaryStat
          label="Today's Net Flow"
          value={formatINR(summary.todayNetCashFlowPaise, { showSign: true })}
          tone={summary.todayNetCashFlowPaise >= 0 ? 'green' : 'red'}
        />
        <SummaryStat
          label="Monthly Cash In"
          value={formatINR(summary.monthCashInPaise)}
          tone="green"
        />
        <SummaryStat
          label="Monthly Cash Out"
          value={formatINR(summary.monthCashOutPaise)}
          tone="red"
        />
      </div>

      {/* View Switcher */}
      <div className="flex items-center gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setViewTab('list')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              viewTab === 'list'
                ? 'bg-[#5537EE] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            All Transactions
          </button>
          <button
            type="button"
            onClick={() => setViewTab('daily')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              viewTab === 'daily'
                ? 'bg-[#5537EE] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Daily CashBook View
          </button>
        </div>
      </div>

      {viewTab === 'list' ? (
        <>
          <Card className="p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(1)
                  }}
                  placeholder="Search description or category..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as 'all' | CashEntryType)
                  setPage(1)
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="all">All Types</option>
                <option value="cash_in">Cash In</option>
                <option value="cash_out">Cash Out</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value)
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
                  aria-label="Start date"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="date"
                  value={endDateKey}
                  onChange={(e) => {
                    setEndDateKey(e.target.value)
                    setPage(1)
                  }}
                  aria-label="End date"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>CashBook Transactions</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {listQuery.isLoading ? (
                <div className="p-5">
                  <PageLoadingSkeleton />
                </div>
              ) : listQuery.isError || !listQuery.data ? (
                <div className="p-5">
                  <ErrorState message={listQuery.error?.message} />
                </div>
              ) : listQuery.data.items.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No CashBook entries found"
                    description="Record your first Cash In or Cash Out entry to track daily cash flow."
                  />
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto px-5 py-2">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                          <th className="py-3 font-medium">Date</th>
                          <th className="py-3 font-medium">Description</th>
                          <th className="py-3 font-medium">Category</th>
                          <th className="py-3 font-medium">Type</th>
                          <th className="py-3 text-right font-medium">Amount</th>
                          <th className="py-3 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {listQuery.data.items.map((entry) => (
                          <tr key={entry.id}>
                            <td className="py-3 whitespace-nowrap text-slate-500">
                              {formatDisplayDate(entry.dateKey)}
                            </td>
                            <td className="py-3">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {entry.description || '—'}
                              </div>
                              <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px]">
                                {entry.partyName && (
                                  <Badge tone="brand">Party: {entry.partyName}</Badge>
                                )}
                                {entry.linkedSourceType && (
                                  <Badge tone="neutral">
                                    Linked ({entry.linkedSourceType})
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td className="py-3 text-slate-600 dark:text-slate-300">
                              {entry.categoryName}
                            </td>
                            <td className="py-3">
                              <Badge
                                tone={entry.type === 'cash_in' ? 'green' : 'red'}
                              >
                                {entry.type === 'cash_in' ? 'Cash In' : 'Cash Out'}
                              </Badge>
                            </td>
                            <td
                              className={`py-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                                entry.type === 'cash_in'
                                  ? 'text-emerald-600'
                                  : 'text-rose-600'
                              }`}
                            >
                              {entry.type === 'cash_in' ? '+' : '-'}
                              {formatINR(entry.amountPaise)}
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingEntry(entry)
                                    setModalOpen(true)
                                  }}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingEntry(entry)}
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
                    page={listQuery.data.page}
                    totalPages={listQuery.data.totalPages}
                    total={listQuery.data.total}
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>
                Daily Ledger — {formatDisplayDate(dailyDateKey)}
              </CardTitle>
              <p className="text-xs text-slate-500">
                Opening balance carried forward from prior dates + day movements = closing balance
              </p>
            </div>
            <input
              type="date"
              value={dailyDateKey}
              onChange={(e) => setDailyDateKey(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </CardHeader>
          <CardContent>
            {dailyQuery.isLoading ? (
              <PageLoadingSkeleton />
            ) : dailyQuery.isError || !dailyQuery.data ? (
              <ErrorState message={dailyQuery.error?.message} />
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <SummaryStat
                    label="Opening Balance"
                    value={formatINR(dailyQuery.data.openingBalancePaise)}
                    tone="brand"
                  />
                  <SummaryStat
                    label="Total Cash In"
                    value={formatINR(dailyQuery.data.totalCashInPaise)}
                    tone="green"
                  />
                  <SummaryStat
                    label="Total Cash Out"
                    value={formatINR(dailyQuery.data.totalCashOutPaise)}
                    tone="red"
                  />
                  <SummaryStat
                    label="Closing Balance"
                    value={formatINR(dailyQuery.data.closingBalancePaise)}
                    tone={
                      dailyQuery.data.closingBalancePaise >= 0 ? 'green' : 'red'
                    }
                  />
                </div>

                {dailyQuery.data.entries.length === 0 ? (
                  <EmptyState
                    title="No cash transactions on this date"
                    description="Pick another date or add a Cash In / Cash Out entry for this day."
                  />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {dailyQuery.data.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between py-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {entry.description || entry.categoryName}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {entry.categoryName}
                            {entry.partyName ? ` • ${entry.partyName}` : ''}
                          </div>
                        </div>
                        <div
                          className={`font-bold tabular-nums ${
                            entry.type === 'cash_in'
                              ? 'text-emerald-600'
                              : 'text-rose-600'
                          }`}
                        >
                          {entry.type === 'cash_in' ? '+' : '-'}
                          {formatINR(entry.amountPaise)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <CashEntryFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultType={defaultType}
        editingEntry={editingEntry}
      />

      <ConfirmDialog
        open={Boolean(deletingEntry)}
        onClose={() => setDeletingEntry(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteEntry.isPending}
        title="Delete CashBook Entry"
        message="Are you sure you want to delete this CashBook entry? Your cash balance will be recalculated immediately."
      />
    </div>
  )
}

function SummaryStat({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'green' | 'red' | 'brand'
}) {
  const color =
    tone === 'green'
      ? 'text-emerald-600'
      : tone === 'red'
        ? 'text-rose-600'
        : 'text-[#5537EE] dark:text-indigo-300'
  return (
    <Card className="p-4">
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className={`mt-1.5 text-lg font-bold tabular-nums ${color}`}>
        {value}
      </div>
    </Card>
  )
}
