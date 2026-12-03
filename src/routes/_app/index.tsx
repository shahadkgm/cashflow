import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Calendar,
  HandCoins,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  CashFlowTrendChart,
  ExpenseBreakdownDonut,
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
import {
  dashboardChartQueryOptions,
  dashboardSummaryQueryOptions,
} from '@/client/queries/financeQueries'
import { useUIStore } from '@/client/store/uiStore'
import type { ChartGranularity } from '@/shared/types/finance'
import { formatDisplayDate } from '@/shared/utils/date'
import { formatINR } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/')({
  beforeLoad: () => {
    throw redirect({ to: '/khata' })
  },
  component: DashboardPage,
})

function DashboardPage() {
  const { openQuickModal } = useUIStore()
  const [granularity, setGranularity] = useState<ChartGranularity>('monthly')

  const summaryQuery = useQuery(dashboardSummaryQueryOptions())
  const chartQuery = useQuery(dashboardChartQueryOptions(granularity))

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

  const d = summaryQuery.data
  const chartData = chartQuery.data ?? []

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Financial Overview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time receivables, payables, cash balance, and monthly performance
            </p>
          </div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today: {formatDisplayDate(d.todaySummary.dateKey)} (IST)
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => openQuickModal('transaction')}
          >
            Add Transaction
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<UserPlus className="h-3.5 w-3.5 text-[#5537EE]" />}
            onClick={() => openQuickModal('customer')}
          >
            Add Customer
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Users className="h-3.5 w-3.5 text-amber-600" />}
            onClick={() => openQuickModal('supplier')}
          >
            Add Supplier
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<ArrowUpRight className="h-3.5 w-3.5 text-rose-600" />}
            onClick={() => openQuickModal('you_gave')}
          >
            Money Given
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />}
            onClick={() => openQuickModal('you_got')}
          >
            Money Received
          </Button>
          <Button
            size="sm"
            variant="success"
            leftIcon={<ArrowDownLeft className="h-3.5 w-3.5" />}
            onClick={() => openQuickModal('cash_in')}
          >
            Cash In
          </Button>
          <Button
            size="sm"
            variant="danger"
            leftIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
            onClick={() => openQuickModal('cash_out')}
          >
            Cash Out
          </Button>
        </div>
      </div>

      {/* 8 Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Receivable"
          amountPaise={d.totalReceivablePaise}
          subtitle="Money people owe you"
          tone="green"
          icon={<HandCoins className="h-4 w-4" />}
          to="/khata"
        />
        <KpiCard
          title="Total Payable"
          amountPaise={d.totalPayablePaise}
          subtitle="Money you owe others"
          tone="orange"
          icon={<BookOpen className="h-4 w-4" />}
          to="/khata"
        />
        <KpiCard
          title="Today's Cash In"
          amountPaise={d.todayCashInPaise}
          comparison={formatDeltaText(
            d.todayCashInPaise,
            d.yesterdayCashInPaise,
            'vs yesterday',
          )}
          tone="green"
          icon={<ArrowDownLeft className="h-4 w-4" />}
          to="/cashbook"
        />
        <KpiCard
          title="Today's Cash Out"
          amountPaise={d.todayCashOutPaise}
          comparison={formatDeltaText(
            d.todayCashOutPaise,
            d.yesterdayCashOutPaise,
            'vs yesterday',
          )}
          tone="red"
          icon={<ArrowUpRight className="h-4 w-4" />}
          to="/cashbook"
        />
        <KpiCard
          title="Current Cash Balance"
          amountPaise={d.currentCashBalancePaise}
          subtitle="All-time CashBook net balance"
          tone={d.currentCashBalancePaise >= 0 ? 'brand' : 'red'}
          icon={<Wallet className="h-4 w-4" />}
          to="/cashbook"
        />
        <KpiCard
          title="Income This Month"
          amountPaise={d.monthIncomePaise}
          comparison={formatDeltaText(
            d.monthIncomePaise,
            d.prevMonthIncomePaise,
            'vs last month',
          )}
          tone="green"
          icon={<TrendingUp className="h-4 w-4" />}
          to="/income"
        />
        <KpiCard
          title="Expenses This Month"
          amountPaise={d.monthExpensePaise}
          comparison={formatDeltaText(
            d.monthExpensePaise,
            d.prevMonthExpensePaise,
            'vs last month',
          )}
          tone="red"
          icon={<TrendingDown className="h-4 w-4" />}
          to="/expenses"
        />
        <KpiCard
          title="Net Monthly Balance"
          amountPaise={d.netMonthlyBalancePaise}
          comparison={formatDeltaText(
            d.netMonthlyBalancePaise,
            d.prevMonthNetBalancePaise,
            'vs last month',
          )}
          tone={d.netMonthlyBalancePaise >= 0 ? 'green' : 'red'}
          icon={<Receipt className="h-4 w-4" />}
          to="/reports"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Income vs Expenses</CardTitle>
              <p className="text-xs text-slate-500">
                Accounting income compared with categorized expenses
              </p>
            </div>
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
              {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition cursor-pointer ${
                    granularity === g
                      ? 'bg-[#5537EE] text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <IncomeVsExpenseChart data={chartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Cash Flow Trend</CardTitle>
              <p className="text-xs text-slate-500">
                CashBook inflows and outflows ({granularity})
              </p>
            </div>
            <Link
              to="/cashbook"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5537EE] hover:underline"
            >
              Open CashBook <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            <CashFlowTrendChart data={chartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Expense Breakdown (This Month)</CardTitle>
              <p className="text-xs text-slate-500">
                Spending distribution by category
              </p>
            </div>
            <Link
              to="/expenses"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5537EE] hover:underline"
            >
              Manage <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            <ExpenseBreakdownDonut data={d.expenseBreakdown} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Receivable vs Payable</CardTitle>
              <p className="text-xs text-slate-500">
                Net KhataBook balances across active customers & suppliers
              </p>
            </div>
            <Link
              to="/khata"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5537EE] hover:underline"
            >
              View Khata <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            <ReceivableVsPayableChart
              totalReceivablePaise={d.totalReceivablePaise}
              totalPayablePaise={d.totalPayablePaise}
            />
          </CardContent>
        </Card>
      </div>

      {/* Today & Monthly Summaries + Upcoming Reminders */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s Transaction Summary</CardTitle>
            <Badge tone="brand">{d.todaySummary.transactionCount} entries</Badge>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <SummaryRow
              label="Cash In"
              value={formatINR(d.todaySummary.cashInPaise)}
              tone="green"
            />
            <SummaryRow
              label="Cash Out"
              value={formatINR(d.todaySummary.cashOutPaise)}
              tone="red"
            />
            <SummaryRow
              label="Recorded Income"
              value={formatINR(d.todaySummary.incomePaise)}
              tone="green"
            />
            <SummaryRow
              label="Recorded Expenses"
              value={formatINR(d.todaySummary.expensePaise)}
              tone="red"
            />
            <SummaryRow
              label="Khata Given"
              value={formatINR(d.todaySummary.khataGivenPaise)}
            />
            <SummaryRow
              label="Khata Received"
              value={formatINR(d.todaySummary.khataGotPaise)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Summary ({d.monthlySummary.monthLabel})</CardTitle>
            <Calendar className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <SummaryRow
              label="Total Income"
              value={formatINR(d.monthlySummary.incomePaise)}
              tone="green"
            />
            <SummaryRow
              label="Total Expenses"
              value={formatINR(d.monthlySummary.expensePaise)}
              tone="red"
            />
            <SummaryRow
              label="Net Income Balance"
              value={formatINR(d.monthlySummary.netProfitPaise, { showSign: true })}
              tone={d.monthlySummary.netProfitPaise >= 0 ? 'green' : 'red'}
            />
            <SummaryRow
              label="Monthly Cash In"
              value={formatINR(d.monthlySummary.cashInPaise)}
            />
            <SummaryRow
              label="Monthly Cash Out"
              value={formatINR(d.monthlySummary.cashOutPaise)}
            />
            <SummaryRow
              label="Savings Rate"
              value={
                d.monthlySummary.savingsRatePercent !== null
                  ? `${d.monthlySummary.savingsRatePercent}%`
                  : '—'
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-500" />
              <CardTitle>Upcoming Payment Reminders</CardTitle>
            </div>
            <Link
              to="/khata"
              className="text-xs font-medium text-[#5537EE] hover:underline"
            >
              Manage
            </Link>
          </CardHeader>
          <CardContent>
            {d.upcomingReminders.length === 0 ? (
              <EmptyState
                title="No pending reminders"
                description="Set due dates on party accounts to track upcoming collections and payables."
              />
            ) : (
              <div className="space-y-2.5">
                {d.upcomingReminders.map((rem) => (
                  <Link
                    key={rem.id}
                    to="/khata/$partyId"
                    params={{ partyId: rem.partyId }}
                    className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900 dark:text-slate-100">
                        {rem.partyName}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Due {formatDisplayDate(rem.dueDateKey)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatINR(rem.amountPaise)}
                      </div>
                      <Badge
                        tone={
                          rem.status === 'overdue'
                            ? 'red'
                            : rem.status === 'due_soon'
                              ? 'orange'
                              : 'blue'
                        }
                      >
                        {rem.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Customers & Suppliers Outstanding + Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Customers Outstanding</CardTitle>
            <Link
              to="/khata"
              className="text-xs font-medium text-[#5537EE] hover:underline"
            >
              All Customers
            </Link>
          </CardHeader>
          <CardContent>
            {d.topCustomersOutstanding.length === 0 ? (
              <EmptyState
                title="No outstanding customer balances"
                description="Add customers and record Khata entries to track who owes you."
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openQuickModal('customer')}
                  >
                    Add Customer
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {d.topCustomersOutstanding.map((party) => (
                  <Link
                    key={party.id}
                    to="/khata/$partyId"
                    params={{ partyId: party.id }}
                    className="flex items-center justify-between py-2.5 text-xs hover:opacity-80"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {party.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {party.phone || 'No phone'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`font-semibold tabular-nums ${
                          party.netBalancePaise >= 0
                            ? 'text-emerald-600'
                            : 'text-amber-600'
                        }`}
                      >
                        {formatINR(Math.abs(party.netBalancePaise))}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {party.netBalancePaise >= 0 ? 'You will get' : 'You will give'}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Suppliers Outstanding</CardTitle>
            <Link
              to="/khata"
              className="text-xs font-medium text-[#5537EE] hover:underline"
            >
              All Suppliers
            </Link>
          </CardHeader>
          <CardContent>
            {d.topSuppliersOutstanding.length === 0 ? (
              <EmptyState
                title="No outstanding supplier balances"
                description="Add suppliers to track amounts you owe or advances paid."
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openQuickModal('supplier')}
                  >
                    Add Supplier
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {d.topSuppliersOutstanding.map((party) => (
                  <Link
                    key={party.id}
                    to="/khata/$partyId"
                    params={{ partyId: party.id }}
                    className="flex items-center justify-between py-2.5 text-xs hover:opacity-80"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {party.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {party.phone || 'No phone'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`font-semibold tabular-nums ${
                          party.netBalancePaise < 0
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {formatINR(Math.abs(party.netBalancePaise))}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {party.netBalancePaise < 0 ? 'You will give' : 'Advance / Receivable'}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Recent Transactions</CardTitle>
            <p className="text-xs text-slate-500">
              Consolidated feed across CashBook, Khata, Income & Expenses (linked entries deduplicated)
            </p>
          </div>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#5537EE] hover:underline"
          >
            View All <ArrowRight className="h-3 w-3" />
          </Link>
        </CardHeader>
        <CardContent>
          {d.recentTransactions.length === 0 ? (
            <EmptyState
              title="Welcome to KhataFlow — Start your ledger"
              description="Your database is clean and ready. Use the Quick Actions above to add your first customer, Cash In, or expense."
              action={
                <Button size="sm" onClick={() => openQuickModal('transaction')}>
                  + Record First Transaction
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                    <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                      <th className="pb-2.5 font-medium">Date</th>
                      <th className="pb-2.5 font-medium">Description</th>
                      <th className="pb-2.5 font-medium">Module</th>
                      <th className="pb-2.5 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {d.recentTransactions.map((tx) => (
                      <tr key={`${tx.source}-${tx.id}`}>
                        <td className="py-3 text-slate-500 whitespace-nowrap">
                          {formatDisplayDate(tx.dateKey)}
                        </td>
                        <td className="py-3 font-medium text-slate-900 dark:text-slate-100">
                          <div>{tx.description}</div>
                          {tx.partyName && (
                            <div className="text-[11px] text-slate-400">
                              Party: {tx.partyName}
                            </div>
                          )}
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
                      </tr>
                    ))}
                  </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function KpiCard({
  title,
  amountPaise,
  subtitle,
  comparison,
  tone,
  icon,
  to,
}: {
  title: string
  amountPaise: number
  subtitle?: string
  comparison?: string
  tone: 'green' | 'red' | 'orange' | 'brand'
  icon: ReactNode
  to: string
}) {
  const iconTone = {
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    red: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    orange: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    brand: 'bg-[#5537EE]/10 text-[#5537EE] dark:bg-[#5537EE]/20 dark:text-indigo-300',
  }[tone]

  const amountTone = {
    green: 'text-emerald-700 dark:text-emerald-400',
    red: 'text-rose-700 dark:text-rose-400',
    orange: 'text-amber-700 dark:text-amber-400',
    brand: 'text-slate-900 dark:text-white',
  }[tone]

  return (
    <Link
      to={to}
      className="group block rounded-xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-[#5537EE]/40 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {title}
        </span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconTone}`}>
          {icon}
        </span>
      </div>
      <div className={`mt-3 text-xl font-bold tracking-tight tabular-nums ${amountTone}`}>
        {formatINR(amountPaise)}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>{comparison ?? subtitle}</span>
        <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
      </div>
    </Link>
  )
}

function SummaryRow({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: 'green' | 'red'
}) {
  const color =
    tone === 'green'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'red'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-slate-900 dark:text-slate-100'
  return (
    <div className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 last:pb-0 dark:border-slate-800">
      <span className="text-slate-500 dark:text-slate-400">{label}</span>
      <span className={`font-semibold tabular-nums ${color}`}>{value}</span>
    </div>
  )
}

function formatDeltaText(
  currentPaise: number,
  previousPaise: number,
  suffix: string,
): string {
  if (previousPaise === 0) {
    return currentPaise === 0 ? `₹0.00 ${suffix}` : `New activity ${suffix}`
  }
  const diff = currentPaise - previousPaise
  const pct = Math.round((diff / Math.abs(previousPaise)) * 100)
  const sign = pct > 0 ? '+' : ''
  return `${sign}${pct}% ${suffix}`
}
