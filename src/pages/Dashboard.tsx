import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  CalendarCheck2,
  FileText,
  CloudSun,
  Newspaper,
  ArrowUpRight,
  Sparkles,
  CheckCircle2,
  Circle,
  TrendingUp,
  TrendingDown,
  Coins,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, Tooltip, XAxis } from 'recharts';
import { format, subDays } from 'date-fns';
import { useAuth } from '../hooks/useAuth';
import { useNotes } from '../hooks/useNotes';
import { useRoutines } from '../hooks/useRoutines';
import { useExpenses } from '../hooks/useExpenses';
import { useBudgets } from '../hooks/useBudgets';
import { formatBDT, formatTime12h, getMonthKey, parseLocalDate } from '../utils/formatters';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const Dashboard: React.FC = () => {
  const { user, isDemoMode, enterDemoMode, signInWithGoogle } = useAuth();
  const { notes } = useNotes();
  const { routines, toggleRoutine } = useRoutines();
  const { expenses } = useExpenses();
  const { getBudgetSummary } = useBudgets();

  const isActiveSession = Boolean(user || isDemoMode);
  const firstName = user?.displayName?.split(' ')[0] || (isDemoMode ? 'Explorer' : '');
  const currentMonthKey = getMonthKey(new Date());

  const expenseStats = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const previousMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const previousYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    let thisMonthTotal = 0;
    let lastMonthTotal = 0;

    for (const expense of expenses) {
      const d = parseLocalDate(expense.date);
      if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
        thisMonthTotal += expense.amount;
      } else if (d.getMonth() === previousMonth && d.getFullYear() === previousYear) {
        lastMonthTotal += expense.amount;
      }
    }

    const trendPercent =
      lastMonthTotal > 0 ? ((thisMonthTotal - lastMonthTotal) / lastMonthTotal) * 100 : null;

    return { monthlyTotal: thisMonthTotal, trendPercent };
  }, [expenses]);

  const currentWallet = useMemo(() => {
    const summary = getBudgetSummary(currentMonthKey);
    const remaining = summary.totalFunds - expenseStats.monthlyTotal;
    const usedPercent =
      summary.totalFunds > 0
        ? Math.min(100, (expenseStats.monthlyTotal / summary.totalFunds) * 100)
        : 0;
    return { ...summary, remaining, usedPercent };
  }, [currentMonthKey, expenseStats.monthlyTotal, getBudgetSummary]);

  const weeklySpendingData = useMemo(() => {
    const today = new Date();
    const buckets = Array.from({ length: 7 }, (_, i) => {
      const date = subDays(today, 6 - i);
      const key = format(date, 'yyyy-MM-dd');
      return { key, label: format(date, 'EEE'), amount: 0 };
    });
    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const exp of expenses) {
      const bucket = map.get(exp.date);
      if (bucket) bucket.amount += exp.amount;
    }
    return buckets;
  }, [expenses]);

  const notesLast7Days = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return notes.filter((note) => new Date(note.created_at).getTime() >= cutoff).length;
  }, [notes]);

  const completedRoutines = useMemo(
    () => routines.filter((r) => r.completed).length,
    [routines]
  );
  const routinePercent =
    routines.length > 0 ? Math.round((completedRoutines / routines.length) * 100) : 0;

  const quickModules = [
    {
      title: 'Expenses',
      fullTitle: 'Expense Tracker',
      description: 'Wallet balance, trend & donut charts, CSV/PDF export',
      to: '/expenses',
      icon: <Wallet size={17} />,
      accentClass: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      title: 'Routine',
      fullTitle: 'Daily Routine',
      description: 'Task progress tracking & 7-day class schedule',
      to: '/routine',
      icon: <CalendarCheck2 size={17} />,
      accentClass: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      title: 'Notes',
      fullTitle: 'Cloud Notes',
      description: 'Fast search, distraction-free reader & sync',
      to: '/notes',
      icon: <FileText size={17} />,
      accentClass: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    },
    {
      title: 'Weather',
      fullTitle: 'Weather Forecast',
      description: 'Real-time conditions & 5-day city outlook',
      to: '/weather',
      icon: <CloudSun size={17} />,
      accentClass: 'text-sky-500 bg-sky-500/10 border-sky-500/20',
    },
    {
      title: 'Tech News',
      fullTitle: 'Tech News',
      description: 'Latest developer, AI, and tech stories',
      to: '/news',
      icon: <Newspaper size={17} />,
      accentClass: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-7">
      {/* Page Hero */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-3.5 sm:gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.14em] text-accent font-semibold">
            Daily Life Tracker
          </p>
          <h1 className="text-2xl sm:text-4xl font-bold text-ink tracking-tight leading-tight">
            {getGreeting()}
            {firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="text-xs sm:text-sm text-ink-secondary max-w-2xl leading-relaxed">
            Track spending in BDT, monitor your remaining balance, stay on top of routines, and
            check live weather and news.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2 sm:gap-2.5 shrink-0">
          {!isActiveSession ? (
            <>
              <button type="button" onClick={enterDemoMode} className="btn-primary py-2 sm:py-2.5 text-xs sm:text-sm">
                <Sparkles size={14} />
                <span className="truncate">Try Demo</span>
              </button>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="btn-secondary py-2 sm:py-2.5 text-xs sm:text-sm"
              >
                <span className="truncate">Sign in</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/expenses" className="btn-primary py-2 sm:py-2.5 text-xs sm:text-sm">
                <Wallet size={14} />
                <span>Log Expense</span>
              </Link>
              <Link to="/notes" className="btn-secondary py-2 sm:py-2.5 text-xs sm:text-sm">
                <FileText size={14} />
                <span>New Note</span>
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Overview stats */}
      <section
        aria-label="Overview stats"
        className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4"
      >
        <Link
          to="/expenses"
          className="surface-card-interactive p-3.5 sm:p-5 flex flex-col justify-between gap-2 sm:gap-3"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-ink-secondary truncate">
              Balance Left
            </span>
            <span className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-emerald-500/10 text-emerald-500 shrink-0">
              <Coins size={14} className="sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-1.5 gap-y-0.5">
              <p
                className={`metric-num font-display text-lg sm:text-2xl font-bold tracking-tight truncate ${
                  currentWallet.hasBudget && currentWallet.remaining < 0
                    ? 'text-rose-500'
                    : 'text-ink'
                }`}
              >
                {currentWallet.hasBudget ? formatBDT(currentWallet.remaining) : 'Not set'}
              </p>
              {currentWallet.hasBudget && (
                <span className="font-mono text-[10px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {Math.max(0, Math.round(100 - currentWallet.usedPercent))}% left
                </span>
              )}
            </div>
            <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  currentWallet.remaining < 0 ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{
                  width: `${
                    currentWallet.hasBudget ? Math.max(4, 100 - currentWallet.usedPercent) : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </Link>

        <Link
          to="/expenses"
          className="surface-card-interactive p-3.5 sm:p-5 flex flex-col justify-between gap-2 sm:gap-3"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-ink-secondary truncate">
              Spent This Month
            </span>
            <span className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-indigo-500/10 text-indigo-500 shrink-0">
              <Wallet size={14} className="sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="space-y-1">
            <p className="metric-num font-display text-lg sm:text-2xl font-bold text-ink tracking-tight truncate">
              {formatBDT(expenseStats.monthlyTotal)}
            </p>
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[10px] sm:text-xs text-ink-muted truncate">
                {isActiveSession ? `${expenses.length} entries` : 'Demo / Sync'}
              </p>
              {expenseStats.trendPercent !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] font-mono font-medium px-1.5 py-0.5 rounded-full shrink-0 ${
                    expenseStats.trendPercent <= 0
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/10 text-rose-500'
                  }`}
                >
                  {expenseStats.trendPercent <= 0 ? (
                    <TrendingDown size={10} />
                  ) : (
                    <TrendingUp size={10} />
                  )}
                  {expenseStats.trendPercent > 0 ? '+' : ''}
                  {expenseStats.trendPercent.toFixed(0)}%
                </span>
              )}
            </div>
          </div>
        </Link>

        <Link
          to="/routine"
          className="surface-card-interactive p-3.5 sm:p-5 flex flex-col justify-between gap-2 sm:gap-3"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-ink-secondary truncate">
              Routine
            </span>
            <span className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-sky-500/10 text-sky-500 shrink-0">
              <CalendarCheck2 size={14} className="sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex items-baseline justify-between gap-1">
              <p className="metric-num font-display text-lg sm:text-2xl font-bold text-ink">
                {completedRoutines}
                <span className="text-xs sm:text-base font-normal text-ink-muted">
                  /{routines.length}
                </span>
              </p>
              <span className="font-mono text-[10px] sm:text-xs font-semibold text-accent">
                {routinePercent}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${routinePercent}%` }}
              />
            </div>
          </div>
        </Link>

        <Link
          to="/notes"
          className="surface-card-interactive p-3.5 sm:p-5 flex flex-col justify-between gap-2 sm:gap-3"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-ink-secondary truncate">
              Cloud Notes
            </span>
            <span className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-amber-500/10 text-amber-500 shrink-0">
              <FileText size={14} className="sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-1">
              <p className="metric-num font-display text-lg sm:text-2xl font-bold text-ink">
                {notes.length}
              </p>
              <span className="font-mono text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                +{notesLast7Days} wk
              </span>
            </div>
            <p className="text-[10px] sm:text-xs text-ink-muted truncate">Synced & searchable</p>
          </div>
        </Link>
      </section>

      {/* Spending chart & today's tasks */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* 7-Day Spending Pulse */}
        <div className="lg:col-span-7 surface-card p-4 sm:p-6 flex flex-col justify-between gap-3 sm:gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-ink">7-Day Spending</h2>
              <p className="text-[11px] sm:text-xs text-ink-muted mt-0.5">
                Daily spending over the last 7 days (BDT)
              </p>
            </div>
            <Link
              to="/expenses"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover transition-colors shrink-0"
            >
              <span>Analytics</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>

          {isActiveSession ? (
            <div className="h-44 sm:h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={weeklySpendingData}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="dashSpendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    padding={{ left: 12, right: 12 }}
                    tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(val: number) => [formatBDT(val), 'Spent']}
                    contentStyle={{
                      backgroundColor: 'var(--chart-tooltip-bg)',
                      border: '1px solid var(--chart-tooltip-border)',
                      borderRadius: '12px',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                      boxShadow: 'var(--shadow-card)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="var(--accent)"
                    strokeWidth={2.4}
                    fill="url(#dashSpendGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-44 sm:h-52 rounded-xl bg-elevated border border-dashed border-hairline flex flex-col items-center justify-center text-center p-5 gap-3">
              <p className="text-xs sm:text-sm text-ink-secondary">
                Sign in or activate Demo Mode to see live spending trends.
              </p>
              <button type="button" onClick={enterDemoMode} className="btn-secondary text-xs py-2">
                <Sparkles size={14} className="text-accent" />
                <span>Preview Sample Data</span>
              </button>
            </div>
          )}
        </div>

        {/* Today's Routine Focus */}
        <div className="lg:col-span-5 surface-card p-4 sm:p-6 flex flex-col gap-3 sm:gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-ink">Today&apos;s Focus</h2>
              <p className="text-[11px] sm:text-xs text-ink-muted mt-0.5">
                Tap any task to check it off
              </p>
            </div>
            <Link
              to="/routine"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover transition-colors shrink-0"
            >
              <span>Manage</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>

          {routines.length > 0 ? (
            <div className="space-y-1.5 sm:space-y-2 flex-1">
              {routines.slice(0, 5).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => void toggleRoutine(task.id)}
                  className="w-full flex items-center gap-2.5 sm:gap-3 px-3 py-2.5 sm:p-3 rounded-xl bg-elevated border border-hairline hover:border-hairline-strong transition-colors text-left group"
                >
                  <span
                    className={
                      task.completed ? 'text-emerald-500' : 'text-ink-muted group-hover:text-accent'
                    }
                  >
                    {task.completed ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-xs sm:text-sm font-medium truncate ${
                        task.completed ? 'line-through text-ink-muted' : 'text-ink'
                      }`}
                    >
                      {task.title}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] sm:text-[11px] text-ink-muted shrink-0">
                    {formatTime12h(task.time)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex-1 min-h-[160px] rounded-xl bg-elevated border border-dashed border-hairline flex flex-col items-center justify-center text-center p-5 gap-2">
              <p className="text-xs sm:text-sm text-ink-secondary">No routine items loaded yet.</p>
              <Link to="/routine" className="text-xs font-medium text-accent hover:underline">
                Open Routine Planner →
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Quick module links */}
      <section className="space-y-2.5 sm:space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-semibold text-ink">Workspace Modules</h2>
          <span className="font-mono text-[11px] sm:text-xs text-ink-muted">5 tools</span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
          {quickModules.map((mod) => (
            <Link
              key={mod.to}
              to={mod.to}
              className="surface-card-interactive p-3.5 sm:p-5 flex items-center sm:items-start justify-between gap-2.5 sm:gap-4 group"
            >
              <div className="flex items-center sm:items-start gap-2.5 sm:gap-3.5 min-w-0">
                <div className={`p-2 sm:p-2.5 rounded-xl border shrink-0 ${mod.accentClass}`}>
                  {mod.icon}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-semibold text-ink group-hover:text-accent transition-colors truncate">
                    <span className="sm:hidden">{mod.title}</span>
                    <span className="hidden sm:inline">{mod.fullTitle}</span>
                  </h3>
                  <p className="hidden sm:block text-xs text-ink-secondary mt-1 leading-relaxed">
                    {mod.description}
                  </p>
                </div>
              </div>
              <ArrowUpRight
                size={15}
                className="text-ink-muted group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
              />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
