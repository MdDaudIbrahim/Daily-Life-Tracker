import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  Sector,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { format } from 'date-fns';
import { BarChart3, TrendingDown, PieChart as PieChartIcon } from 'lucide-react';
import type { Expense } from '../hooks/useExpenses';
import { formatBDT, parseLocalDate } from '../utils/formatters';

const CHART_PALETTE = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
  '#f97316',
];

interface ActiveSectorProps {
  cx: number;
  cy: number;
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
  fill: string;
}

function renderActiveDonutShape(props: unknown) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } =
    props as ActiveSectorProps;

  return (
    <g>
      {/* Expanding outer glow halo */}
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={outerRadius + 4}
        outerRadius={outerRadius + 10}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        cornerRadius={8}
        className="donut-active-halo"
      />
      {/* Elevated primary slice */}
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={Math.max(46, innerRadius - 2)}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        cornerRadius={7}
        stroke="var(--bg-surface)"
        strokeWidth={2}
      />
    </g>
  );
}

interface ExpenseAnalyticsDeckProps {
  expenses: Expense[];
  selectedMonth: string;
  onSelectMonth: (monthKey: string) => void;
  chartMonthOptions: string[];
  totalFundsForMonth: number;
  dailySafeSpend: number | null;
  activeCategoryFilter: string;
  onToggleCategoryFilter: (category: string) => void;
}

const ExpenseAnalyticsDeck: React.FC<ExpenseAnalyticsDeckProps> = ({
  expenses,
  selectedMonth,
  onSelectMonth,
  chartMonthOptions,
  totalFundsForMonth,
  dailySafeSpend,
  activeCategoryFilter,
  onToggleCategoryFilter,
}) => {
  const [trendTab, setTrendTab] = useState<'daily' | 'burndown'>('daily');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const selectedMonthLabel = format(parseLocalDate(`${selectedMonth}-01`), 'MMMM yyyy');

  const monthExpenses = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    return expenses.filter((exp) => {
      const d = parseLocalDate(exp.date);
      return d.getFullYear() === year && d.getMonth() + 1 === month;
    });
  }, [expenses, selectedMonth]);

  const monthTotal = useMemo(
    () => monthExpenses.reduce((sum, item) => sum + item.amount, 0),
    [monthExpenses]
  );

  // Build daily spending and running balance series
  const dailyAndBurndownData = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const today = new Date();
    const isCurrentMonth =
      today.getFullYear() === year && today.getMonth() + 1 === month;
    const cutoffDay = isCurrentMonth ? today.getDate() : daysInMonth;

    const dailyAmounts = new Array<number>(daysInMonth).fill(0);
    for (const exp of monthExpenses) {
      const d = parseLocalDate(exp.date);
      const idx = d.getDate() - 1;
      if (idx >= 0 && idx < daysInMonth) {
        dailyAmounts[idx] += exp.amount;
      }
    }

    let runningSpend = 0;
    return dailyAmounts.map((amount, idx) => {
      const day = idx + 1;
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const displayDate = format(parseLocalDate(dateStr), 'MMM d');
      runningSpend += amount;
      const isFutureDay = isCurrentMonth && day > cutoffDay;

      return {
        date: dateStr,
        displayDate,
        day,
        amount,
        cumulativeSpend: isFutureDay ? null : runningSpend,
        remainingBalance:
          isFutureDay || totalFundsForMonth <= 0
            ? null
            : Math.max(0, totalFundsForMonth - runningSpend),
      };
    });
  }, [monthExpenses, selectedMonth, totalFundsForMonth]);

  // Aggregate spending by category
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of monthExpenses) {
      map.set(exp.category, (map.get(exp.category) || 0) + exp.amount);
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        share: monthTotal > 0 ? (amount / monthTotal) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .map((item, idx) => ({ ...item, color: CHART_PALETTE[idx % CHART_PALETTE.length] }));
  }, [monthExpenses, monthTotal]);

  const filteredIndex = useMemo(() => {
    if (activeCategoryFilter === 'all') return null;
    const idx = categoryBreakdown.findIndex((c) => c.category === activeCategoryFilter);
    return idx >= 0 ? idx : null;
  }, [activeCategoryFilter, categoryBreakdown]);

  // Active index prioritizes live hover, falling back to currently filtered category
  const activeIndex = hoveredIndex !== null ? hoveredIndex : filteredIndex;
  const activeSlice =
    activeIndex !== null && categoryBreakdown[activeIndex]
      ? categoryBreakdown[activeIndex]
      : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Daily Spending Trend / Balance Burn-Down (7 cols) */}
      <div className="lg:col-span-7 surface-card p-4 sm:p-6 flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-elevated border border-hairline w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setTrendTab('daily')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                trendTab === 'daily'
                  ? 'bg-surface text-ink shadow-xs border border-hairline'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <BarChart3 size={14} className="text-accent shrink-0" />
              <span>Daily Trend</span>
            </button>
            <button
              type="button"
              onClick={() => setTrendTab('burndown')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                trendTab === 'burndown'
                  ? 'bg-surface text-ink shadow-xs border border-hairline'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <TrendingDown size={14} className="text-emerald-500 shrink-0" />
              <span>Balance Burn-Down</span>
            </button>
          </div>

          <select
            aria-label="Select analytics month"
            value={selectedMonth}
            onChange={(e) => onSelectMonth(e.target.value)}
            className="input-field w-full sm:w-40 py-2 sm:py-1.5 text-xs"
          >
            {chartMonthOptions.map((monthYear) => (
              <option key={monthYear} value={monthYear}>
                {format(parseLocalDate(`${monthYear}-01`), 'MMMM yyyy')}
              </option>
            ))}
          </select>
        </div>

        {trendTab === 'daily' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted mb-3">
              <span>Daily BDT spending across {selectedMonthLabel}</span>
              {dailySafeSpend !== null && dailySafeSpend > 0 && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                  <span className="w-3 border-t-2 border-dashed border-emerald-500" />
                  Safe limit: {formatBDT(dailySafeSpend)}/day
                </span>
              )}
            </div>
            <div className="h-[225px] sm:h-[295px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyAndBurndownData} margin={{ top: 8, right: 6, left: -6, bottom: 14 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                  <XAxis
                    dataKey="displayDate"
                    angle={-38}
                    textAnchor="end"
                    height={52}
                    interval={2}
                    tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) => `৳${v}`}
                    tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--accent-soft)' }}
                    formatter={(value: number) => [formatBDT(value), 'Spent']}
                    labelFormatter={(label) => `Date: ${label}`}
                    contentStyle={{
                      backgroundColor: 'var(--chart-tooltip-bg)',
                      border: '1px solid var(--chart-tooltip-border)',
                      borderRadius: '12px',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                  />
                  {dailySafeSpend !== null && dailySafeSpend > 0 && (
                    <ReferenceLine
                      y={dailySafeSpend}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                    />
                  )}
                  <Bar
                    dataKey="amount"
                    fill="var(--accent)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={22}
                    animationDuration={650}
                    animationEasing="ease-out"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted mb-3">
              <span>Remaining balance runway vs. cumulative spend</span>
              <div className="flex items-center gap-3 font-mono text-[11px]">
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Left Balance
                </span>
                <span className="inline-flex items-center gap-1 text-accent">
                  <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                  Cumulative Spent
                </span>
              </div>
            </div>
            {totalFundsForMonth > 0 ? (
              <div className="h-[225px] sm:h-[295px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={dailyAndBurndownData}
                    margin={{ top: 8, right: 6, left: -4, bottom: 14 }}
                  >
                    <defs>
                      <linearGradient id="leftBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="cumSpendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                    <XAxis
                      dataKey="displayDate"
                      interval={3}
                      tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v: number) => `৳${v}`}
                      tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={60}
                    />
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        formatBDT(value),
                        name === 'remainingBalance' ? 'Remaining Left' : 'Cumulative Spent',
                      ]}
                      contentStyle={{
                        backgroundColor: 'var(--chart-tooltip-bg)',
                        border: '1px solid var(--chart-tooltip-border)',
                        borderRadius: '12px',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="remainingBalance"
                      stroke="#10b981"
                      strokeWidth={2.2}
                      fill="url(#leftBalanceGrad)"
                      connectNulls={false}
                      animationDuration={700}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulativeSpend"
                      stroke="var(--accent)"
                      strokeWidth={2.2}
                      fill="url(#cumSpendGrad)"
                      connectNulls={false}
                      animationDuration={700}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[260px] sm:h-[295px] rounded-xl bg-elevated border border-dashed border-hairline flex items-center justify-center p-6 text-center text-xs text-ink-muted">
                Set an Initial Balance for {selectedMonthLabel} above to visualize your day-by-day
                remaining balance runway.
              </div>
            )}
          </>
        )}
      </div>

      {/* Category distribution donut chart */}
      <div className="lg:col-span-5 surface-card p-4 sm:p-6 flex flex-col">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <h2 className="text-base font-semibold text-ink flex items-center gap-2">
              <PieChartIcon size={16} className="text-accent" />
              <span>Category Distribution</span>
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Hover slices or pills to inspect · click to filter
            </p>
          </div>
          {activeCategoryFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onToggleCategoryFilter('all')}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-accent-soft text-accent hover:bg-accent hover:text-white transition-colors shrink-0"
            >
              Clear filter
            </button>
          )}
        </div>

        {categoryBreakdown.length > 0 ? (
          <div className="flex-1 flex flex-col justify-between gap-3">
            <div className="relative h-[220px] sm:h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={64}
                    outerRadius={92}
                    paddingAngle={3.5}
                    cornerRadius={7}
                    activeIndex={activeIndex ?? undefined}
                    activeShape={renderActiveDonutShape}
                    isAnimationActive={true}
                    animationBegin={60}
                    animationDuration={850}
                    animationEasing="ease-out"
                    onMouseEnter={(_, idx) => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={(entry: { category?: string }) => {
                      if (entry?.category) onToggleCategoryFilter(entry.category);
                    }}
                    className="cursor-pointer outline-none"
                  >
                    {categoryBreakdown.map((entry, idx) => {
                      const isOtherActive = activeIndex !== null && activeIndex !== idx;
                      return (
                        <Cell
                          key={entry.category}
                          fill={entry.color}
                          opacity={isOtherActive ? 0.38 : 1}
                          stroke="var(--bg-surface)"
                          strokeWidth={2}
                        />
                      );
                    })}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>

              {/* Center summary readout */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-[114px] h-[114px] rounded-full bg-elevated/70 dark:bg-[#1b1b1b] border border-hairline/80 dark:border-[#343434] flex flex-col items-center justify-center text-center px-2 transition-all duration-200">
                  {activeSlice ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-ink-secondary max-w-[96px]">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: activeSlice.color }}
                        />
                        <span className="truncate">{activeSlice.category}</span>
                      </span>
                      <span className="metric-num font-display text-[15px] font-bold text-ink mt-1 leading-tight">
                        {formatBDT(activeSlice.amount)}
                      </span>
                      <span
                        className="mt-1 px-1.5 py-0.5 rounded-full font-mono text-[10px] font-semibold"
                        style={{
                          backgroundColor: `${activeSlice.color}1F`,
                          color: activeSlice.color,
                        }}
                      >
                        {activeSlice.share.toFixed(1)}%
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                        Total Spent
                      </span>
                      <span className="metric-num font-display text-base font-bold text-ink mt-1 leading-tight">
                        {formatBDT(monthTotal)}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted mt-0.5">
                        {categoryBreakdown.length} categories
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Category legend buttons */}
            <div className="grid grid-cols-2 gap-1.5 pt-3 border-t border-hairline">
              {categoryBreakdown.map((item, idx) => {
                const isSelected = activeCategoryFilter === item.category;
                const isHighlighted = activeIndex === idx;
                return (
                  <button
                    key={item.category}
                    type="button"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={() => onToggleCategoryFilter(item.category)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-medium border transition-all duration-150 ${
                      isSelected
                        ? 'bg-accent-soft border-accent/40 text-accent shadow-xs'
                        : isHighlighted
                          ? 'bg-elevated border-hairline-strong text-ink -translate-y-px'
                          : 'bg-elevated/60 border-hairline text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 transition-transform duration-150"
                        style={{
                          backgroundColor: item.color,
                          transform: isHighlighted ? 'scale(1.25)' : 'scale(1)',
                        }}
                      />
                      <span className="truncate">{item.category}</span>
                    </span>
                    <span className="metric-num font-mono text-[10px] text-ink-muted shrink-0">
                      {item.share.toFixed(0)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-[240px] flex items-center justify-center rounded-xl bg-elevated border border-dashed border-hairline text-xs text-ink-muted p-6 text-center">
            Log expenses in {selectedMonthLabel} to unlock the interactive Donut chart.
          </div>
        )}
      </div>
    </div>
  );
};

export default ExpenseAnalyticsDeck;
