import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  Archive,
  ArchiveRestore,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit2,
  FileDown,
  Filter,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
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
import {
  AmountInputField,
  InputField,
  SelectField,
  TextareaField,
} from '@/client/components/ui/FormControls'
import { Modal } from '@/client/components/ui/Modal'
import {
  EmptyState,
  ErrorState,
  PageLoadingSkeleton,
  Pagination,
} from '@/client/components/ui/States'
import {
  partiesListQueryOptions,
  remindersListQueryOptions,
  usePartyMutations,
  useReminderMutations,
} from '@/client/queries/financeQueries'
import { useDebouncedValue } from '@/client/hooks/useDebouncedValue'
import { useUIStore } from '@/client/store/uiStore'
import {
  downloadAllPartiesPersonalLedgersPdf,
  downloadPartiesFilteredPdf,
} from '@/client/utils/download'
import { getPartyLedgerFn } from '@/server/api/khata'
import { listPartiesFn } from '@/server/api/parties'
import type {
  KhataEntryDTO,
  PartyDTO,
  PartySummaryDTO,
  PartyType,
} from '@/shared/types/finance'
import {
  addDaysToDateKey,
  formatDisplayDate,
  getTodayISTDateKey,
} from '@/shared/utils/date'
import { formatINR, tryRupeesToPaise } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/khata/')({
  component: KhataPartiesPage,
})

function KhataPartiesPage() {
  const { openQuickModal } = useUIStore()
  const todayKey = getTodayISTDateKey()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 350)
  const [typeFilter, setTypeFilter] = useState<'all' | PartyType>('all')
  const [includeArchived, setIncludeArchived] = useState(false)
  const [startDateKey, setStartDateKey] = useState('')
  const [endDateKey, setEndDateKey] = useState('')
  const [partyPage, setPartyPage] = useState(1)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [partyModalOpen, setPartyModalOpen] = useState(false)
  const [defaultPartyType, setDefaultPartyType] = useState<PartyType>('customer')
  const [editingParty, setEditingParty] = useState<PartyDTO | null>(null)
  const [deletingParty, setDeletingParty] = useState<PartySummaryDTO | null>(null)
  const [reminderModalOpen, setReminderModalOpen] = useState(false)
  const [pdfModalOpen, setPdfModalOpen] = useState(false)

  const partiesQuery = useQuery({
    ...partiesListQueryOptions({
      search: debouncedSearch,
      type: typeFilter,
      includeArchived,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
    }),
    placeholderData: keepPreviousData,
  })
  const remindersQuery = useQuery(remindersListQueryOptions())
  const { archiveParty, deleteParty } = usePartyMutations()
  const { toggleCompleted, deleteReminder } = useReminderMutations()

  if (partiesQuery.isLoading) {
    return <PageLoadingSkeleton />
  }

  if (partiesQuery.isError || !partiesQuery.data) {
    return (
      <ErrorState
        message={partiesQuery.error?.message}
        onRetry={() => partiesQuery.refetch()}
      />
    )
  }

  const data = partiesQuery.data
  const reminders = remindersQuery.data ?? []
  const activeReminders = reminders.filter((r) => r.status !== 'paid')

  const handleConfirmDelete = async () => {
    if (!deletingParty) return
    try {
      await deleteParty.mutateAsync({ id: deletingParty.id })
      toast.success(`${deletingParty.name} deleted`)
      setDeletingParty(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete party')
    }
  }

  const isTodayMode = startDateKey === todayKey && endDateKey === todayKey
  const isAllTimeMode = !startDateKey && !endDateKey
  const isSingleDay = Boolean(startDateKey && startDateKey === endDateKey)
  const dateScopeLabel = isTodayMode
    ? `Today (${formatDisplayDate(todayKey)})`
    : isAllTimeMode
      ? 'All time across parties'
      : isSingleDay
        ? formatDisplayDate(startDateKey)
        : `${startDateKey ? formatDisplayDate(startDateKey) : 'Start'} – ${endDateKey ? formatDisplayDate(endDateKey) : 'Now'}`

  const shiftDay = (delta: number) => {
    const base = startDateKey || endDateKey || todayKey
    const next = addDaysToDateKey(base, delta)
    setStartDateKey(next)
    setEndDateKey(next)
  }

  const PARTY_PAGE_SIZE = 10
  const partyTotalPages = Math.max(1, Math.ceil(data.parties.length / PARTY_PAGE_SIZE))
  const safePartyPage = Math.min(partyPage, partyTotalPages)
  const pagedParties = data.parties.slice(
    (safePartyPage - 1) * PARTY_PAGE_SIZE,
    safePartyPage * PARTY_PAGE_SIZE,
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            KhataBook — Customers & Suppliers
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage party ledgers, credit balances, and payment reminders
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<FileDown className="h-3.5 w-3.5 text-[#5537EE]" />}
            onClick={() => setPdfModalOpen(true)}
          >
            Download PDF
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Bell className="h-3.5 w-3.5 text-amber-500" />}
            onClick={() => setReminderModalOpen(true)}
          >
            Add Reminder
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Users className="h-3.5 w-3.5 text-amber-600" />}
            onClick={() => {
              setEditingParty(null)
              setDefaultPartyType('supplier')
              setPartyModalOpen(true)
            }}
          >
            + Supplier
          </Button>
          <Button
            size="sm"
            leftIcon={<UserPlus className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingParty(null)
              setDefaultPartyType('customer')
              setPartyModalOpen(true)
            }}
          >
            + Customer
          </Button>
        </div>
      </div>

      {/* Compact Summary Card (Positive To Me - Negative To You = Balance) */}
      <Card className="p-4">
        <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:text-center dark:divide-slate-800">
          <div className="flex items-center justify-between py-2 first:pt-0 sm:block sm:px-2 sm:py-0">
            <div className="text-sm font-medium text-emerald-600">
              To Me (+)
            </div>
            <div className="text-lg font-bold text-emerald-600 tabular-nums sm:mt-1 sm:text-xl">
              {formatINR(data.totalPayablePaise, {
                minDecimals: data.maxDecimalPlaces,
              })}
            </div>
          </div>
          <div className="flex items-center justify-between py-2 sm:block sm:px-2 sm:py-0">
            <div className="text-sm font-medium text-rose-600">
              To You (−)
            </div>
            <div className="text-lg font-bold text-rose-600 tabular-nums sm:mt-1 sm:text-xl">
              {formatINR(data.totalReceivablePaise, {
                minDecimals: data.maxDecimalPlaces,
              })}
            </div>
          </div>
          <div className="flex items-center justify-between py-2 last:pb-0 sm:block sm:px-2 sm:py-0">
            <div className="text-sm font-medium text-slate-500">
              Balance
            </div>
            <div
              className={`text-lg font-bold tabular-nums sm:mt-1 sm:text-xl ${data.netCashBalancePaise >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
            >
              {formatINR(data.netCashBalancePaise, {
                showSign: true,
                minDecimals: data.maxDecimalPlaces,
              })}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
          <span className="text-slate-400">{dateScopeLabel}</span>
          <div className="flex items-center gap-3">
            <Link
              to="/khata-categories"
              className="font-semibold text-[#5537EE] hover:underline dark:text-indigo-300"
            >
              Category Amounts →
            </Link>
            <Link
              to="/reports"
              className="font-semibold text-[#5537EE] hover:underline dark:text-indigo-300"
            >
              View Details →
            </Link>
          </div>
        </div>
      </Card>

      {/* Filters */}
      <Card className="p-3 sm:p-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPartyPage(1)
              }}
              placeholder="Search Customer / Party..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-24 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5537EE] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className={`absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${filtersOpen
                ? 'bg-[#5537EE] text-white'
                : 'text-[#5537EE] hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-slate-800'
                }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Filters</span>
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
                {(['all', 'customer', 'supplier'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTypeFilter(t)
                      setPartyPage(1)
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer ${typeFilter === t
                      ? 'bg-[#5537EE] text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                      }`}
                  >
                    {t === 'all' ? 'All Parties' : `${t}s`}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(e) => setIncludeArchived(e.target.checked)}
                  className="rounded border-slate-300 text-[#5537EE]"
                />
                Show Archived
              </label>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 mr-1">
                  Daily / Range:
                </span>
                <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      setStartDateKey(todayKey)
                      setEndDateKey(todayKey)
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${isTodayMode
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
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${isAllTimeMode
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
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
                  <span className="text-[11px] text-slate-400 sm:hidden">From</span>
                  <input
                    type="date"
                    value={startDateKey}
                    onChange={(e) => setStartDateKey(e.target.value)}
                    aria-label="From date"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <span className="hidden text-xs text-slate-400 sm:inline">to</span>
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
                  <span className="text-[11px] text-slate-400 sm:hidden">To</span>
                  <input
                    type="date"
                    value={endDateKey}
                    onChange={(e) => setEndDateKey(e.target.value)}
                    aria-label="To date"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Parties List */}
      <Card>
        <CardHeader>
          <CardTitle>Party Ledgers ({data.parties.length})</CardTitle>
        </CardHeader>
        {partyTotalPages > 1 && (
          <Pagination
            placement="top"
            page={safePartyPage}
            totalPages={partyTotalPages}
            total={data.parties.length}
            onPageChange={setPartyPage}
          />
        )}
        <CardContent>
          {data.parties.length === 0 ? (
            <EmptyState
              title="No parties found"
              description="Add a customer or supplier to begin tracking money given and received."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingParty(null)
                    setDefaultPartyType('customer')
                    setPartyModalOpen(true)
                  }}
                >
                  + Add First Party
                </Button>
              }
            />
          ) : (
            <>
              {/* Mobile simplified list layout */}
              <div className="divide-y divide-slate-100 sm:hidden dark:divide-slate-800">
                {pagedParties.map((party) => {
                  const isPositive = party.netBalancePaise > 0
                  const isNegative = party.netBalancePaise < 0
                  const initial = party.name.trim()[0]?.toUpperCase() || 'P'
                  return (
                    <Link
                      key={party.id}
                      to="/khata/$partyId"
                      params={{ partyId: party.id }}
                      className="flex items-center justify-between gap-3 py-3.5 active:bg-slate-50 dark:active:bg-slate-800/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold text-white ${party.type === 'customer'
                            ? 'bg-[#5537EE]'
                            : 'bg-amber-500'
                            }`}
                        >
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                            {party.name}
                          </div>
                          <div className="text-xs text-slate-400">
                            {party.lastTransactionDateKey
                              ? formatDisplayDate(party.lastTransactionDateKey)
                              : party.type === 'customer'
                                ? 'Customer'
                                : 'Supplier'}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div
                          className={`text-base font-bold tabular-nums ${isPositive
                            ? 'text-emerald-600'
                            : isNegative
                              ? 'text-rose-600'
                              : 'text-slate-500'
                            }`}
                        >
                          {formatINR(party.netBalancePaise, {
                            showSign: true,
                            minDecimals: party.maxDecimalPlaces,
                          })}
                        </div>
                        <div
                          className={`text-xs font-semibold ${isPositive
                            ? 'text-emerald-600'
                            : isNegative
                              ? 'text-rose-600'
                              : 'text-slate-400'
                            }`}
                        >
                          {isPositive ? 'to me' : isNegative ? 'to you' : 'Settled'}
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>

              {/* Desktop table layout */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                      <th className="pb-3 font-medium">Party</th>
                      <th className="pb-3 font-medium">Type</th>
                      <th className="pb-3 text-right font-medium">Debit</th>
                      <th className="pb-3 text-right font-medium">Credit</th>
                      <th className="pb-3 text-right font-medium">Balance</th>
                      {!isAllTimeMode && (
                        <th className="pb-3 text-right font-medium">All-Time Balance</th>
                      )}
                      <th className="pb-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pagedParties.map((party) => {
                      const isPositive = party.netBalancePaise > 0
                      const isNegative = party.netBalancePaise < 0
                      const PARTY_PAGE_SIZE = 10
                      const partyTotalPages = Math.max(1, Math.ceil(data.parties.length / PARTY_PAGE_SIZE))
                      const safePartyPage = Math.min(partyPage, partyTotalPages)
                      const pagedParties = data.parties.slice(
                        (safePartyPage - 1) * PARTY_PAGE_SIZE,
                        safePartyPage * PARTY_PAGE_SIZE,
                      )

                      return (
                        <tr
                          key={party.id}
                          className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                        >
                          <td className="py-3.5">
                            <Link
                              to="/khata/$partyId"
                              params={{ partyId: party.id }}
                              className="block"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900 group-hover:text-[#5537EE] dark:text-slate-100">
                                  {party.name}
                                </span>
                                {party.isArchived && <Badge tone="neutral">Archived</Badge>}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                {party.phone || 'No phone'}
                                {party.lastTransactionDateKey &&
                                  ` • Last activity ${formatDisplayDate(party.lastTransactionDateKey)}`}
                              </div>
                            </Link>
                          </td>
                          <td className="py-3.5">
                            <Badge tone={party.type === 'customer' ? 'brand' : 'orange'}>
                              {party.type === 'customer' ? 'Customer' : 'Supplier'}
                            </Badge>
                          </td>
                          <td className="py-3.5 text-right tabular-nums text-emerald-600">
                            {formatINR(party.totalYouGotPaise, {
                              minDecimals: party.maxDecimalPlaces,
                            })}
                          </td>
                          <td className="py-3.5 text-right tabular-nums text-rose-600">
                            {formatINR(party.totalYouGavePaise, {
                              minDecimals: party.maxDecimalPlaces,
                            })}
                          </td>
                          <td className="py-3.5 text-right">
                            <div
                              className={`font-bold tabular-nums ${isPositive
                                ? 'text-emerald-600'
                                : isNegative
                                  ? 'text-rose-600'
                                  : 'text-slate-500'
                                }`}
                            >
                              {formatINR(party.netBalancePaise, {
                                showSign: true,
                                minDecimals: party.maxDecimalPlaces,
                              })}
                            </div>
                            <div
                              className={`text-xs font-semibold ${isPositive
                                ? 'text-emerald-600'
                                : isNegative
                                  ? 'text-rose-600'
                                  : 'text-slate-400'
                                }`}
                            >
                              {isPositive
                                ? 'to me'
                                : isNegative
                                  ? 'to you'
                                  : 'Settled'}
                            </div>
                          </td>
                          {!isAllTimeMode && (
                            <td className="py-3.5 text-right">
                              <div
                                className={`font-bold tabular-nums ${(party.allTimeBalancePaise ?? 0) > 0
                                  ? 'text-emerald-600'
                                  : (party.allTimeBalancePaise ?? 0) < 0
                                    ? 'text-rose-600'
                                    : 'text-slate-500'
                                  }`}
                              >
                                {formatINR(party.allTimeBalancePaise ?? 0, {
                                  showSign: true,
                                  minDecimals: party.allTimeMaxDecimalPlaces,
                                })}
                              </div>
                              <div
                                className={`text-xs font-semibold ${(party.allTimeBalancePaise ?? 0) > 0
                                  ? 'text-emerald-600'
                                  : (party.allTimeBalancePaise ?? 0) < 0
                                    ? 'text-rose-600'
                                    : 'text-slate-400'
                                  }`}
                              >
                                {(party.allTimeBalancePaise ?? 0) > 0
                                  ? 'to me'
                                  : (party.allTimeBalancePaise ?? 0) < 0
                                    ? 'to you'
                                    : 'Settled'}
                              </div>
                            </td>
                          )}
                          <td className="py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Link
                                to="/khata/$partyId"
                                params={{ partyId: party.id }}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200"
                              >
                                Ledger
                              </Link>
                              <button
                                type="button"
                                title="Edit party"
                                onClick={() => {
                                  setEditingParty(party)
                                  setPartyModalOpen(true)
                                }}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title={party.isArchived ? 'Restore party' : 'Archive party'}
                                onClick={async () => {
                                  await archiveParty.mutateAsync({
                                    id: party.id,
                                    isArchived: !party.isArchived,
                                  })
                                  toast.success(
                                    party.isArchived ? 'Party restored' : 'Party archived',
                                  )
                                }}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                {party.isArchived ? (
                                  <ArchiveRestore className="h-3.5 w-3.5" />
                                ) : (
                                  <Archive className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                title="Delete party"
                                onClick={() => setDeletingParty(party)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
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

      {/* Payment Reminders Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-500" />
            <CardTitle>
              Payment Reminders ({activeReminders.length} active)
            </CardTitle>
          </div>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => setReminderModalOpen(true)}
          >
            New Reminder
          </Button>
        </CardHeader>
        <CardContent>
          {reminders.length === 0 ? (
            <EmptyState
              title="No payment reminders"
              description="Add due-date reminders for pending customer collections or supplier bills."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        to="/khata/$partyId"
                        params={{ partyId: rem.partyId }}
                        className="font-semibold text-slate-900 hover:text-[#5537EE] dark:text-slate-100"
                      >
                        {rem.partyName}
                      </Link>
                      <Badge
                        tone={
                          rem.status === 'paid'
                            ? 'green'
                            : rem.status === 'overdue'
                              ? 'red'
                              : rem.status === 'due_soon'
                                ? 'orange'
                                : 'blue'
                        }
                      >
                        {rem.status.replace('_', ' ')}
                      </Badge>
                      <Badge tone="neutral">
                        {rem.direction === 'receivable' ? 'To Collect' : 'To Pay'}
                      </Badge>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      Due {formatDisplayDate(rem.dueDateKey)}
                      {rem.notes ? ` • ${rem.notes}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatINR(rem.amountPaise)}
                    </span>
                    <Button
                      size="sm"
                      variant={rem.status === 'paid' ? 'outline' : 'success'}
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      onClick={async () => {
                        await toggleCompleted.mutateAsync({
                          id: rem.id,
                          completed: rem.status !== 'paid',
                        })
                        toast.success(
                          rem.status === 'paid'
                            ? 'Reminder reopened'
                            : 'Reminder marked as paid',
                        )
                      }}
                    >
                      {rem.status === 'paid' ? 'Reopen' : 'Mark Paid'}
                    </Button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteReminder.mutateAsync({ id: rem.id })
                        toast.success('Reminder deleted')
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <PartyFormModal
        open={partyModalOpen}
        onClose={() => setPartyModalOpen(false)}
        defaultType={defaultPartyType}
        editingParty={editingParty}
      />

      <ReminderCreateModal
        open={reminderModalOpen}
        onClose={() => setReminderModalOpen(false)}
        parties={data.parties}
      />

      <PartiesPdfFilterModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        initialType={typeFilter}
        initialIncludeArchived={includeArchived}
        initialSearch={search}
        initialStartDateKey={startDateKey}
        initialEndDateKey={endDateKey}
      />

      <ConfirmDialog
        open={Boolean(deletingParty)}
        onClose={() => setDeletingParty(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteParty.isPending}
        title="Delete Party"
        message={
          deletingParty
            ? `Are you sure you want to permanently delete "${deletingParty.name}"? Parties with existing ledger entries cannot be deleted — archive them instead to preserve history.`
            : ''
        }
      />

      {/* Big Mobile Debit / Credit Bottom Bar */}
      <div className="no-print fixed inset-x-0 bottom-[calc(52px+env(safe-area-inset-bottom))] z-30 border-t border-slate-200 bg-white px-4 py-2.5 sm:hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => openQuickModal('you_got')}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.98] cursor-pointer"
          >
            <ArrowDownLeft className="h-5 w-5" />
            Debit (+)
          </button>
          <button
            type="button"
            onClick={() => openQuickModal('you_gave')}
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.98] cursor-pointer"
          >
            <ArrowUpRight className="h-5 w-5" />
            Credit (−)
          </button>
        </div>
      </div>
    </div>
  )
}

function ReminderCreateModal({
  open,
  onClose,
  parties,
}: {
  open: boolean
  onClose: () => void
  parties: PartySummaryDTO[]
}) {
  const { createReminder } = useReminderMutations()
  const [partyId, setPartyId] = useState(parties[0]?.id ?? '')
  const [amountRupees, setAmountRupees] = useState('')
  const [dueDateKey, setDueDateKey] = useState(getTodayISTDateKey())
  const [direction, setDirection] = useState<'receivable' | 'payable'>('receivable')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const selectedPartyId = partyId || parties[0]?.id
    if (!selectedPartyId) {
      setError('Add a party first before creating a reminder')
      return
    }
    const paise = tryRupeesToPaise(amountRupees)
    if (paise === null || paise <= 0) {
      setError('Enter a valid positive amount')
      return
    }
    try {
      await createReminder.mutateAsync({
        partyId: selectedPartyId,
        amountPaise: paise,
        dueDateKey,
        direction,
        notes,
      })
      toast.success('Payment reminder created')
      setAmountRupees('')
      setNotes('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create reminder')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Set Payment Reminder"
      subtitle="Track due dates for collections and payables."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        <SelectField
          id="rem-party"
          label="Party"
          required
          value={partyId || parties[0]?.id || ''}
          onChange={(e) => setPartyId(e.target.value)}
        >
          {parties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.type})
            </option>
          ))}
        </SelectField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AmountInputField
            id="rem-amount"
            label="Pending Amount"
            required
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
          <InputField
            id="rem-date"
            label="Due Date"
            type="date"
            required
            value={dueDateKey}
            onChange={(e) => setDueDateKey(e.target.value)}
          />
        </div>
        <SelectField
          id="rem-dir"
          label="Direction"
          value={direction}
          onChange={(e) =>
            setDirection(e.target.value as 'receivable' | 'payable')
          }
        >
          <option value="receivable">Receivable (Money to collect)</option>
          <option value="payable">Payable (Money to pay)</option>
        </SelectField>
        <TextareaField
          id="rem-notes"
          label="Notes"
          placeholder="Invoice number or reminder details"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={createReminder.isPending}>
            Save Reminder
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function PartiesPdfFilterModal({
  open,
  onClose,
  initialType,
  initialIncludeArchived,
  initialSearch,
  initialStartDateKey,
  initialEndDateKey,
}: {
  open: boolean
  onClose: () => void
  initialType: 'all' | PartyType
  initialIncludeArchived: boolean
  initialSearch: string
  initialStartDateKey: string
  initialEndDateKey: string
}) {
  const todayKey = getTodayISTDateKey()
  const [type, setType] = useState<'all' | PartyType>(initialType)
  const [includeArchived, setIncludeArchived] = useState(initialIncludeArchived)
  const [search, setSearch] = useState(initialSearch)
  const [startDateKey, setStartDateKey] = useState(initialStartDateKey)
  const [endDateKey, setEndDateKey] = useState(initialEndDateKey)
  const [pdfFormat, setPdfFormat] = useState<'per_party' | 'combined'>('per_party')
  const [includeEntries, setIncludeEntries] = useState(true)
  const [downloading, setDownloading] = useState(false)

  // Sync modal defaults whenever opened
  const handleOpenSync = () => {
    setType(initialType)
    setIncludeArchived(initialIncludeArchived)
    setSearch(initialSearch)
    setStartDateKey(initialStartDateKey)
    setEndDateKey(initialEndDateKey)
    setPdfFormat('per_party')
    setIncludeEntries(true)
  }

  useEffect(() => {
    if (open) {
      handleOpenSync()
    }
  }, [
    open,
    initialType,
    initialIncludeArchived,
    initialSearch,
    initialStartDateKey,
    initialEndDateKey,
  ])

  const handleDownload = async (e: FormEvent) => {
    e.preventDefault()
    setDownloading(true)
    try {
      const res = await listPartiesFn({
        data: {
          search: search.trim() || undefined,
          type,
          includeArchived,
          startDateKey: startDateKey || undefined,
          endDateKey: endDateKey || undefined,
        },
      })

      const title =
        type === 'customer'
          ? 'Customer Parties'
          : type === 'supplier'
            ? 'Supplier Parties'
            : 'All Parties'

      const needsLedgers =
        (pdfFormat === 'per_party' || includeEntries) && res.parties.length > 0

      const ledgers = needsLedgers
        ? await Promise.all(
            res.parties.map((p) =>
              getPartyLedgerFn({
                data: {
                  partyId: p.id,
                  startDateKey: startDateKey || undefined,
                  endDateKey: endDateKey || undefined,
                },
              }),
            ),
          )
        : []

      if (pdfFormat === 'per_party') {
        downloadAllPartiesPersonalLedgersPdf({
          title,
          partyLedgers: res.parties.map((p, idx) => ({
            party: p,
            entries: ledgers[idx]?.entries ?? [],
          })),
          startDateKey: startDateKey || undefined,
          endDateKey: endDateKey || undefined,
        })
        toast.success('All Personal Party Ledgers PDF downloaded')
      } else {
        downloadPartiesFilteredPdf({
          title,
          parties: res.parties,
          entries: ledgers.flatMap((l) => l.entries),
          startDateKey: startDateKey || undefined,
          endDateKey: endDateKey || undefined,
          includeEntries,
        })
        toast.success('Filtered Parties PDF downloaded')
      }

      onClose()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to generate PDF',
      )
    } finally {
      setDownloading(false)
    }
  }

  const monthStartKey = `${todayKey.slice(0, 7)}-01`

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Download Parties PDF"
      subtitle="Filter parties and dates to export all matching entries & balances"
    >
      <form onSubmit={handleDownload} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Quick Date Range
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setStartDateKey('')
                setEndDateKey('')
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                !startDateKey && !endDateKey
                  ? 'border-[#5537EE] bg-[#5537EE]/10 text-[#5537EE]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              All Time
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDateKey(todayKey)
                setEndDateKey(todayKey)
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                startDateKey === todayKey && endDateKey === todayKey
                  ? 'border-[#5537EE] bg-[#5537EE]/10 text-[#5537EE]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDateKey(monthStartKey)
                setEndDateKey(todayKey)
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                startDateKey === monthStartKey && endDateKey === todayKey
                  ? 'border-[#5537EE] bg-[#5537EE]/10 text-[#5537EE]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={handleOpenSync}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 cursor-pointer"
            >
              Use Page Filters
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField
            id="pdf-party-type"
            label="Party Type"
            value={type}
            onChange={(e) => setType(e.target.value as 'all' | PartyType)}
          >
            <option value="all">All Parties</option>
            <option value="customer">Customers Only</option>
            <option value="supplier">Suppliers Only</option>
          </SelectField>
          <InputField
            id="pdf-party-search"
            label="Party Name / Phone (Optional)"
            placeholder="Filter by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="pdf-start-date"
            label="From Date (Optional)"
            type="date"
            value={startDateKey}
            onChange={(e) => setStartDateKey(e.target.value)}
          />
          <InputField
            id="pdf-end-date"
            label="To Date (Optional)"
            type="date"
            value={endDateKey}
            onChange={(e) => setEndDateKey(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            PDF Style
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPdfFormat('per_party')}
              className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                pdfFormat === 'per_party'
                  ? 'border-[#5537EE] bg-[#5537EE]/10 text-[#5537EE] dark:text-indigo-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="text-xs font-semibold">
                Personal Ledger per Party
              </div>
              <div className="text-[11px] opacity-80">
                Each party gets its own statement page
              </div>
            </button>
            <button
              type="button"
              onClick={() => setPdfFormat('combined')}
              className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                pdfFormat === 'combined'
                  ? 'border-[#5537EE] bg-[#5537EE]/10 text-[#5537EE] dark:text-indigo-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="text-xs font-semibold">
                Combined Summary & Entries
              </div>
              <div className="text-[11px] opacity-80">
                All entries & party balances in one list
              </div>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
          {pdfFormat === 'combined' && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeEntries}
                onChange={(e) => setIncludeEntries(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#5537EE]"
              />
              Include all Debit & Credit entries (not just party totals)
            </label>
          )}
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#5537EE]"
            />
            Include archived parties
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose} disabled={downloading}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={downloading}
            leftIcon={<FileDown className="h-3.5 w-3.5" />}
          >
            Download PDF
          </Button>
        </div>
      </form>
    </Modal>
  )
}
