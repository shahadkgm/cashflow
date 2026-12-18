import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Filter, Search, Tags } from 'lucide-react'
import { useState } from 'react'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/client/components/ui/Card'
import {
  EmptyState,
  ErrorState,
  PageLoadingSkeleton,
  Pagination,
} from '@/client/components/ui/States'
import { partiesListQueryOptions } from '@/client/queries/financeQueries'
import {
  addDaysToDateKey,
  formatDisplayDate,
  getTodayISTDateKey,
} from '@/shared/utils/date'
import { formatINR } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/khata-categories')({
  component: KhataCategoriesPage,
})

const PAGE_SIZE = 15

function KhataCategoriesPage() {
  const todayKey = getTodayISTDateKey()
  const [search, setSearch] = useState('')
  const [startDateKey, setStartDateKey] = useState(todayKey)
  const [endDateKey, setEndDateKey] = useState(todayKey)
  const [page, setPage] = useState(1)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const partiesQuery = useQuery(
    partiesListQueryOptions({
      type: 'all',
      includeArchived: false,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
    }),
  )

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
    setPage(1)
  }

  const term = search.trim().toLowerCase()
  const filteredCategories = term
    ? data.categorySummaries.filter((c) =>
        c.category.toLowerCase().includes(term),
      )
    : data.categorySummaries

  const totalPages = Math.max(1, Math.ceil(filteredCategories.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedCategories = filteredCategories.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            <Tags className="h-5 w-5 text-[#5537EE]" />
            Category Amounts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Full category-wise Cash In, Cash Out, and Balance breakdown
          </p>
        </div>
      </div>

      {/* Compact Summary Card */}
      <Card className="p-4">
        <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:text-center dark:divide-slate-800">
          <div className="flex items-center justify-between py-2 first:pt-0 sm:block sm:px-2 sm:py-0">
            <div className="text-sm font-medium text-slate-500">Cash In</div>
            <div className="text-lg font-bold text-emerald-600 tabular-nums sm:mt-1 sm:text-xl">
              {formatINR(data.totalCashInPaise, {
                minDecimals: data.maxDecimalPlaces,
              })}
            </div>
          </div>
          <div className="flex items-center justify-between py-2 sm:block sm:px-2 sm:py-0">
            <div className="text-sm font-medium text-slate-500">Cash Out</div>
            <div className="text-lg font-bold text-rose-600 tabular-nums sm:mt-1 sm:text-xl">
              {formatINR(data.totalCashOutPaise, {
                minDecimals: data.maxDecimalPlaces,
              })}
            </div>
          </div>
          <div className="flex items-center justify-between py-2 last:pb-0 sm:block sm:px-2 sm:py-0">
            <div className="text-sm font-medium text-slate-500">Balance</div>
            <div
              className={`text-lg font-bold tabular-nums sm:mt-1 sm:text-xl ${
                data.netCashBalancePaise >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {formatINR(data.netCashBalancePaise, {
                showSign: true,
                minDecimals: data.maxDecimalPlaces,
              })}
            </div>
          </div>
        </div>
        <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-400 dark:border-slate-800">
          {dateScopeLabel}
        </div>
      </Card>

      {/* Filters */}
      <Card className="p-3 sm:p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search category name..."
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
          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center dark:border-slate-800">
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
                    setPage(1)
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
                    setPage(1)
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
                  onChange={(e) => {
                    setStartDateKey(e.target.value)
                    setPage(1)
                  }}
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
                  onChange={(e) => {
                    setEndDateKey(e.target.value)
                    setPage(1)
                  }}
                  aria-label="To date"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Category Table & Mobile Cards */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>
              Categories ({filteredCategories.length})
            </CardTitle>
            <span className="text-[11px] text-slate-400">{dateScopeLabel}</span>
          </div>
        </CardHeader>
        {totalPages > 1 && (
          <div className="sm:hidden">
            <Pagination
              placement="top"
              page={safePage}
              totalPages={totalPages}
              total={filteredCategories.length}
              onPageChange={setPage}
            />
          </div>
        )}
        <CardContent>
          {pagedCategories.length === 0 ? (
            <EmptyState
              title="No category entries found"
              description="Try switching to All Time or adjusting your date range."
            />
          ) : (
            <>
              <div className="space-y-2.5 sm:hidden">
                {pagedCategories.map((cat) => (
                  <div
                    key={cat.category}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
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
                    {pagedCategories.map((cat) => (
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
        {totalPages > 1 && (
          <Pagination
            page={safePage}
            totalPages={totalPages}
            total={filteredCategories.length}
            onPageChange={setPage}
          />
        )}
      </Card>
    </div>
  )
}
