import { useQuery } from '@tanstack/react-query'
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
  Filter,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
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
import { useUIStore } from '@/client/store/uiStore'
import type { PartyDTO, PartySummaryDTO, PartyType } from '@/shared/types/finance'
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
  const [typeFilter, setTypeFilter] = useState<'all' | PartyType>('all')
  const [includeArchived, setIncludeArchived] = useState(false)
  const [startDateKey, setStartDateKey] = useState(todayKey)
  const [endDateKey, setEndDateKey] = useState(todayKey)
  const [partyPage, setPartyPage] = useState(1)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [partyModalOpen, setPartyModalOpen] = useState(false)
  const [defaultPartyType, setDefaultPartyType] = useState<PartyType>('customer')
  const [editingParty, setEditingParty] = useState<PartyDTO | null>(null)
  const [deletingParty, setDeletingParty] = useState<PartySummaryDTO | null>(null)
  const [reminderModalOpen, setReminderModalOpen] = useState(false)

  const partiesQuery = useQuery(
    partiesListQueryOptions({
      search,
      type: typeFilter,
      includeArchived,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
    }),
  )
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

      {/* Summary Bar (Tally: Cash In - Cash Out = Balance) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">
            {isAllTimeMode ? 'Total Cash In' : 'Cash In'}
          </div>
          <div className="mt-1.5 text-xl font-bold text-emerald-600 tabular-nums">
            {formatINR(data.totalCashInPaise, {
              minDecimals: data.maxDecimalPlaces,
            })}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {dateScopeLabel}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">
            {isAllTimeMode ? 'Total Cash Out' : 'Cash Out'}
          </div>
          <div className="mt-1.5 text-xl font-bold text-rose-600 tabular-nums">
            {formatINR(data.totalCashOutPaise, {
              minDecimals: data.maxDecimalPlaces,
            })}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {dateScopeLabel}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">
            Balance (Cash In − Cash Out)
          </div>
          <div
            className={`mt-1.5 text-xl font-bold tabular-nums ${
              data.netCashBalancePaise >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatINR(data.netCashBalancePaise, {
              showSign: true,
              minDecimals: data.maxDecimalPlaces,
            })}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {data.netCashBalancePaise > 0
              ? 'Cash In surplus (Advance)'
              : data.netCashBalancePaise < 0
                ? 'Excess Cash Out (Due)'
                : 'Settled'}
          </div>
        </Card>
      </div>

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
                    className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer ${
                      typeFilter === t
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
              {/* Mobile card layout */}
              <div className="space-y-3 sm:hidden">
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
                    <div
                      key={party.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to="/khata/$partyId"
                          params={{ partyId: party.id }}
                          className="min-w-0 flex-1"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-semibold text-sm text-slate-900 dark:text-slate-100">
                              {party.name}
                            </span>
                            <Badge tone={party.type === 'customer' ? 'brand' : 'orange'}>
                              {party.type === 'customer' ? 'Customer' : 'Supplier'}
                            </Badge>
                            {party.isArchived && <Badge tone="neutral">Archived</Badge>}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {party.phone || 'No phone'}
                            {party.lastTransactionDateKey &&
                              ` • ${formatDisplayDate(party.lastTransactionDateKey)}`}
                          </div>
                        </Link>
                        <div className="text-right shrink-0">
                          <div
                            className={`text-sm font-bold tabular-nums ${
                              isPositive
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
                          <div className="text-[10px] text-slate-400">
                            {isPositive ? 'Advance' : isNegative ? 'Due' : 'Settled'}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2 text-xs dark:bg-slate-800/50">
                        <div>
                          <div className="text-[10px] text-slate-400">Cash In</div>
                          <div className="font-semibold tabular-nums text-emerald-600">
                            {formatINR(party.totalYouGotPaise, {
                              minDecimals: party.maxDecimalPlaces,
                            })}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] text-slate-400">Cash Out</div>
                          <div className="font-semibold tabular-nums text-rose-600">
                            {formatINR(party.totalYouGavePaise, {
                              minDecimals: party.maxDecimalPlaces,
                            })}
                          </div>
                        </div>
                        {!isAllTimeMode && (
                          <div className="col-span-2 flex items-center justify-between border-t border-slate-200/70 pt-1.5 dark:border-slate-700/70">
                            <span className="text-[10px] text-slate-400">
                              All-Time Balance
                            </span>
                            <span
                              className={`font-bold tabular-nums ${
                                (party.allTimeBalancePaise ?? 0) > 0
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
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <Link
                          to="/khata/$partyId"
                          params={{ partyId: party.id }}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                        >
                          Open Ledger
                        </Link>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Edit party"
                            onClick={() => {
                              setEditingParty(party)
                              setPartyModalOpen(true)
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Edit2 className="h-4 w-4" />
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
                              <ArchiveRestore className="h-4 w-4" />
                            ) : (
                              <Archive className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="Delete party"
                            onClick={() => setDeletingParty(party)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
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
                    <th className="pb-3 text-right font-medium">Cash In</th>
                    <th className="pb-3 text-right font-medium">Cash Out</th>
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
                            className={`font-bold tabular-nums ${
                              isPositive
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
                          <div className="text-[10px] text-slate-400">
                            {isPositive
                              ? 'Advance'
                              : isNegative
                                ? 'Due'
                                : 'Settled'}
                          </div>
                        </td>
                        {!isAllTimeMode && (
                          <td className="py-3.5 text-right">
                            <div
                              className={`font-bold tabular-nums ${
                                (party.allTimeBalancePaise ?? 0) > 0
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
                            <div className="text-[10px] text-slate-400">
                              {(party.allTimeBalancePaise ?? 0) > 0
                                ? 'Advance'
                                : (party.allTimeBalancePaise ?? 0) < 0
                                  ? 'Due'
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
        {partyTotalPages > 1 && (
          <Pagination
            page={safePartyPage}
            totalPages={partyTotalPages}
            total={data.parties.length}
            onPageChange={setPartyPage}
          />
        )}
      </Card>

      {/* Category-wise Amounts Summary */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>
              Category-wise Amounts ({data.categorySummaries.length})
            </CardTitle>
            <span className="text-[11px] text-slate-400">{dateScopeLabel}</span>
          </div>
        </CardHeader>
        <CardContent>
          {data.categorySummaries.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-400">
              No category entries in this date range.
            </div>
          ) : (
            <>
              <div className="space-y-2.5 sm:hidden">
                {data.categorySummaries.map((cat) => (
                  <div
                    key={cat.category}
                    className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {cat.category}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {cat.entryCount} {cat.entryCount === 1 ? 'entry' : 'entries'}
                        </div>
                      </div>
                      <div
                        className={`text-sm font-bold tabular-nums ${
                          cat.netBalancePaise > 0
                            ? 'text-emerald-600'
                            : cat.netBalancePaise < 0
                              ? 'text-rose-600'
                              : 'text-slate-500'
                        }`}
                      >
                        {formatINR(cat.netBalancePaise, {
                          showSign: true,
                          minDecimals: cat.maxDecimalPlaces,
                        })}
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2 text-xs dark:bg-slate-800/50">
                      <div>
                        <div className="text-[10px] text-slate-400">Cash In</div>
                        <div className="font-semibold tabular-nums text-emerald-600">
                          {formatINR(cat.totalYouGotPaise, {
                            minDecimals: cat.maxDecimalPlaces,
                          })}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400">Cash Out</div>
                        <div className="font-semibold tabular-nums text-rose-600">
                          {formatINR(cat.totalYouGavePaise, {
                            minDecimals: cat.maxDecimalPlaces,
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                      <th className="pb-3 font-medium">Category</th>
                      <th className="pb-3 text-center font-medium">Entries</th>
                      <th className="pb-3 text-right font-medium">Cash In</th>
                      <th className="pb-3 text-right font-medium">Cash Out</th>
                      <th className="pb-3 text-right font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.categorySummaries.map((cat) => (
                      <tr
                        key={cat.category}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                      >
                        <td className="py-3 font-semibold text-slate-900 dark:text-slate-100">
                          {cat.category}
                        </td>
                        <td className="py-3 text-center text-slate-500">
                          {cat.entryCount}
                        </td>
                        <td className="py-3 text-right font-medium tabular-nums text-emerald-600">
                          {formatINR(cat.totalYouGotPaise, {
                            minDecimals: cat.maxDecimalPlaces,
                          })}
                        </td>
                        <td className="py-3 text-right font-medium tabular-nums text-rose-600">
                          {formatINR(cat.totalYouGavePaise, {
                            minDecimals: cat.maxDecimalPlaces,
                          })}
                        </td>
                        <td
                          className={`py-3 text-right font-bold tabular-nums ${
                            cat.netBalancePaise > 0
                              ? 'text-emerald-600'
                              : cat.netBalancePaise < 0
                                ? 'text-rose-600'
                                : 'text-slate-500'
                          }`}
                        >
                          {formatINR(cat.netBalancePaise, {
                            showSign: true,
                            minDecimals: cat.maxDecimalPlaces,
                          })}
                        </td>
                      </tr>
                    ))}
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

      {/* Big Mobile Cash In / Cash Out Bottom Bar */}
      <div className="no-print fixed inset-x-0 bottom-[53px] z-30 border-t border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur-md sm:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => openQuickModal('you_got')}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.98] cursor-pointer"
          >
            <ArrowDownLeft className="h-5 w-5" />
            Cash In (+)
          </button>
          <button
            type="button"
            onClick={() => openQuickModal('you_gave')}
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
