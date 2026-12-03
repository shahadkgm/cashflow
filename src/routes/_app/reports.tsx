import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Download, FileDown } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  CashFlowTrendChart,
  IncomeVsExpenseChart,
  ReceivableVsPayableChart,
} from '@/client/components/charts/FinanceCharts'
import { Badge } from '@/client/components/ui/Badge'
import { Button } from '@/client/components/ui/Button'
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
} from '@/client/components/ui/States'
import { reportsOverviewQueryOptions } from '@/client/queries/financeQueries'
import {
  downloadCsvFile,
  downloadFinancialReportPdf,
} from '@/client/utils/download'
import { formatDisplayDate, getMonthRangeIST, getTodayISTDateKey } from '@/shared/utils/date'
import { formatINR, paiseToRupeesString } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/reports')({
  component: ReportsPage,
})

type ReportPreset = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'
type ReportTab = 'overview' | 'income_expense' | 'parties'

function ReportsPage() {
  const todayKey = getTodayISTDateKey()
  const monthRange = getMonthRangeIST(todayKey)
  const [preset, setPreset] = useState<ReportPreset>('monthly')
  const [customStart, setCustomStart] = useState(monthRange.startDateKey)
  const [customEnd, setCustomEnd] = useState(todayKey)
  const [activeTab, setActiveTab] = useState<ReportTab>('overview')

  const reportsQuery = useQuery(
    reportsOverviewQueryOptions({
      preset,
      startDateKey: preset === 'custom' ? customStart : undefined,
      endDateKey: preset === 'custom' ? customEnd : undefined,
    }),
  )

  if (reportsQuery.isLoading) return <PageLoadingSkeleton />
  if (reportsQuery.isError || !reportsQuery.data) {
    return (
      <ErrorState
        message={reportsQuery.error?.message}
        onRetry={() => reportsQuery.refetch()}
      />
    )
  }

  const r = reportsQuery.data
  const customersOutstanding = r.partyOutstanding.filter(
    (p) => p.type === 'customer',
  )
  const suppliersOutstanding = r.partyOutstanding.filter(
    (p) => p.type === 'supplier',
  )

  const handleExportSummaryCsv = () => {
    downloadCsvFile(
      `financial-report-${r.startDateKey}-to-${r.endDateKey}.csv`,
      ['Section', 'Metric / Category', 'Amount (INR)', 'Notes'],
      [
        ['Period', 'Start Date', r.startDateKey, 'IST'],
        ['Period', 'End Date', r.endDateKey, 'IST'],
        ['Accounting', 'Total Recorded Income', paiseToRupeesString(r.totalIncomePaise), ''],
        ['Accounting', 'Total Recorded Expenses', paiseToRupeesString(r.totalExpensePaise), ''],
        ['Accounting', 'Net Profit / Loss', paiseToRupeesString(r.netProfitPaise), 'Income - Expenses'],
        ['Cash Flow', 'Total Cash In', paiseToRupeesString(r.totalCashInPaise), ''],
        ['Cash Flow', 'Total Cash Out', paiseToRupeesString(r.totalCashOutPaise), ''],
        ['Cash Flow', 'Net Cash Flow', paiseToRupeesString(r.netCashFlowPaise), ''],
        ['Position', 'Current Cash Balance', paiseToRupeesString(r.currentCashBalancePaise), 'All-time'],
        ['Position', 'Total Receivable', paiseToRupeesString(r.totalReceivablePaise), ''],
        ['Position', 'Total Payable', paiseToRupeesString(r.totalPayablePaise), ''],
        ...r.expenseByCategory.map((e) => [
          'Expense Category',
          e.categoryName,
          paiseToRupeesString(e.amountPaise),
          `${e.percentage}%`,
        ]),
        ...r.partyOutstanding.map((p) => [
          `Party (${p.type})`,
          p.name,
          paiseToRupeesString(p.netBalancePaise),
          p.netBalancePaise >= 0 ? 'Receivable' : 'Payable',
        ]),
      ],
    )
    toast.success('Financial report CSV exported')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Reports & Financial Analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Period: {formatDisplayDate(r.startDateKey)} to{' '}
            {formatDisplayDate(r.endDateKey)} (IST)
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleExportSummaryCsv}
          >
            Export CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<FileDown className="h-3.5 w-3.5" />}
            onClick={() => {
              downloadFinancialReportPdf(r)
              toast.success('Financial report PDF downloaded')
            }}
          >
            Download PDF
          </Button>
        </div>
      </div>

      {/* Period Preset Selector */}
      <Card className="no-print p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap rounded-xl border border-slate-200 p-0.5 dark:border-slate-700">
            {(['daily', 'weekly', 'monthly', 'yearly', 'custom'] as const).map(
              (p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPreset(p)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer ${
                    preset === p
                      ? 'bg-[#5537EE] text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {p}
                </button>
              ),
            )}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}
        </div>
      </Card>

      {/* Accounting vs Cash Flow vs Balance Sheet Distinction */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Accounting Profit / Loss
            </span>
            <Badge tone={r.netProfitPaise >= 0 ? 'green' : 'red'}>
              {r.netProfitPaise >= 0 ? 'Net Profit' : 'Net Loss'}
            </Badge>
          </div>
          <div
            className={`mt-2 text-2xl font-bold tabular-nums ${
              r.netProfitPaise >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatINR(r.netProfitPaise, { showSign: true })}
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500">
            <div className="flex justify-between">
              <span>Recorded Income</span>
              <span className="font-semibold text-emerald-600 tabular-nums">
                {formatINR(r.totalIncomePaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Recorded Expenses</span>
              <span className="font-semibold text-rose-600 tabular-nums">
                {formatINR(r.totalExpensePaise)}
              </span>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Period Cash Flow
            </span>
            <Badge tone="blue">CashBook</Badge>
          </div>
          <div
            className={`mt-2 text-2xl font-bold tabular-nums ${
              r.netCashFlowPaise >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatINR(r.netCashFlowPaise, { showSign: true })}
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500">
            <div className="flex justify-between">
              <span>Total Cash In</span>
              <span className="font-semibold text-emerald-600 tabular-nums">
                {formatINR(r.totalCashInPaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Total Cash Out</span>
              <span className="font-semibold text-rose-600 tabular-nums">
                {formatINR(r.totalCashOutPaise)}
              </span>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Live Balances
            </span>
            <Badge tone="brand">As of Today</Badge>
          </div>
          <div className="mt-2 text-2xl font-bold text-[#5537EE] tabular-nums dark:text-indigo-300">
            {formatINR(r.currentCashBalancePaise)}
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500">
            <div className="flex justify-between">
              <span>Total Receivable</span>
              <span className="font-semibold text-emerald-600 tabular-nums">
                {formatINR(r.totalReceivablePaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Total Payable</span>
              <span className="font-semibold text-amber-600 tabular-nums">
                {formatINR(r.totalPayablePaise)}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Report Sub-tabs */}
      <div className="no-print flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {(
          [
            { id: 'overview', label: 'Trends & Cash Flow' },
            { id: 'income_expense', label: 'Income & Expense Breakdown' },
            { id: 'parties', label: 'Party, Receivable & Payable Reports' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#5537EE] text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Income vs Expense Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <IncomeVsExpenseChart data={r.periodTrend} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cash Flow Report</CardTitle>
            </CardHeader>
            <CardContent>
              <CashFlowTrendChart data={r.periodTrend} />
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Receivable vs Payable Position</CardTitle>
            </CardHeader>
            <CardContent>
              <ReceivableVsPayableChart
                totalReceivablePaise={r.totalReceivablePaise}
                totalPayablePaise={r.totalPayablePaise}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'income_expense' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Income Report by Category</CardTitle>
              <span className="text-xs font-semibold text-emerald-600 tabular-nums">
                {formatINR(r.totalIncomePaise)}
              </span>
            </CardHeader>
            <CardContent>
              {r.incomeByCategory.length === 0 ? (
                <EmptyState
                  title="No income in selected period"
                  description="Try choosing a wider date range or recording income."
                />
              ) : (
                <div className="space-y-3">
                  {r.incomeByCategory.map((row) => (
                    <div key={row.categoryName} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {row.categoryName} ({row.count})
                        </span>
                        <span className="font-semibold tabular-nums text-emerald-600">
                          {formatINR(row.amountPaise)} ({row.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${Math.min(100, row.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Expense Report by Category</CardTitle>
              <span className="text-xs font-semibold text-rose-600 tabular-nums">
                {formatINR(r.totalExpensePaise)}
              </span>
            </CardHeader>
            <CardContent>
              {r.expenseByCategory.length === 0 ? (
                <EmptyState
                  title="No expenses in selected period"
                  description="Try choosing a wider date range or recording expenses."
                />
              ) : (
                <div className="space-y-3">
                  {r.expenseByCategory.map((row) => (
                    <div key={row.categoryName} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {row.categoryName} ({row.count})
                        </span>
                        <span className="font-semibold tabular-nums text-rose-600">
                          {formatINR(row.amountPaise)} ({row.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-rose-500"
                          style={{ width: `${Math.min(100, row.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'parties' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Customer Receivable Report</CardTitle>
              <span className="text-xs font-semibold text-emerald-600 tabular-nums">
                {formatINR(r.customerReceivablePaise)}
              </span>
            </CardHeader>
            <CardContent>
              {customersOutstanding.length === 0 ? (
                <EmptyState
                  title="No outstanding customer balances"
                  description="All customer accounts are currently settled."
                />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {customersOutstanding.map((p) => (
                    <Link
                      key={p.id}
                      to="/khata/$partyId"
                      params={{ partyId: p.id }}
                      className="flex items-center justify-between py-2.5 text-xs hover:opacity-80"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.phone || 'No phone'}
                        </div>
                      </div>
                      <div
                        className={`text-right font-bold tabular-nums ${
                          p.netBalancePaise >= 0
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {formatINR(p.netBalancePaise, { showSign: true })}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Supplier Payable Report</CardTitle>
              <span className="text-xs font-semibold text-amber-600 tabular-nums">
                {formatINR(r.supplierPayablePaise)}
              </span>
            </CardHeader>
            <CardContent>
              {suppliersOutstanding.length === 0 ? (
                <EmptyState
                  title="No outstanding supplier balances"
                  description="All supplier accounts are currently settled."
                />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {suppliersOutstanding.map((p) => (
                    <Link
                      key={p.id}
                      to="/khata/$partyId"
                      params={{ partyId: p.id }}
                      className="flex items-center justify-between py-2.5 text-xs hover:opacity-80"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.phone || 'No phone'}
                        </div>
                      </div>
                      <div
                        className={`text-right font-bold tabular-nums ${
                          p.netBalancePaise >= 0
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {formatINR(p.netBalancePaise, { showSign: true })}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
