import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Eye,
  FileDown,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/client/components/ui/Badge'
import { Button } from '@/client/components/ui/Button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/client/components/ui/Card'
import { ConfirmDialog } from '@/client/components/ui/ConfirmDialog'
import { Modal } from '@/client/components/ui/Modal'
import {
  EmptyState,
  ErrorState,
  PageLoadingSkeleton,
  Pagination,
} from '@/client/components/ui/States'
import {
  categoriesListQueryOptions,
  partiesListQueryOptions,
  unifiedTransactionsQueryOptions,
  useDeleteUnifiedTransactionMutation,
} from '@/client/queries/financeQueries'
import { useDebouncedValue } from '@/client/hooks/useDebouncedValue'
import { useUIStore } from '@/client/store/uiStore'
import { downloadCsvFile, downloadTransactionsPdf } from '@/client/utils/download'
import type {
  UnifiedTransactionDTO,
  UnifiedTransactionSource,
} from '@/shared/types/finance'
import {
  formatDateTimeIST,
  formatDisplayDate,
  getTodayISTDateKey,
} from '@/shared/utils/date'
import { formatINR, paiseToRupeesString } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/transactions')({
  component: TransactionsPage,
})

function TransactionsPage() {
  const { openQuickModal } = useUIStore()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 350)
  const [source, setSource] = useState<'all' | UnifiedTransactionSource>('all')
  const [flow, setFlow] = useState<'all' | 'inflow' | 'outflow'>('all')
  const [partyId, setPartyId] = useState('')
  const [categoryName, setCategoryName] = useState('all')
  const [startDateKey, setStartDateKey] = useState('')
  const [endDateKey, setEndDateKey] = useState('')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')
  const [page, setPage] = useState(1)

  const [viewingTx, setViewingTx] = useState<UnifiedTransactionDTO | null>(null)
  const [deletingTx, setDeletingTx] = useState<UnifiedTransactionDTO | null>(null)

  const partiesQuery = useQuery(
    partiesListQueryOptions({ type: 'all', includeArchived: true }),
  )
  const categoriesQuery = useQuery(categoriesListQueryOptions())
  const txQuery = useQuery({
    ...unifiedTransactionsQueryOptions({
      search: debouncedSearch || undefined,
      source,
      flow,
      partyId: partyId || undefined,
      categoryName: categoryName === 'all' ? undefined : categoryName,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
      sortOrder,
      page,
      pageSize: 20,
    }),
    placeholderData: keepPreviousData,
  })
  const deleteTx = useDeleteUnifiedTransactionMutation()

  const parties = partiesQuery.data?.parties ?? []
  const uniqueCategoryNames = Array.from(
    new Set((categoriesQuery.data ?? []).map((c) => c.name)),
  ).sort()

  const handleExport = () => {
    const items = txQuery.data?.items ?? []
    downloadCsvFile(
      `transactions-${getTodayISTDateKey()}.csv`,
      [
        'Date',
        'Source',
        'Type',
        'Flow',
        'Description',
        'Party',
        'Category',
        'Amount (INR)',
        'Linked CashBook',
      ],
      items.map((t) => [
        t.dateKey,
        t.source,
        t.subTypeLabel,
        t.flow,
        t.description,
        t.partyName ?? '',
        t.categoryName ?? '',
        paiseToRupeesString(t.amountPaise),
        t.isLinkedWithCashBook ? 'Yes' : 'No',
      ]),
    )
    toast.success('Transactions CSV exported')
  }

  const handleDownloadPdf = () => {
    downloadTransactionsPdf({
      transactions: txQuery.data?.items ?? [],
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
    })
    toast.success('Transactions PDF downloaded')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            All Transactions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Centralized activity feed across KhataBook, CashBook, Income & Expenses — automatically deduplicated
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
            variant="outline"
            leftIcon={<FileDown className="h-3.5 w-3.5" />}
            onClick={handleDownloadPdf}
          >
            Download PDF
          </Button>
          <Button
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => openQuickModal('transaction')}
          >
            Add Transaction
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search description, party, category..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <select
            value={source}
            onChange={(e) => {
              setSource(e.target.value as 'all' | UnifiedTransactionSource)
              setPage(1)
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="all">All Modules (Deduplicated)</option>
            <option value="khata">KhataBook Only</option>
            <option value="cashbook">CashBook Only</option>
            <option value="income">Income Only</option>
            <option value="expense">Expenses Only</option>
          </select>

          <select
            value={flow}
            onChange={(e) => {
              setFlow(e.target.value as 'all' | 'inflow' | 'outflow')
              setPage(1)
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="all">All Flows (In & Out)</option>
            <option value="inflow">Incoming / Inflow</option>
            <option value="outflow">Outgoing / Outflow</option>
          </select>

          <select
            value={partyId}
            onChange={(e) => {
              setPartyId(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Parties</option>
            {parties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.type})
              </option>
            ))}
          </select>

          <select
            value={categoryName}
            onChange={(e) => {
              setCategoryName(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="all">All Categories</option>
            {uniqueCategoryNames.map((name) => (
              <option key={name} value={name}>
                {name}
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
              aria-label="From date"
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="date"
              value={endDateKey}
              onChange={(e) => {
                setEndDateKey(e.target.value)
                setPage(1)
              }}
              aria-label="To date"
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
          </select>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Consolidated Ledger ({txQuery.data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {txQuery.isLoading ? (
            <div className="p-5">
              <PageLoadingSkeleton />
            </div>
          ) : txQuery.isError || !txQuery.data ? (
            <div className="p-5">
              <ErrorState
                message={txQuery.error?.message}
                onRetry={() => txQuery.refetch()}
              />
            </div>
          ) : txQuery.data.items.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No matching transactions"
                description="Try adjusting your filters or record a new transaction."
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
                      <th className="py-3 font-medium">Type</th>
                      <th className="py-3 font-medium">Category / Party</th>
                      <th className="py-3 text-right font-medium">Amount</th>
                      <th className="py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {txQuery.data.items.map((tx) => (
                      <tr key={`${tx.source}-${tx.id}`}>
                        <td className="py-3 whitespace-nowrap text-slate-500">
                          {formatDisplayDate(tx.dateKey)}
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                                tx.flow === 'inflow'
                                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60'
                                  : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60'
                              }`}
                            >
                              {tx.flow === 'inflow' ? (
                                <ArrowDownLeft className="h-3.5 w-3.5" />
                              ) : (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <div>
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {tx.description}
                              </div>
                              {tx.isLinkedWithCashBook && (
                                <span className="text-[10px] text-[#5537EE]">
                                  Synced with CashBook (no double-count)
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3">
                          <Badge
                            tone={
                              tx.source === 'income'
                                ? 'green'
                                : tx.source === 'expense'
                                  ? 'red'
                                  : tx.source === 'khata'
                                    ? 'brand'
                                    : 'blue'
                            }
                          >
                            {tx.subTypeLabel}
                          </Badge>
                        </td>
                        <td className="py-3 text-slate-600 dark:text-slate-300">
                          {tx.partyId && tx.partyName ? (
                            <Link
                              to="/khata/$partyId"
                              params={{ partyId: tx.partyId }}
                              className="font-medium text-[#5537EE] hover:underline"
                            >
                              {tx.partyName}
                            </Link>
                          ) : (
                            <span>{tx.categoryName ?? '—'}</span>
                          )}
                        </td>
                        <td
                          className={`py-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                            tx.flow === 'inflow'
                              ? 'text-emerald-600'
                              : 'text-rose-600'
                          }`}
                        >
                          {tx.flow === 'inflow' ? '+' : '-'}
                          {formatINR(tx.amountPaise)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingTx(tx)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTx(tx)}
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
                page={txQuery.data.page}
                totalPages={txQuery.data.totalPages}
                total={txQuery.data.total}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(viewingTx)}
        onClose={() => setViewingTx(null)}
        title="Transaction Details"
      >
        {viewingTx && (
          <div className="space-y-2.5 text-xs">
            <Row label="Module" value={viewingTx.source.toUpperCase()} />
            <Row label="Type" value={viewingTx.subTypeLabel} />
            <Row
              label="Amount"
              value={`${viewingTx.flow === 'inflow' ? '+' : '-'}${formatINR(viewingTx.amountPaise)}`}
            />
            <Row label="Date" value={formatDisplayDate(viewingTx.dateKey)} />
            <Row label="Category" value={viewingTx.categoryName ?? '—'} />
            <Row label="Party" value={viewingTx.partyName ?? '—'} />
            <Row label="Description" value={viewingTx.description} />
            <Row
              label="CashBook Sync"
              value={viewingTx.isLinkedWithCashBook ? 'Synced' : 'Standalone'}
            />
            <Row
              label="Recorded At"
              value={formatDateTimeIST(viewingTx.createdAt)}
            />
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        onConfirm={async () => {
          if (!deletingTx) return
          await deleteTx.mutateAsync({
            source: deletingTx.source,
            id: deletingTx.id,
          })
          toast.success('Transaction reversed and deleted')
          setDeletingTx(null)
        }}
        loading={deleteTx.isPending}
        title="Reverse & Delete Transaction"
        confirmLabel="Reverse Transaction"
        message="This will delete the selected transaction and also reverse any linked CashBook entry so your balances remain accurate."
      />
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900 dark:text-slate-100">
        {value}
      </span>
    </div>
  )
}
