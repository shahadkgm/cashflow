import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  Archive,
  ArchiveRestore,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  Eye,
  FileDown,
  Filter,
  Mail,
  MapPin,
  Phone,
  Search,
  Trash2,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { KhataEntryFormModal } from '@/client/components/forms/KhataEntryFormModal'
import { PartyFormModal } from '@/client/components/forms/PartyFormModal'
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
import { downloadCsvFile, downloadPartyLedgerPdf } from '@/client/utils/download'
import {
  partyLedgerQueryOptions,
  useKhataMutations,
  usePartyMutations,
} from '@/client/queries/financeQueries'
import type { KhataEntryDTO, KhataEntryType } from '@/shared/types/finance'
import {
  addDaysToDateKey,
  formatDateTimeIST,
  formatDisplayDate,
  getTodayISTDateKey,
} from '@/shared/utils/date'
import { formatINR, paiseToRupeesString } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/khata/$partyId')({
  component: PartyLedgerDetailPage,
})

function PartyLedgerDetailPage() {
  const { partyId } = Route.useParams()
  const navigate = useNavigate()
  const todayKey = getTodayISTDateKey()
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [startDateKey, setStartDateKey] = useState('')
  const [endDateKey, setEndDateKey] = useState('')
  const [page, setPage] = useState(1)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [showCategories, setShowCategories] = useState(false)
  const [entryModalOpen, setEntryModalOpen] = useState(false)
  const [entryDefaultType, setEntryDefaultType] = useState<KhataEntryType>('you_gave')
  const [editingEntry, setEditingEntry] = useState<KhataEntryDTO | null>(null)
  const [viewingEntry, setViewingEntry] = useState<KhataEntryDTO | null>(null)
  const [deletingEntry, setDeletingEntry] = useState<KhataEntryDTO | null>(null)
  const [partyModalOpen, setPartyModalOpen] = useState(false)
  const [deletingParty, setDeletingParty] = useState(false)
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressTriggeredRef = useRef(false)

  const ledgerQuery = useQuery(
    partyLedgerQueryOptions({
      partyId,
      search: search || undefined,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
    }),
  )
  const { deleteEntry } = useKhataMutations()
  const { archiveParty, deleteParty } = usePartyMutations()

  if (ledgerQuery.isLoading) {
    return <PageLoadingSkeleton />
  }

  if (ledgerQuery.isError || !ledgerQuery.data) {
    return (
      <ErrorState
        message={ledgerQuery.error?.message}
        onRetry={() => ledgerQuery.refetch()}
      />
    )
  }

  const { party, entries } = ledgerQuery.data
  const categoryOptions = Array.from(
    new Set(entries.map((e) => e.description || 'Uncategorized')),
  ).sort((a, b) => a.localeCompare(b))
  const visibleEntries =
    categoryFilter === 'all'
      ? entries
      : entries.filter(
          (e) => (e.description || 'Uncategorized') === categoryFilter,
        )

  const categoryMap = new Map<
    string,
    {
      category: string
      totalYouGotPaise: number
      totalYouGavePaise: number
      entryCount: number
      maxDecimalPlaces: number
    }
  >()
  for (const e of entries) {
    const cat = e.description || 'Uncategorized'
    const cur = categoryMap.get(cat) ?? {
      category: cat,
      totalYouGotPaise: 0,
      totalYouGavePaise: 0,
      entryCount: 0,
      maxDecimalPlaces: 2,
    }
    if (e.type === 'you_got') cur.totalYouGotPaise += e.amountPaise
    else cur.totalYouGavePaise += e.amountPaise
    cur.entryCount += 1
    cur.maxDecimalPlaces = Math.max(cur.maxDecimalPlaces, e.decimalPlaces ?? 2)
    categoryMap.set(cat, cur)
  }
  const categorySummaries = Array.from(categoryMap.values()).sort((a, b) =>
    a.category.localeCompare(b.category),
  )

  const hasActiveFilter = Boolean(
    startDateKey || endDateKey || categoryFilter !== 'all' || search.trim(),
  )
  const isTodayMode = startDateKey === todayKey && endDateKey === todayKey
  const isAllTimeMode = !hasActiveFilter
  const periodCashInPaise = visibleEntries
    .filter((e) => e.type === 'you_got')
    .reduce((sum, e) => sum + e.amountPaise, 0)
  const periodCashOutPaise = visibleEntries
    .filter((e) => e.type === 'you_gave')
    .reduce((sum, e) => sum + e.amountPaise, 0)
  const displayCashInPaise = hasActiveFilter
    ? periodCashInPaise
    : party.totalYouGotPaise
  const displayCashOutPaise = hasActiveFilter
    ? periodCashOutPaise
    : party.totalYouGavePaise
  const net = hasActiveFilter
    ? periodCashInPaise - periodCashOutPaise
    : party.netBalancePaise
  const periodDecimals = visibleEntries.reduce(
    (max, e) => Math.max(max, e.decimalPlaces ?? 2),
    2,
  )
  const overallDecimals = Math.max(party.maxDecimalPlaces ?? 2, periodDecimals)
  const cashInDecimals = hasActiveFilter
    ? visibleEntries
        .filter((e) => e.type === 'you_got')
        .reduce((max, e) => Math.max(max, e.decimalPlaces ?? 2), 2)
    : overallDecimals
  const cashOutDecimals = hasActiveFilter
    ? visibleEntries
        .filter((e) => e.type === 'you_gave')
        .reduce((max, e) => Math.max(max, e.decimalPlaces ?? 2), 2)
    : overallDecimals
  const balanceDecimals = hasActiveFilter ? periodDecimals : overallDecimals

  const baseDateLabel = isTodayMode
    ? `Today (${formatDisplayDate(todayKey)})`
    : !startDateKey && !endDateKey
      ? 'All time'
      : startDateKey && startDateKey === endDateKey
        ? formatDisplayDate(startDateKey)
        : `${startDateKey ? formatDisplayDate(startDateKey) : 'Start'} – ${endDateKey ? formatDisplayDate(endDateKey) : 'Now'}`

  const filterSuffixes: string[] = []
  if (categoryFilter !== 'all') filterSuffixes.push(categoryFilter)
  if (search.trim()) filterSuffixes.push(`"${search.trim()}"`)
  const dateScopeLabel =
    filterSuffixes.length > 0
      ? `${baseDateLabel} • ${filterSuffixes.join(' • ')}`
      : baseDateLabel

  const shiftDay = (delta: number) => {
    const base = startDateKey || endDateKey || todayKey
    const next = addDaysToDateKey(base, delta)
    setStartDateKey(next)
    setEndDateKey(next)
  }

  const sortedEntries = [...visibleEntries].sort((a, b) => {
    const dateDiff = b.dateKey.localeCompare(a.dateKey)
    if (dateDiff !== 0) return dateDiff
    return b.createdAt.localeCompare(a.createdAt)
  })

  const LEDGER_PAGE_SIZE = 15
  const totalPages = Math.max(1, Math.ceil(sortedEntries.length / LEDGER_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedEntries = sortedEntries.slice(
    (safePage - 1) * LEDGER_PAGE_SIZE,
    safePage * LEDGER_PAGE_SIZE,
  )

  const allVisibleSelected =
    pagedEntries.length > 0 &&
    pagedEntries.every((e) => selectedIds.has(e.id))

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(pagedEntries.map((e) => e.id)))
    }
  }

  const handleBulkDeleteConfirm = async () => {
    if (selectedIds.size === 0) return
    setBulkDeleting(true)
    try {
      const ids = Array.from(selectedIds)
      for (const id of ids) {
        await deleteEntry.mutateAsync({ id })
      }
      toast.success(`Deleted ${ids.length} ${ids.length === 1 ? 'entry' : 'entries'}`)
      setSelectedIds(new Set())
      setSelectionMode(false)
      setBulkDeleteOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete selected entries')
    } finally {
      setBulkDeleting(false)
    }
  }

  const startLongPress = (id: string) => {
    longPressTriggeredRef.current = false
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current)
    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true
      setSelectionMode(true)
      setSelectedIds((prev) => {
        const next = new Set(prev)
        next.add(id)
        return next
      })
    }, 400)
  }

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const exitSelectionMode = () => {
    setSelectionMode(false)
    setSelectedIds(new Set())
  }

  const handleExportCsv = () => {
    const orderedChronological = [...visibleEntries].reverse()
    downloadCsvFile(
      `${party.name.toLowerCase().replaceAll(/\s+/g, '-')}-ledger.csv`,
      [
        'Date',
        'Type',
        'Amount (INR)',
        'Category',
        'Description',
        'Running Balance (INR)',
      ],
      orderedChronological.map((e) => [
        e.dateKey,
        e.type === 'you_got' ? 'Cash In' : 'Cash Out',
        paiseToRupeesString(e.amountPaise, e.decimalPlaces),
        e.description,
        e.notes ?? '',
        paiseToRupeesString(e.runningBalancePaise ?? 0),
      ]),
    )
    toast.success('Party ledger CSV exported')
  }

  const handleDownloadPdf = () => {
    downloadPartyLedgerPdf({
      party,
      entries: visibleEntries,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
    })
    toast.success('Party ledger PDF downloaded')
  }

  const handleDeleteConfirm = async () => {
    if (!deletingEntry) return
    try {
      await deleteEntry.mutateAsync({ id: deletingEntry.id })
      toast.success('Khata entry reversed and deleted')
      setDeletingEntry(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete entry')
    }
  }

  const handleDeletePartyConfirm = async () => {
    try {
      await deleteParty.mutateAsync({ id: party.id })
      toast.success(`${party.name} deleted`)
      setDeletingParty(false)
      navigate({ to: '/khata' })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete party')
    }
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/khata"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#5537EE] dark:text-slate-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Parties
        </Link>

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
          <div className="hidden sm:flex sm:gap-2">
            <Button
              size="sm"
              variant="success"
              leftIcon={<ArrowDownLeft className="h-3.5 w-3.5" />}
              onClick={() => {
                setEditingEntry(null)
                setEntryDefaultType('you_got')
                setEntryModalOpen(true)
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
                setEntryDefaultType('you_gave')
                setEntryModalOpen(true)
              }}
            >
              Cash Out
            </Button>
          </div>
        </div>
      </div>

      {/* Party Profile & Balance Header */}
      <Card className="p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {party.name}
                </h2>
                <Badge tone={party.type === 'customer' ? 'brand' : 'orange'}>
                  {party.type === 'customer' ? 'Customer' : 'Supplier'}
                </Badge>
                {party.isArchived && <Badge tone="neutral">Archived</Badge>}
              </div>
              <div className="no-print flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  title="Edit party"
                  aria-label="Edit party"
                  onClick={() => setPartyModalOpen(true)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title={party.isArchived ? 'Restore party' : 'Archive party'}
                  aria-label={party.isArchived ? 'Restore party' : 'Archive party'}
                  onClick={async () => {
                    try {
                      await archiveParty.mutateAsync({
                        id: party.id,
                        isArchived: !party.isArchived,
                      })
                      toast.success(
                        party.isArchived ? 'Party restored' : 'Party archived',
                      )
                    } catch (err) {
                      toast.error(
                        err instanceof Error
                          ? err.message
                          : 'Failed to update party',
                      )
                    }
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {party.isArchived ? (
                    <ArchiveRestore className="h-4 w-4" />
                  ) : (
                    <Archive className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  title="Delete party"
                  aria-label="Delete party"
                  onClick={() => setDeletingParty(true)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
              {party.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> {party.phone}
                </span>
              )}
              {party.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" /> {party.email}
                </span>
              )}
              {party.address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {party.address}
                </span>
              )}
            </div>
            {party.notes && (
              <p className="mt-2 text-xs text-slate-500">Note: {party.notes}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-[11px] text-slate-500">All-Time Balance</div>
              <div
                className={`mt-1 text-sm font-semibold tabular-nums ${
                  party.netBalancePaise > 0
                    ? 'text-emerald-600'
                    : party.netBalancePaise < 0
                      ? 'text-rose-600'
                      : 'text-slate-600'
                }`}
              >
                {formatINR(party.netBalancePaise, {
                  showSign: true,
                  minDecimals: overallDecimals,
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span
                  className={`font-semibold ${
                    party.netBalancePaise > 0
                      ? 'text-emerald-600'
                      : party.netBalancePaise < 0
                        ? 'text-rose-600'
                        : 'text-slate-400'
                  }`}
                >
                  {party.netBalancePaise > 0
                    ? 'to me'
                    : party.netBalancePaise < 0
                      ? 'to you'
                      : 'Settled'}
                </span>
                <span className="text-[10px] text-slate-400">
                  • Opening:{' '}
                  {party.openingBalancePaise === 0
                    ? formatINR(0)
                    : formatINR(
                        party.openingBalanceDirection === 'you_got'
                          ? party.openingBalancePaise
                          : -party.openingBalancePaise,
                        { showSign: true },
                      )}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-[11px] text-slate-500">
                {isAllTimeMode ? 'Total Cash In' : 'Cash In'}
              </div>
              <div className="mt-1 text-sm font-semibold text-emerald-600 tabular-nums">
                {formatINR(displayCashInPaise, { minDecimals: cashInDecimals })}
              </div>
              <div className="text-[10px] text-slate-400">{dateScopeLabel}</div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-[11px] text-slate-500">
                {isAllTimeMode ? 'Total Cash Out' : 'Cash Out'}
              </div>
              <div className="mt-1 text-sm font-semibold text-rose-600 tabular-nums">
                {formatINR(displayCashOutPaise, { minDecimals: cashOutDecimals })}
              </div>
              <div className="text-[10px] text-slate-400">{dateScopeLabel}</div>
            </div>
            <div
              className={`rounded-xl border p-3 ${
                net > 0
                  ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                  : net < 0
                    ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30'
                    : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40'
              }`}
            >
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                Balance (Cash In − Out)
              </div>
              <div
                className={`mt-1 text-sm font-bold tabular-nums ${
                  net > 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : net < 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-slate-600'
                }`}
              >
                {formatINR(net, { showSign: true, minDecimals: balanceDecimals })}
              </div>
              <div
                className={`text-sm font-bold ${
                  net > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : net < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-500'
                }`}
              >
                {net > 0 ? 'to me' : net < 0 ? 'to you' : 'Settled'}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Filters */}
      <Card className="no-print p-3 sm:p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search categories or descriptions..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-24 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5537EE] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className={`absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
              filtersOpen
                ? 'bg-[#5537EE] text-white'
                : 'text-[#5537EE] hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
          </button>
        </div>

        {filtersOpen && (
          <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Daily / Range:</span>
              <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setStartDateKey(todayKey)
                    setEndDateKey(todayKey)
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    isTodayMode
                      ? 'bg-[#5537EE] text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStartDateKey('')
                    setEndDateKey('')
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    isAllTimeMode
                      ? 'bg-[#5537EE] text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  All Time
                </button>
              </div>
              <button
                type="button"
                onClick={() => shiftDay(-1)}
                title="Previous day"
                aria-label="Previous day"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => shiftDay(1)}
                title="Next day"
                aria-label="Next day"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              {categorySummaries.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCategories((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    showCategories
                      ? 'border-[#5537EE] bg-[#5537EE] text-white'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {showCategories ? 'Hide Categories' : 'Category Amounts'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value)
                  setPage(1)
                }}
                aria-label="Filter by category"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#5537EE] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="all">All Categories</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <div className="flex flex-col gap-1 sm:block">
                <span className="text-[11px] text-slate-400 sm:hidden">From Date</span>
                <input
                  type="date"
                  value={startDateKey}
                  onChange={(e) => setStartDateKey(e.target.value)}
                  aria-label="From date"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div className="flex flex-col gap-1 sm:flex-row sm:gap-2">
                <span className="text-[11px] text-slate-400 sm:hidden">To Date</span>
                <input
                  type="date"
                  value={endDateKey}
                  onChange={(e) => setEndDateKey(e.target.value)}
                  aria-label="To date"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {(search || categoryFilter !== 'all' || startDateKey || endDateKey) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSearch('')
                      setCategoryFilter('all')
                      setStartDateKey('')
                      setEndDateKey('')
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Category-wise Amounts (shown only when toggled) */}
      {showCategories && categorySummaries.length > 0 && (
        <Card className="no-print">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>
                Category-wise Amounts ({categorySummaries.length})
              </CardTitle>
              <span className="text-[11px] text-slate-400">{dateScopeLabel}</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {categorySummaries.map((cat) => {
                const catNet = cat.totalYouGotPaise - cat.totalYouGavePaise
                const isSelected = categoryFilter === cat.category
                return (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() =>
                      setCategoryFilter(isSelected ? 'all' : cat.category)
                    }
                    className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-[#5537EE] bg-indigo-50/60 dark:border-indigo-500 dark:bg-indigo-950/30'
                        : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {cat.category}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {cat.entryCount} {cat.entryCount === 1 ? 'entry' : 'entries'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="text-emerald-600 font-medium">
                        +{formatINR(cat.totalYouGotPaise, {
                          minDecimals: cat.maxDecimalPlaces,
                        })}
                      </span>
                      <span className="text-rose-600 font-medium">
                        −{formatINR(cat.totalYouGavePaise, {
                          minDecimals: cat.maxDecimalPlaces,
                        })}
                      </span>
                      <span
                        className={`font-bold ${
                          catNet > 0
                            ? 'text-emerald-600'
                            : catNet < 0
                              ? 'text-rose-600'
                              : 'text-slate-500'
                        }`}
                      >
                        {formatINR(catNet, {
                          showSign: true,
                          minDecimals: cat.maxDecimalPlaces,
                        })}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Ledger Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Date-wise Ledger ({visibleEntries.length} entries)</CardTitle>
            {pagedEntries.length > 0 && (
              <div className="no-print flex items-center gap-2">
                {!selectionMode ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectionMode(true)}
                  >
                    Select
                  </Button>
                ) : (
                  <>
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-[#5537EE]"
                      />
                      Select All
                    </label>
                    {selectedIds.size > 0 && (
                      <Button
                        size="sm"
                        variant="danger"
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => setBulkDeleteOpen(true)}
                      >
                        Delete ({selectedIds.size})
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={exitSelectionMode}
                    >
                      Cancel
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        {totalPages > 1 && (
          <div className="no-print">
            <Pagination
              placement="top"
              page={safePage}
              totalPages={totalPages}
              total={visibleEntries.length}
              onPageChange={setPage}
            />
          </div>
        )}
        <CardContent>
          {visibleEntries.length === 0 ? (
            <EmptyState
              title="No ledger entries yet"
              description={`Record a "Cash In" or "Cash Out" entry for ${party.name} to track running balances.`}
            />
          ) : (
            <>
              {/* Mobile simplified ledger rows */}
              <div className="sm:hidden">
                <div className="grid grid-cols-12 border-b border-slate-100 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800">
                  <div className="col-span-6">Entries</div>
                  <div className="col-span-3 text-right">Cash Out</div>
                  <div className="col-span-3 text-right">Cash In</div>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedEntries.map((entry) => {
                    const rb = entry.runningBalancePaise ?? 0
                    const isCashIn = entry.type === 'you_got'
                    const isSelected = selectedIds.has(entry.id)
                    return (
                      <div
                        key={entry.id}
                        onTouchStart={() => startLongPress(entry.id)}
                        onTouchEnd={cancelLongPress}
                        onTouchMove={cancelLongPress}
                        onMouseDown={() => startLongPress(entry.id)}
                        onMouseUp={cancelLongPress}
                        onMouseLeave={cancelLongPress}
                        className={`grid w-full grid-cols-12 items-center gap-2 py-3.5 text-left select-none ${
                          isSelected ? 'bg-indigo-50/50 dark:bg-indigo-950/20' : ''
                        }`}
                      >
                        {selectionMode && (
                          <div className="col-span-1 flex items-center justify-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectOne(entry.id)}
                              aria-label={`Select ${entry.description || 'entry'}`}
                              className="h-4 w-4 rounded border-slate-300 text-[#5537EE] cursor-pointer"
                            />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (longPressTriggeredRef.current) return
                            if (selectionMode) toggleSelectOne(entry.id)
                            else setViewingEntry(entry)
                          }}
                          className={`${
                            selectionMode ? 'col-span-5' : 'col-span-6'
                          } min-w-0 text-left cursor-pointer`}
                        >
                          <div className="text-xs text-slate-400">
                            {formatDisplayDate(entry.dateKey)}
                          </div>
                          <div className="text-xs font-medium tabular-nums">
                            <span className="text-slate-500">
                              Bal. {formatINR(rb, { minDecimals: overallDecimals })}
                            </span>{' '}
                            <span
                              className={`text-xs font-bold ${
                                rb > 0
                                  ? 'text-emerald-600'
                                  : rb < 0
                                    ? 'text-rose-600'
                                    : 'text-slate-400'
                              }`}
                            >
                              {rb > 0 ? 'to me' : rb < 0 ? 'to you' : 'Settled'}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                            {entry.description || '—'}
                          </div>
                          {entry.notes && (
                            <div className="truncate text-xs text-slate-400">
                              {entry.notes}
                            </div>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (longPressTriggeredRef.current) return
                            if (selectionMode) toggleSelectOne(entry.id)
                            else setViewingEntry(entry)
                          }}
                          className="col-span-3 text-right text-base font-bold tabular-nums text-rose-600 cursor-pointer"
                        >
                          {!isCashIn
                            ? formatINR(entry.amountPaise, {
                                minDecimals: entry.decimalPlaces,
                              })
                            : ''}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (longPressTriggeredRef.current) return
                            if (selectionMode) toggleSelectOne(entry.id)
                            else setViewingEntry(entry)
                          }}
                          className="col-span-3 text-right text-base font-bold tabular-nums text-emerald-600 cursor-pointer"
                        >
                          {isCashIn
                            ? formatINR(entry.amountPaise, {
                                minDecimals: entry.decimalPlaces,
                              })
                            : ''}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Desktop ledger table */}
              <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                    {selectionMode && (
                      <th className="no-print pb-3 pr-2 w-8">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          aria-label="Select all entries"
                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#5537EE] cursor-pointer"
                        />
                      </th>
                    )}
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Category</th>
                    <th className="pb-3 text-right font-medium">Cash In</th>
                    <th className="pb-3 text-right font-medium">Cash Out</th>
                    <th className="pb-3 text-right font-medium">Balance</th>
                    <th className="no-print pb-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedEntries.map((entry) => {
                    const rb = entry.runningBalancePaise ?? 0
                    return (
                      <tr key={entry.id}>
                        {selectionMode && (
                          <td className="no-print py-3.5 pr-2">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(entry.id)}
                              onChange={() => toggleSelectOne(entry.id)}
                              aria-label={`Select ${entry.description || 'entry'}`}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-[#5537EE] cursor-pointer"
                            />
                          </td>
                        )}
                        <td className="py-3.5 whitespace-nowrap text-slate-500">
                          <div>{formatDisplayDate(entry.dateKey)}</div>
                        </td>
                        <td className="py-3.5">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {entry.description || '—'}
                          </div>
                          {entry.notes && (
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {entry.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 text-right font-semibold tabular-nums text-emerald-600">
                          {entry.type === 'you_got'
                            ? formatINR(entry.amountPaise, {
                                minDecimals: entry.decimalPlaces,
                              })
                            : '—'}
                        </td>
                        <td className="py-3.5 text-right font-semibold tabular-nums text-rose-600">
                          {entry.type === 'you_gave'
                            ? formatINR(entry.amountPaise, {
                                minDecimals: entry.decimalPlaces,
                              })
                            : '—'}
                        </td>
                        <td className="py-3.5 text-right tabular-nums">
                          <div
                            className={`font-semibold ${
                              rb > 0
                                ? 'text-emerald-600'
                                : rb < 0
                                  ? 'text-rose-600'
                                  : 'text-slate-500'
                            }`}
                          >
                            {formatINR(rb, {
                              showSign: true,
                              minDecimals: overallDecimals,
                            })}
                          </div>
                          <div
                            className={`text-xs font-bold ${
                              rb > 0
                                ? 'text-emerald-600'
                                : rb < 0
                                  ? 'text-rose-600'
                                  : 'text-slate-400'
                            }`}
                          >
                            {rb > 0 ? 'to me' : rb < 0 ? 'to you' : 'Settled'}
                          </div>
                        </td>
                        <td className="no-print py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="View details"
                              onClick={() => setViewingEntry(entry)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Edit entry"
                              onClick={() => {
                                setEditingEntry(entry)
                                setEntryModalOpen(true)
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Reverse / Delete entry"
                              onClick={() => setDeletingEntry(entry)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <KhataEntryFormModal
        open={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        fixedPartyId={party.id}
        defaultType={entryDefaultType}
        editingEntry={editingEntry}
      />

      <Modal
        open={Boolean(viewingEntry)}
        onClose={() => setViewingEntry(null)}
        title="Ledger Entry Details"
      >
        {viewingEntry && (
          <div className="space-y-3 text-xs">
            <DetailRow label="Party" value={party.name} />
            <DetailRow
              label="Entry Type"
              value={viewingEntry.type === 'you_got' ? 'Cash In' : 'Cash Out'}
            />
            <DetailRow
              label="Amount"
              value={formatINR(viewingEntry.amountPaise, {
                minDecimals: viewingEntry.decimalPlaces,
              })}
            />
            <DetailRow
              label="Transaction Date"
              value={formatDisplayDate(viewingEntry.dateKey)}
            />
            <DetailRow
              label="Category"
              value={viewingEntry.description || '—'}
            />
            <DetailRow
              label="Description"
              value={viewingEntry.notes || '—'}
            />
            <DetailRow
              label="Created At"
              value={formatDateTimeIST(viewingEntry.createdAt)}
            />
            <div className="flex justify-end gap-2 pt-3">
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                onClick={() => {
                  setEditingEntry(viewingEntry)
                  setViewingEntry(null)
                  setEntryModalOpen(true)
                }}
              >
                Edit
              </Button>
              <Button
                size="sm"
                variant="danger"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => {
                  setDeletingEntry(viewingEntry)
                  setViewingEntry(null)
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingEntry)}
        onClose={() => setDeletingEntry(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleteEntry.isPending}
        title="Reverse & Delete Entry"
        confirmLabel="Reverse Entry"
        message="Deleting this Khata entry will also remove any linked CashBook entry and recalculate the party balance."
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={handleBulkDeleteConfirm}
        loading={bulkDeleting}
        title={`Delete ${selectedIds.size} Selected ${selectedIds.size === 1 ? 'Entry' : 'Entries'}`}
        confirmLabel={`Delete (${selectedIds.size})`}
        message={`Are you sure you want to delete ${selectedIds.size} selected ${selectedIds.size === 1 ? 'entry' : 'entries'}? Any linked CashBook entries will also be removed and the party balance recalculated.`}
      />

      <PartyFormModal
        open={partyModalOpen}
        onClose={() => setPartyModalOpen(false)}
        defaultType={party.type}
        editingParty={party}
      />

      <ConfirmDialog
        open={deletingParty}
        onClose={() => setDeletingParty(false)}
        onConfirm={handleDeletePartyConfirm}
        loading={deleteParty.isPending}
        title="Delete Party"
        message={`Are you sure you want to permanently delete "${party.name}"? Parties with existing ledger entries cannot be deleted — archive them instead to preserve history.`}
      />

      {/* Big Mobile Cash In / Cash Out Bottom Bar */}
      <div className="no-print fixed inset-x-0 bottom-[53px] z-30 border-t border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur-md sm:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingEntry(null)
              setEntryDefaultType('you_got')
              setEntryModalOpen(true)
            }}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.98] cursor-pointer"
          >
            <ArrowDownLeft className="h-5 w-5" />
            Cash In (+)
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingEntry(null)
              setEntryDefaultType('you_gave')
              setEntryModalOpen(true)
            }}
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.98] cursor-pointer"
          >
            <ArrowUpRight className="h-5 w-5" />
            Cash Out (−)
          </button>
        </div>
      </div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900 dark:text-slate-100">
        {value}
      </span>
    </div>
  )
}
