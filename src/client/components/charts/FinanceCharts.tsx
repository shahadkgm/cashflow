import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { DashboardChartSeriesPoint } from '@/shared/types/finance'
import { formatCompactINR, formatINR } from '@/shared/utils/money'

export function IncomeVsExpenseChart({
  data,
}: {
  data: DashboardChartSeriesPoint[]
}) {
  const hasAnyValue = data.some((d) => d.incomePaise > 0 || d.expensePaise > 0)
  if (!hasAnyValue) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        Record income or expenses to see your comparison chart.
      </div>
    )
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v: number) => formatCompactINR(v)}
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={62}
          />
          <Tooltip
            formatter={(value: number, name: string) => [formatINR(value), name]}
            contentStyle={{
              borderRadius: 10,
              borderColor: '#E2E8F0',
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar
            dataKey="incomePaise"
            name="Income"
            fill="#10B981"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
          <Bar
            dataKey="expensePaise"
            name="Expense"
            fill="#F43F5E"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CashFlowTrendChart({
  data,
}: {
  data: DashboardChartSeriesPoint[]
}) {
  const hasAnyValue = data.some((d) => d.cashInPaise > 0 || d.cashOutPaise > 0)
  if (!hasAnyValue) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        Record Cash In or Cash Out entries to visualize cash flow.
      </div>
    )
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="cashInFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="cashOutFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v: number) => formatCompactINR(v)}
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={62}
          />
          <Tooltip
            formatter={(value: number, name: string) => [formatINR(value), name]}
            contentStyle={{
              borderRadius: 10,
              borderColor: '#E2E8F0',
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Area
            type="monotone"
            dataKey="cashInPaise"
            name="Cash In"
            stroke="#10B981"
            strokeWidth={2}
            fill="url(#cashInFill)"
          />
          <Area
            type="monotone"
            dataKey="cashOutPaise"
            name="Cash Out"
            stroke="#F43F5E"
            strokeWidth={2}
            fill="url(#cashOutFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ExpenseBreakdownDonut({
  data,
}: {
  data: Array<{
    categoryName: string
    color: string
    amountPaise: number
    percentage: number
  }>
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        No expenses recorded this month yet.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="amountPaise"
              nameKey="categoryName"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={82}
              paddingAngle={2}
            >
              {data.map((entry) => (
                <Cell key={entry.categoryName} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number) => formatINR(value)}
              contentStyle={{
                borderRadius: 10,
                borderColor: '#E2E8F0',
                fontSize: 12,
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {data.map((item) => (
          <div
            key={item.categoryName}
            className="flex items-center justify-between text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                {item.categoryName}
              </span>
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(item.amountPaise)}
              </span>
              <span className="ml-1.5 text-slate-400">({item.percentage}%)</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function ReceivableVsPayableChart({
  totalReceivablePaise,
  totalPayablePaise,
}: {
  totalReceivablePaise: number
  totalPayablePaise: number
}) {
  const total = totalReceivablePaise + totalPayablePaise
  if (total === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        All party balances are settled (₹0.00).
      </div>
    )
  }

  const chartData = [
    {
      name: 'Receivable (You Get)',
      amountPaise: totalReceivablePaise,
      fill: '#10B981',
    },
    {
      name: 'Payable (You Give)',
      amountPaise: totalPayablePaise,
      fill: '#F97316',
    },
  ]

  const netPositionPaise = totalReceivablePaise - totalPayablePaise

  return (
    <div className="space-y-4">
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
            <XAxis
              type="number"
              tickFormatter={(v: number) => formatCompactINR(v)}
              tick={{ fontSize: 11, fill: '#64748B' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={130}
              tick={{ fontSize: 11, fill: '#64748B' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value: number) => [formatINR(value), 'Amount']}
              contentStyle={{
                borderRadius: 10,
                borderColor: '#E2E8F0',
                fontSize: 12,
              }}
            />
            <Bar dataKey="amountPaise" radius={[0, 6, 6, 0]} maxBarSize={30}>
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
        <div>
          <div className="text-slate-500">To Receive</div>
          <div className="mt-0.5 font-semibold text-emerald-600 tabular-nums">
            {formatINR(totalReceivablePaise)}
          </div>
        </div>
        <div>
          <div className="text-slate-500">To Pay</div>
          <div className="mt-0.5 font-semibold text-amber-600 tabular-nums">
            {formatINR(totalPayablePaise)}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Net Khata</div>
          <div
            className={`mt-0.5 font-semibold tabular-nums ${
              netPositionPaise >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatINR(netPositionPaise, { showSign: true })}
          </div>
        </div>
      </div>
    </div>
  )
}
