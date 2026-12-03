import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  X,
  RefreshCw,
  AlertCircle,
  FileText,
  FileSpreadsheet,
  Trash2,
  Wallet,
  CalendarDays,
  ArrowUpCircle,
  Receipt,
  Pencil,
  Search,
  Coins,
  PlusCircle,
  Sparkles,
  RotateCcw,
  CreditCard,
} from 'lucide-react';
import { format } from 'date-fns';
import {
  useExpenses,
  PAYMENT_METHODS,
  type Expense,
  type PaymentMethod,
} from '../hooks/useExpenses';
import { useBudgets } from '../hooks/useBudgets';
import AuthGuard from '../components/AuthGuard';
import ExpenseAnalyticsDeck from '../components/ExpenseAnalyticsDeck';
import {
  escapeCsvCell,
  escapeHtml,
  formatBDT,
  getMonthKey,
  parseLocalDate,
} from '../utils/formatters';

const CATEGORIES = [
  'Food',
  'Groceries',
  'Transport',
  'Utilities',
  'Rent/Housing',
  'Education',
  'Subscriptions',
  'Healthcare',
  'Shopping',
  'Bills',
  'Entertainment',
  'Gym/Fitness',
  'Clothing',
  'Travel',
  'Fuel/Gas',
  'Maintenance',
  'Insurance',
  'Gifts',
  'Investment',
  'Emergency',
  'Other (Custom)',
];

const QUICK_CATEGORIES = ['Food', 'Transport', 'Groceries', 'Utilities', 'Education'];
const QUICK_AMOUNTS = [50, 100, 500, 1000];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return getMonthKey(d);
}

const Expenses: React.FC = () => {
  const {
    expenses,
    loading,
    error,
    addExpense,
    updateExpense,
    deleteExpense,
    deleteAllExpenses,
    refetch,
  } = useExpenses();

  const {
    budgets,
    usingLocalFallback,
    getBudgetSummary,
    setInitialBalance,
    addTopUp,
    deleteTopUp,
  } = useBudgets();

  const currentMonthKey = getMonthKey(new Date());
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);

  // Ledger filters
  const [selectedExpenseMonth, setSelectedExpenseMonth] = useState<string>('all');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Add / Edit Expense Modal
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [expenseForm, setExpenseForm] = useState<{
    date: string;
    category: string;
    customCategory: string;
    amount: string;
    paymentMethod: PaymentMethod;
    note: string;
  }>({
    date: format(new Date(), 'yyyy-MM-dd'),
    category: 'Food',
    customCategory: '',
    amount: '',
    paymentMethod: 'Cash',
    note: '',
  });

  // Wallet / Budget Modals
  const [isBalanceModalOpen, setIsBalanceModalOpen] = useState(false);
  const [balanceInput, setBalanceInput] = useState('');
  const [isTopUpModalOpen, setIsTopUpModalOpen] = useState(false);
  const [topUpForm, setTopUpForm] = useState({
    amount: '',
    source: '',
    date: format(new Date(), 'yyyy-MM-dd'),
  });
  const [showTopUpsList, setShowTopUpsList] = useState(false);

  // Available months for selectors
  const chartMonthOptions = useMemo(() => {
    const set = new Set<string>([currentMonthKey, selectedMonth]);
    for (const exp of expenses) set.add(getMonthKey(parseLocalDate(exp.date)));
    for (const key of Object.keys(budgets)) set.add(key);
    return Array.from(set).sort().reverse();
  }, [budgets, currentMonthKey, expenses, selectedMonth]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const exp of expenses) set.add(getMonthKey(parseLocalDate(exp.date)));
    return Array.from(set).sort().reverse();
  }, [expenses]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const exp of expenses) set.add(exp.category);
    return Array.from(set).sort();
  }, [expenses]);

  // Selected-month spending stats
  const monthlyStats = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const monthExpenses = expenses.filter((expense) => {
      const d = parseLocalDate(expense.date);
      return d.getMonth() + 1 === month && d.getFullYear() === year;
    });

    const total = monthExpenses.reduce((sum, item) => sum + item.amount, 0);
    const daysInMonth = new Date(year, month, 0).getDate();
    const today = new Date();
    const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === month;
    const elapsedDays = isCurrentMonth ? Math.max(1, today.getDate()) : daysInMonth;
    const daysRemaining = isCurrentMonth ? Math.max(1, daysInMonth - today.getDate() + 1) : 0;

    const averageDaily = monthExpenses.length > 0 ? total / elapsedDays : 0;
    const largest = monthExpenses.reduce(
      (max, item) => (item.amount > max.amount ? item : max),
      { amount: 0, category: 'None' }
    );

    // Top category
    const catMap = new Map<string, number>();
    for (const exp of monthExpenses) {
      catMap.set(exp.category, (catMap.get(exp.category) || 0) + exp.amount);
    }
    let topCategory: { name: string; share: number } | null = null;
    for (const [name, amt] of catMap.entries()) {
      const share = total > 0 ? (amt / total) * 100 : 0;
      if (!topCategory || share > topCategory.share) {
        topCategory = { name, share };
      }
    }

    // Peak weekday across all data
    const wdSums = new Array<number>(7).fill(0);
    for (const exp of expenses) {
      wdSums[parseLocalDate(exp.date).getDay()] += exp.amount;
    }
    const maxWd = Math.max(...wdSums);
    const peakWeekday = maxWd > 0 ? WEEKDAY_NAMES[wdSums.indexOf(maxWd)] : null;

    return {
      total,
      averageDaily,
      largest,
      count: monthExpenses.length,
      daysInMonth,
      elapsedDays,
      daysRemaining,
      isCurrentMonth,
      topCategory,
      peakWeekday,
    };
  }, [expenses, selectedMonth]);

  // Wallet & Remaining Balance calculation for selected month
  const wallet = useMemo(() => {
    const summary = getBudgetSummary(selectedMonth);
    const remaining = summary.totalFunds - monthlyStats.total;
    const usedPercent =
      summary.totalFunds > 0 ? Math.min(100, (monthlyStats.total / summary.totalFunds) * 100) : 0;
    const remainingPercent =
      summary.totalFunds > 0 ? Math.max(0, (remaining / summary.totalFunds) * 100) : 0;

    const dailySafeSpend =
      summary.totalFunds > 0 && monthlyStats.daysRemaining > 0
        ? Math.max(0, remaining / monthlyStats.daysRemaining)
        : null;

    const projectedMonthSpend = monthlyStats.averageDaily * monthlyStats.daysInMonth;
    const projectedBalance = summary.totalFunds - projectedMonthSpend;

    let health: 'none' | 'healthy' | 'caution' | 'critical' = 'none';
    if (summary.totalFunds > 0) {
      if (remaining < 0 || remainingPercent < 15) health = 'critical';
      else if (remainingPercent < 40) health = 'caution';
      else health = 'healthy';
    }

    // Check previous month leftover for optional 1-click Rollover
    const prevKey = getPreviousMonthKey(selectedMonth);
    const prevBudget = getBudgetSummary(prevKey);
    const [py, pm] = prevKey.split('-').map(Number);
    const prevSpent = expenses
      .filter((e) => {
        const d = parseLocalDate(e.date);
        return d.getFullYear() === py && d.getMonth() + 1 === pm;
      })
      .reduce((s, e) => s + e.amount, 0);
    const prevLeftover = Math.max(0, prevBudget.totalFunds - prevSpent);
    const hasRolloverApplied = summary.topUps.some((t) =>
      t.source.toLowerCase().startsWith('rollover from')
    );

    return {
      ...summary,
      remaining,
      usedPercent,
      remainingPercent,
      dailySafeSpend,
      projectedBalance,
      health,
      prevKey,
      prevLeftover,
      hasRolloverApplied,
    };
  }, [expenses, getBudgetSummary, monthlyStats, selectedMonth]);

  // Filtered ledger list
  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((expense) => {
      if (selectedExpenseMonth !== 'all') {
        const [year, month] = selectedExpenseMonth.split('-').map(Number);
        const d = parseLocalDate(expense.date);
        if (d.getMonth() + 1 !== month || d.getFullYear() !== year) return false;
      }
      if (selectedCategoryFilter !== 'all' && expense.category !== selectedCategoryFilter) {
        return false;
      }
      if (
        selectedPaymentFilter !== 'all' &&
        (expense.payment_method || 'Cash') !== selectedPaymentFilter
      ) {
        return false;
      }
      if (q) {
        const inCategory = expense.category.toLowerCase().includes(q);
        const inNote = (expense.note || '').toLowerCase().includes(q);
        const inMethod = (expense.payment_method || '').toLowerCase().includes(q);
        if (!inCategory && !inNote && !inMethod) return false;
      }
      return true;
    });
  }, [
    expenses,
    searchQuery,
    selectedCategoryFilter,
    selectedExpenseMonth,
    selectedPaymentFilter,
  ]);

  const groupedExpenses = useMemo(() => {
    const groups = new Map<string, Expense[]>();
    for (const exp of filteredExpenses) {
      const list = groups.get(exp.date) || [];
      list.push(exp);
      groups.set(exp.date, list);
    }
    return Array.from(groups.entries()).sort(
      ([dateA], [dateB]) => parseLocalDate(dateB).getTime() - parseLocalDate(dateA).getTime()
    );
  }, [filteredExpenses]);

  const anyModalOpen = isExpenseModalOpen || isBalanceModalOpen || isTopUpModalOpen;
  useEffect(() => {
    if (!anyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpenseModalOpen(false);
        setIsBalanceModalOpen(false);
        setIsTopUpModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow || '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [anyModalOpen]);

  const openAddExpenseModal = () => {
    setEditingExpense(null);
    setFormError(null);
    setExpenseForm({
      date: format(new Date(), 'yyyy-MM-dd'),
      category: 'Food',
      customCategory: '',
      amount: '',
      paymentMethod: 'Cash',
      note: '',
    });
    setIsExpenseModalOpen(true);
  };

  const openEditExpenseModal = (expense: Expense) => {
    setEditingExpense(expense);
    setFormError(null);
    const isPreset = CATEGORIES.includes(expense.category) && expense.category !== 'Other (Custom)';
    setExpenseForm({
      date: expense.date,
      category: isPreset ? expense.category : 'Other (Custom)',
      customCategory: isPreset ? '' : expense.category,
      amount: String(expense.amount),
      paymentMethod: expense.payment_method || 'Cash',
      note: expense.note || '',
    });
    setIsExpenseModalOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = Number.parseFloat(expenseForm.amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid positive amount.');
      return;
    }

    const categoryToSave =
      expenseForm.category === 'Other (Custom)'
        ? expenseForm.customCategory.trim()
        : expenseForm.category;

    if (!categoryToSave) {
      setFormError('Please enter a custom category name.');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        date: expenseForm.date,
        category: categoryToSave,
        amount: parsedAmount,
        payment_method: expenseForm.paymentMethod,
        note: expenseForm.note.trim(),
      };

      if (editingExpense) {
        await updateExpense(editingExpense.id, payload);
      } else {
        await addExpense(payload);
      }
      setIsExpenseModalOpen(false);
      setEditingExpense(null);
    } catch {
      setFormError('Failed to save expense. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveInitialBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseFloat(balanceInput);
    if (Number.isNaN(parsed) || parsed < 0) return;
    await setInitialBalance(selectedMonth, parsed);
    setIsBalanceModalOpen(false);
  };

  const handleSaveTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseFloat(topUpForm.amount);
    if (Number.isNaN(parsed) || parsed <= 0) return;
    await addTopUp(selectedMonth, {
      amount: parsed,
      source: topUpForm.source.trim() || 'Added Funds',
      date: topUpForm.date,
    });
    setTopUpForm({ amount: '', source: '', date: format(new Date(), 'yyyy-MM-dd') });
    setIsTopUpModalOpen(false);
    setShowTopUpsList(true);
  };

  const handleApplyRollover = async () => {
    if (wallet.prevLeftover <= 0 || wallet.hasRolloverApplied) return;
    const prevLabel = format(parseLocalDate(`${wallet.prevKey}-01`), 'MMMM yyyy');
    await addTopUp(selectedMonth, {
      amount: wallet.prevLeftover,
      source: `Rollover from ${prevLabel}`,
      date: format(new Date(), 'yyyy-MM-dd'),
    });
    setShowTopUpsList(true);
  };

  const handleToggleCategoryFromChart = (category: string) => {
    if (category === 'all') {
      setSelectedCategoryFilter('all');
      return;
    }
    setSelectedCategoryFilter((prev) => (prev === category ? 'all' : category));
  };

  const handleDeleteAll = async () => {
    if (
      window.confirm(
        'Delete ALL recorded expenses? This permanently clears your expense history.'
      )
    ) {
      await deleteAllExpenses().catch(() => {});
    }
  };

  const handleExportCSV = () => {
    if (filteredExpenses.length === 0) return;
    const sorted = [...filteredExpenses].sort(
      (a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime()
    );
    const headers = ['Date', 'Category', 'Payment Method', 'Note', 'Amount (BDT)'];
    const rows = sorted.map((exp) => [
      escapeCsvCell(format(parseLocalDate(exp.date), 'yyyy-MM-dd')),
      escapeCsvCell(exp.category),
      escapeCsvCell(exp.payment_method || 'Cash'),
      escapeCsvCell(exp.note || ''),
      escapeCsvCell(exp.amount.toFixed(2)),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const label = selectedExpenseMonth === 'all' ? 'all' : selectedExpenseMonth;
    link.href = url;
    link.download = `daily-life-tracker-expenses_${label}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    if (filteredExpenses.length === 0) return;
    const sorted = [...filteredExpenses].sort(
      (a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime()
    );
    const totalAmount = sorted.reduce((sum, item) => sum + item.amount, 0);
    const categoryTotals = sorted.reduce<Record<string, number>>((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + item.amount;
      return acc;
    }, {});

    const periodLabel =
      selectedExpenseMonth === 'all'
        ? 'All Time'
        : format(parseLocalDate(`${selectedExpenseMonth}-01`), 'MMMM yyyy');

    const safePeriod = escapeHtml(periodLabel);
    const logoUrl = `${window.location.origin}/logo-mark.png`;

    const transactionRows = sorted
      .map(
        (exp) => `
          <tr>
            <td>${escapeHtml(format(parseLocalDate(exp.date), 'MMM d, yyyy'))}</td>
            <td>${escapeHtml(exp.category)}</td>
            <td>${escapeHtml(exp.payment_method || 'Cash')}</td>
            <td>${escapeHtml(exp.note || '—')}</td>
            <td style="text-align:right;font-variant-numeric:tabular-nums;">৳${exp.amount.toFixed(2)}</td>
          </tr>`
      )
      .join('');

    const categoryRows = Object.entries(categoryTotals)
      .sort(([, a], [, b]) => b - a)
      .map(
        ([cat, amt]) => `
          <tr>
            <td>${escapeHtml(cat)}</td>
            <td style="text-align:right;font-variant-numeric:tabular-nums;">৳${amt.toFixed(2)}</td>
            <td style="text-align:right;font-variant-numeric:tabular-nums;">${((amt / totalAmount) * 100).toFixed(1)}%</td>
          </tr>`
      )
      .join('');

    const reportHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Daily Life Tracker — Expense Report (${safePeriod})</title>
  <style>
    body { font-family: Inter, Arial, sans-serif; color: #0f172a; padding: 36px; max-width: 860px; margin: 0 auto; }
    .brand { display: flex; align-items: center; gap: 12px; border-bottom: 2px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 22px; }
    .brand img { width: 38px; height: 38px; object-fit: contain; }
    .brand h1 { font-size: 22px; margin: 0; }
    .meta { color: #64748b; font-size: 12px; margin: 2px 0 0; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 24px; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; background: #f8fafc; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; }
    .val { font-size: 18px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0 26px; font-size: 12px; }
    th { text-align: left; padding: 9px 10px; background: #0f172a; color: #fff; font-weight: 600; }
    td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
    tr:nth-child(even) { background: #f8fafc; }
    .footer { text-align: center; font-size: 11px; color: #64748b; margin-top: 28px; }
  </style>
</head>
<body>
  <div class="brand">
    <img src="${logoUrl}" alt="Daily Life Tracker" />
    <div>
      <h1>Daily Life Tracker — Expense Report</h1>
      <p class="meta">Period: <strong>${safePeriod}</strong> · Generated ${escapeHtml(format(new Date(), 'MMMM d, yyyy'))}</p>
    </div>
  </div>
  <div class="grid">
    <div class="card"><div class="label">Initial + Top-Ups (${escapeHtml(selectedMonth)})</div><div class="val">৳${wallet.totalFunds.toFixed(2)}</div></div>
    <div class="card"><div class="label">Report Total Spent</div><div class="val">৳${totalAmount.toFixed(2)}</div></div>
    <div class="card"><div class="label">Remaining Left (${escapeHtml(selectedMonth)})</div><div class="val">৳${wallet.remaining.toFixed(2)}</div></div>
    <div class="card"><div class="label">Transactions</div><div class="val">${sorted.length}</div></div>
  </div>
  <h2>Category Summary</h2>
  <table>
    <thead><tr><th>Category</th><th style="text-align:right;">Total</th><th style="text-align:right;">Share</th></tr></thead>
    <tbody>${categoryRows}</tbody>
  </table>
  <h2>Transactions</h2>
  <table>
    <thead><tr><th>Date</th><th>Category</th><th>Payment</th><th>Note</th><th style="text-align:right;">Amount</th></tr></thead>
    <tbody>${transactionRows}</tbody>
  </table>
  <div class="footer">Daily Life Tracker · Personal Expense Ledger</div>
</body>
</html>`;

    const printWindow = window.open('', '_blank', 'noopener,noreferrer');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(reportHtml);
      printWindow.document.close();
      setTimeout(() => printWindow.print(), 250);
    }
  };

  const selectedMonthLabel = format(parseLocalDate(`${selectedMonth}-01`), 'MMMM yyyy');
  const healthBadge =
    wallet.health === 'critical'
      ? {
          label: wallet.remaining < 0 ? 'Overspent' : 'Low Balance',
          cls: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
          dot: 'bg-rose-500',
          bar: 'bg-gradient-to-r from-rose-500 to-red-500',
          glow: 'bg-rose-500/[0.05]',
        }
      : wallet.health === 'caution'
        ? {
            label: 'Watch Pace',
            cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25',
            dot: 'bg-amber-500',
            bar: 'bg-gradient-to-r from-amber-500 to-orange-400',
            glow: 'bg-amber-500/[0.05]',
          }
        : wallet.health === 'healthy'
          ? {
              label: 'On Track',
              cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25',
              dot: 'bg-emerald-500',
              bar: 'bg-gradient-to-r from-emerald-500 to-teal-400',
              glow: 'bg-emerald-500/[0.05]',
            }
          : {
              label: 'No Budget Set',
              cls: 'bg-subtle text-ink-muted border-hairline',
              dot: 'bg-ink-muted',
              bar: 'bg-accent',
              glow: 'bg-accent/[0.05]',
            };

  const activeFilterCount =
    (selectedExpenseMonth !== 'all' ? 1 : 0) +
    (selectedCategoryFilter !== 'all' ? 1 : 0) +
    (selectedPaymentFilter !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  return (
    <AuthGuard featureName="Expense Tracker">
      <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-ink">Expense Tracker</h1>
            <p className="text-xs sm:text-sm text-ink-secondary mt-0.5 sm:mt-1">
              Manage your monthly wallet, track remaining balance, and inspect spending analytics.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5">
            <button type="button" onClick={openAddExpenseModal} className="btn-primary py-2 sm:py-2.5 text-xs sm:text-sm">
              <Plus size={15} />
              <span>Add Expense</span>
            </button>
            {expenses.length > 0 && (
              <button
                type="button"
                onClick={() => void handleDeleteAll()}
                className="btn-danger-soft py-2 sm:py-2.5 text-xs sm:text-sm"
              >
                <Trash2 size={14} />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {/* Loading & Error */}
        {loading && (
          <div className="surface-card p-6 flex items-center justify-center gap-3 text-sm text-ink-secondary">
            <RefreshCw className="animate-spin text-accent" size={18} />
            <span>Loading ledger...</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center gap-3 text-sm text-red-500">
            <AlertCircle size={18} className="shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => void refetch()}
              className="btn-secondary py-1.5 text-xs"
            >
              Retry
            </button>
          </div>
        )}

        {/* Monthly wallet summary */}
        <section className="wallet-card-elevated relative overflow-hidden">
          {/* Subtle Ambient Glow */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full blur-3xl ${healthBadge.glow}`}
          />

          <div className="relative p-4 sm:p-6 space-y-3.5 sm:space-y-5">
            {/* Top Row: Eyebrow + Status Pill + Action Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
                    <Wallet size={12} />
                    <span>Monthly Wallet · {selectedMonthLabel}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold border ${healthBadge.cls}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${healthBadge.dot} animate-pulse`} />
                    {healthBadge.label}
                  </span>
                </div>

                <div className="pt-0.5">
                  <span className="text-[11px] sm:text-xs text-ink-muted block">Remaining Balance (Left)</span>
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mt-0.5">
                    <p
                      className={`metric-num font-display text-[28px] sm:text-[40px] font-bold tracking-tight leading-none ${
                        wallet.hasBudget && wallet.remaining < 0 ? 'text-rose-500' : 'text-ink'
                      }`}
                    >
                      {wallet.hasBudget ? formatBDT(wallet.remaining) : 'Set Initial Money'}
                    </p>
                    {wallet.hasBudget && (
                      <span className="font-mono text-[11px] sm:text-xs text-ink-muted">
                        of {formatBDT(wallet.totalFunds)} pool
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setBalanceInput(wallet.initialBalance ? String(wallet.initialBalance) : '');
                    setIsBalanceModalOpen(true);
                  }}
                  className="btn-secondary text-xs py-2 px-3"
                >
                  <Coins size={14} className="text-amber-500 shrink-0" />
                  <span className="truncate">
                    {wallet.initialBalance > 0 ? 'Edit Initial' : 'Set Initial'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsTopUpModalOpen(true)}
                  className="btn-secondary text-xs py-2 px-3"
                >
                  <PlusCircle size={14} className="text-emerald-500 shrink-0" />
                  <span>Add Funds</span>
                </button>
                {wallet.prevLeftover > 0 && !wallet.hasRolloverApplied && (
                  <button
                    type="button"
                    onClick={() => void handleApplyRollover()}
                    className="btn-secondary text-xs py-2 px-3 col-span-2 sm:col-span-1"
                    title={`Carry over ${formatBDT(wallet.prevLeftover)} left from previous month`}
                  >
                    <RotateCcw size={13} className="text-accent shrink-0" />
                    <span className="truncate">Rollover +{formatBDT(wallet.prevLeftover)}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Wallet breakdown */}
            {wallet.hasBudget && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
                <div className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-surface/90 border border-hairline shadow-xs">
                  <span className="text-[10px] sm:text-[11px] text-ink-muted block">Initial Balance</span>
                  <span className="metric-num font-mono text-[13px] sm:text-sm font-semibold text-ink mt-0.5 block truncate">
                    {formatBDT(wallet.initialBalance)}
                  </span>
                </div>
                <div className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-surface/90 border border-hairline shadow-xs">
                  <span className="text-[10px] sm:text-[11px] text-ink-muted block">Extra Top-Ups</span>
                  <span className="metric-num font-mono text-[13px] sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 block truncate">
                    +{formatBDT(wallet.totalTopUps)}
                  </span>
                </div>
                <div className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-surface/90 border border-hairline shadow-xs">
                  <span className="text-[10px] sm:text-[11px] text-ink-muted block">Month Spent</span>
                  <span className="metric-num font-mono text-[13px] sm:text-sm font-semibold text-ink mt-0.5 block truncate">
                    −{formatBDT(monthlyStats.total)}
                  </span>
                </div>
                <div className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-surface/90 border border-hairline shadow-xs">
                  <span className="text-[10px] sm:text-[11px] text-ink-muted block truncate">
                    {wallet.dailySafeSpend !== null
                      ? `Safe / Day (${monthlyStats.daysRemaining}d left)`
                      : 'Remaining Share'}
                  </span>
                  <span className="metric-num font-mono text-[13px] sm:text-sm font-semibold text-accent mt-0.5 block truncate">
                    {wallet.dailySafeSpend !== null
                      ? formatBDT(wallet.dailySafeSpend)
                      : `${wallet.remainingPercent.toFixed(1)}%`}
                  </span>
                </div>
              </div>
            )}

            {/* Budget progress bar */}
            {wallet.hasBudget && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-ink-secondary">
                    <strong className="metric-num font-mono text-ink">
                      {wallet.usedPercent.toFixed(1)}%
                    </strong>{' '}
                    spent
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="metric-num font-mono text-ink-muted">
                      {wallet.remaining >= 0
                        ? `${wallet.remainingPercent.toFixed(1)}% left`
                        : `Over by ${formatBDT(Math.abs(wallet.remaining))}`}
                    </span>
                    {wallet.topUps.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowTopUpsList((s) => !s)}
                        className="text-accent hover:underline font-medium"
                      >
                        {showTopUpsList
                          ? 'Hide top-ups'
                          : `${wallet.topUps.length} top-up${wallet.topUps.length === 1 ? '' : 's'}`}
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative h-3 w-full rounded-full bg-subtle overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ease-out ${healthBadge.bar}`}
                    style={{ width: `${Math.min(100, wallet.usedPercent)}%` }}
                  />
                  {/* Subtle 25% / 50% / 75% milestone guides */}
                  <span aria-hidden="true" className="absolute inset-y-0 left-1/4 w-px bg-surface/60" />
                  <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-px bg-surface/60" />
                  <span aria-hidden="true" className="absolute inset-y-0 left-3/4 w-px bg-surface/60" />
                </div>
              </div>
            )}

            {/* Expandable Top-Ups List */}
            {showTopUpsList && wallet.topUps.length > 0 && (
              <div className="pt-3 border-t border-hairline space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted font-semibold">
                  Mid-Month Fund Additions
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {wallet.topUps.map((tu) => (
                    <div
                      key={tu.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-elevated border border-hairline text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">{tu.source}</p>
                        <p className="font-mono text-[11px] text-ink-muted">{tu.date}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="metric-num font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          +{formatBDT(tu.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void deleteTopUp(selectedMonth, tu.id)}
                          className="p-1 rounded text-ink-muted hover:text-red-500"
                          aria-label={`Remove top-up ${tu.source}`}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {usingLocalFallback && (
              <p className="text-[11px] text-ink-muted">
                Note: Monthly wallet budgets are saved locally until you run the updated{' '}
                <code className="font-mono">supabase-complete-setup.sql</code> in Supabase.
              </p>
            )}
          </div>
        </section>

        {/* Spending insights */}
        {(monthlyStats.topCategory || monthlyStats.peakWeekday || wallet.hasBudget) && (
          <div className="flex items-center gap-2 overflow-x-auto sm:flex-wrap pb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary shrink-0">
              <Sparkles size={13} className="text-accent" />
              Insights:
            </span>
            {monthlyStats.topCategory && (
              <span className="px-2.5 py-1 rounded-full text-[11px] sm:text-xs bg-surface border border-hairline text-ink-secondary whitespace-nowrap shrink-0">
                Top:{' '}
                <strong className="text-ink">
                  {monthlyStats.topCategory.name} ({monthlyStats.topCategory.share.toFixed(0)}%)
                </strong>
              </span>
            )}
            {wallet.hasBudget && monthlyStats.isCurrentMonth && (
              <span className="px-2.5 py-1 rounded-full text-[11px] sm:text-xs bg-surface border border-hairline text-ink-secondary whitespace-nowrap shrink-0">
                Pace:{' '}
                <strong
                  className={
                    wallet.projectedBalance >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-500'
                  }
                >
                  {wallet.projectedBalance >= 0
                    ? `Save ~${formatBDT(wallet.projectedBalance)}`
                    : `Deficit ~${formatBDT(Math.abs(wallet.projectedBalance))}`}
                </strong>
              </span>
            )}
            {monthlyStats.peakWeekday && (
              <span className="px-2.5 py-1 rounded-full text-[11px] sm:text-xs bg-surface border border-hairline text-ink-secondary whitespace-nowrap shrink-0">
                Peak day: <strong className="text-ink">{monthlyStats.peakWeekday}s</strong>
              </span>
            )}
          </div>
        )}

        {/* Monthly summary metrics */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
          <KpiCard
            icon={<Wallet size={16} className="text-indigo-500" />}
            label="Spent This Month"
            value={formatBDT(monthlyStats.total)}
            subtext={selectedMonthLabel}
          />
          <KpiCard
            icon={<CalendarDays size={16} className="text-emerald-500" />}
            label="Daily Average"
            value={formatBDT(monthlyStats.averageDaily)}
            subtext={`Across ${monthlyStats.elapsedDays} elapsed days`}
          />
          <KpiCard
            icon={<ArrowUpCircle size={16} className="text-amber-500" />}
            label="Largest Expense"
            value={formatBDT(monthlyStats.largest.amount)}
            subtext={
              monthlyStats.largest.amount > 0
                ? `Category: ${monthlyStats.largest.category}`
                : 'No entries in selected month'
            }
          />
          <KpiCard
            icon={<Receipt size={16} className="text-sky-500" />}
            label="Monthly Entries"
            value={String(monthlyStats.count)}
            subtext={`${expenses.length} total all-time`}
          />
        </div>

        {/* Charts */}
        <ExpenseAnalyticsDeck
          expenses={expenses}
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          chartMonthOptions={chartMonthOptions}
          totalFundsForMonth={wallet.totalFunds}
          dailySafeSpend={wallet.dailySafeSpend}
          activeCategoryFilter={selectedCategoryFilter}
          onToggleCategoryFilter={handleToggleCategoryFromChart}
        />

        {/* Expense history & filters */}
        <div className="surface-card overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-hairline space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">Transaction Ledger</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Showing {filteredExpenses.length} of {expenses.length} transaction
                  {expenses.length === 1 ? '' : 's'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCSV}
                  disabled={filteredExpenses.length === 0}
                  className="btn-secondary text-xs py-2"
                >
                  <FileSpreadsheet size={15} className="text-emerald-500" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPDF}
                  disabled={filteredExpenses.length === 0}
                  className="btn-secondary text-xs py-2"
                >
                  <FileText size={15} className="text-rose-500" />
                  <span>Print / PDF</span>
                </button>
              </div>
            </div>

            {/* Search & Multi-Filter Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              <div className="relative lg:col-span-5">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by note, category, or payment..."
                  aria-label="Search expenses"
                  className="input-field pl-9 pr-8 py-2 text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <select
                aria-label="Filter transactions by month"
                value={selectedExpenseMonth}
                onChange={(e) => setSelectedExpenseMonth(e.target.value)}
                className="input-field lg:col-span-3 py-2 text-xs"
              >
                <option value="all">All Months</option>
                {availableMonths.map((month) => (
                  <option key={month} value={month}>
                    {format(parseLocalDate(`${month}-01`), 'MMMM yyyy')}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter transactions by category"
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                className="input-field lg:col-span-2 py-2 text-xs"
              >
                <option value="all">All Categories</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter transactions by payment method"
                value={selectedPaymentFilter}
                onChange={(e) => setSelectedPaymentFilter(e.target.value)}
                className="input-field lg:col-span-2 py-2 text-xs"
              >
                <option value="all">All Payments</option>
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            {activeFilterCount > 0 && (
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-ink-muted">
                  {activeFilterCount} active filter{activeFilterCount === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedExpenseMonth('all');
                    setSelectedCategoryFilter('all');
                    setSelectedPaymentFilter('all');
                  }}
                  className="text-accent hover:underline font-medium"
                >
                  Reset all filters
                </button>
              </div>
            )}
          </div>

          {/* Grouped Ledger Rows */}
          <div className="p-4 sm:p-6 space-y-6">
            {groupedExpenses.map(([date, dayExpenses]) => {
              const dayTotal = dayExpenses.reduce((sum, item) => sum + item.amount, 0);
              return (
                <div key={date} className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs pb-1.5 border-b border-hairline">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink">
                        {format(parseLocalDate(date), 'EEEE, MMM d, yyyy')}
                      </span>
                      <span className="font-mono px-2 py-0.5 rounded-full bg-subtle text-ink-muted">
                        {dayExpenses.length}
                      </span>
                    </div>
                    <span className="metric-num font-mono font-semibold text-ink">
                      {formatBDT(dayTotal)}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {dayExpenses.map((expense) => (
                      <div
                        key={expense.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-3 rounded-xl bg-elevated border border-hairline hover:border-hairline-strong transition-colors"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-accent-soft text-accent shrink-0">
                            {expense.category}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-surface border border-hairline text-ink-secondary shrink-0">
                            <CreditCard size={11} className="text-ink-muted" />
                            {expense.payment_method || 'Cash'}
                          </span>
                          {expense.note && (
                            <span className="text-xs text-ink-secondary break-words sm:truncate sm:max-w-md w-full sm:w-auto">
                              {expense.note}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t border-hairline/70 sm:border-t-0 shrink-0">
                          <span className="metric-num font-mono text-sm font-semibold text-ink sm:mr-1">
                            {formatBDT(expense.amount)}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditExpenseModal(expense)}
                              className="p-2 sm:p-1.5 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle transition-colors"
                              aria-label={`Edit ${expense.category} expense`}
                              title="Edit expense"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteExpense(expense.id)}
                              className="p-2 sm:p-1.5 rounded-lg text-ink-muted hover:text-red-500 hover:bg-subtle transition-colors"
                              aria-label={`Delete ${expense.category} expense`}
                              title="Delete expense"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {filteredExpenses.length === 0 && !loading && (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-medium text-ink-secondary">
                  {expenses.length > 0
                    ? 'No expenses match your current filters.'
                    : 'No expenses recorded yet.'}
                </p>
                <p className="text-xs text-ink-muted">
                  Click &ldquo;Add Expense&rdquo; above to log a transaction.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Add / Edit Expense Modal */}
        {isExpenseModalOpen &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setIsExpenseModalOpen(false)}
            >
              <div
                className="surface-card w-full max-w-md p-6 shadow-elevated space-y-5 max-h-[92vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="expense-modal-title"
              >
                <div className="flex items-center justify-between">
                  <h3 id="expense-modal-title" className="text-lg font-bold text-ink">
                    {editingExpense ? 'Edit Expense' : 'Add New Expense'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsExpenseModalOpen(false)}
                    className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
                    aria-label="Close modal"
                  >
                    <X size={18} />
                  </button>
                </div>

                {formError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
                    {formError}
                  </div>
                )}

                <form onSubmit={(e) => void handleSaveExpense(e)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="exp-date" className="block text-xs font-medium text-ink-secondary mb-1.5">
                        Date
                      </label>
                      <input
                        id="exp-date"
                        type="date"
                        value={expenseForm.date}
                        onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                        className="input-field"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="exp-amt" className="block text-xs font-medium text-ink-secondary mb-1.5">
                        Amount (BDT ৳)
                      </label>
                      <input
                        id="exp-amt"
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={expenseForm.amount}
                        onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                        className="input-field font-mono"
                        placeholder="0.00"
                        required
                      />
                    </div>
                  </div>

                  {/* Quick Amount Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {QUICK_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          const current = Number.parseFloat(expenseForm.amount) || 0;
                          setExpenseForm({ ...expenseForm, amount: String(current + amt) });
                        }}
                        className="px-2.5 py-1 rounded-lg font-mono text-[11px] bg-elevated border border-hairline hover:border-accent/40 text-ink-secondary hover:text-accent transition-colors"
                      >
                        +৳{amt}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label htmlFor="exp-cat" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Category
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {QUICK_CATEGORIES.map((quickCat) => (
                        <button
                          key={quickCat}
                          type="button"
                          onClick={() => setExpenseForm({ ...expenseForm, category: quickCat })}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                            expenseForm.category === quickCat
                              ? 'bg-accent text-white border-accent'
                              : 'bg-elevated border-hairline text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {quickCat}
                        </button>
                      ))}
                    </div>
                    <select
                      id="exp-cat"
                      value={expenseForm.category}
                      onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                      className="input-field"
                    >
                      {CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  {expenseForm.category === 'Other (Custom)' && (
                    <div>
                      <label
                        htmlFor="exp-custom-cat"
                        className="block text-xs font-medium text-ink-secondary mb-1.5"
                      >
                        Custom Category
                      </label>
                      <input
                        id="exp-custom-cat"
                        type="text"
                        value={expenseForm.customCategory}
                        onChange={(e) =>
                          setExpenseForm({ ...expenseForm, customCategory: e.target.value })
                        }
                        className="input-field"
                        placeholder="e.g. Books, Coffee, Freelance tools"
                        required
                      />
                    </div>
                  )}

                  {/* Payment Method Selector */}
                  <div>
                    <span className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Payment Method
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {PAYMENT_METHODS.map((pm) => (
                        <button
                          key={pm}
                          type="button"
                          onClick={() => setExpenseForm({ ...expenseForm, paymentMethod: pm })}
                          className={`py-2 px-2 rounded-xl text-[11px] font-medium border transition-colors ${
                            expenseForm.paymentMethod === pm
                              ? 'bg-accent-soft border-accent/40 text-accent'
                              : 'bg-elevated border-hairline text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {pm}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Note */}
                  <div>
                    <label htmlFor="exp-note" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Note (optional)
                    </label>
                    <input
                      id="exp-note"
                      type="text"
                      value={expenseForm.note}
                      onChange={(e) => setExpenseForm({ ...expenseForm, note: e.target.value })}
                      className="input-field"
                      placeholder="e.g. Lunch at campus, Pathao bike ride"
                      maxLength={140}
                    />
                  </div>

                  <div className="flex gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsExpenseModalOpen(false)}
                      className="btn-secondary flex-1"
                    >
                      Cancel
                    </button>
                    <button type="submit" disabled={submitting} className="btn-primary flex-1">
                      {submitting
                        ? 'Saving...'
                        : editingExpense
                          ? 'Update Expense'
                          : 'Save Expense'}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}

        {/* Set Initial Balance Modal */}
        {isBalanceModalOpen &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setIsBalanceModalOpen(false)}
            >
              <div
                className="surface-card w-full max-w-sm p-6 shadow-elevated space-y-5"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="balance-modal-title"
              >
                <div className="flex items-center justify-between">
                  <h3 id="balance-modal-title" className="text-lg font-bold text-ink">
                    Initial Balance ({selectedMonthLabel})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsBalanceModalOpen(false)}
                    className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle"
                    aria-label="Close modal"
                  >
                    <X size={18} />
                  </button>
                </div>

                <p className="text-xs text-ink-secondary leading-relaxed">
                  Enter the starting money or monthly budget you want to allocate for{' '}
                  <strong>{selectedMonthLabel}</strong>. Your remaining balance updates automatically
                  as daily expenses are logged.
                </p>

                <form onSubmit={(e) => void handleSaveInitialBalance(e)} className="space-y-4">
                  <div>
                    <label
                      htmlFor="initial-balance-input"
                      className="block text-xs font-medium text-ink-secondary mb-1.5"
                    >
                      Opening Money (BDT ৳)
                    </label>
                    <input
                      id="initial-balance-input"
                      type="number"
                      step="0.01"
                      min="0"
                      value={balanceInput}
                      onChange={(e) => setBalanceInput(e.target.value)}
                      className="input-field font-mono text-base"
                      placeholder="e.g. 15000"
                      required
                      autoFocus
                    />
                  </div>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsBalanceModalOpen(false)}
                      className="btn-secondary flex-1"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary flex-1">
                      Save Balance
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}

        {/* Add Funds / Top-Up Modal */}
        {isTopUpModalOpen &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setIsTopUpModalOpen(false)}
            >
              <div
                className="surface-card w-full max-w-sm p-6 shadow-elevated space-y-5"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="topup-modal-title"
              >
                <div className="flex items-center justify-between">
                  <h3 id="topup-modal-title" className="text-lg font-bold text-ink">
                    Add Extra Funds
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsTopUpModalOpen(false)}
                    className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle"
                    aria-label="Close modal"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={(e) => void handleSaveTopUp(e)} className="space-y-4">
                  <div>
                    <label
                      htmlFor="topup-amount"
                      className="block text-xs font-medium text-ink-secondary mb-1.5"
                    >
                      Amount (BDT ৳)
                    </label>
                    <input
                      id="topup-amount"
                      type="number"
                      step="0.01"
                      min="1"
                      value={topUpForm.amount}
                      onChange={(e) => setTopUpForm({ ...topUpForm, amount: e.target.value })}
                      className="input-field font-mono"
                      placeholder="e.g. 3000"
                      required
                      autoFocus
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="topup-source"
                      className="block text-xs font-medium text-ink-secondary mb-1.5"
                    >
                      Source / Note
                    </label>
                    <input
                      id="topup-source"
                      type="text"
                      value={topUpForm.source}
                      onChange={(e) => setTopUpForm({ ...topUpForm, source: e.target.value })}
                      className="input-field"
                      placeholder="e.g. Salary, Freelance, Allowance"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="topup-date"
                      className="block text-xs font-medium text-ink-secondary mb-1.5"
                    >
                      Date
                    </label>
                    <input
                      id="topup-date"
                      type="date"
                      value={topUpForm.date}
                      onChange={(e) => setTopUpForm({ ...topUpForm, date: e.target.value })}
                      className="input-field"
                      required
                    />
                  </div>

                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsTopUpModalOpen(false)}
                      className="btn-secondary flex-1"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary flex-1">
                      Add to Wallet
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}
      </div>
    </AuthGuard>
  );
};

const KpiCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  subtext: string;
}> = ({ icon, label, value, subtext }) => (
  <div className="surface-card p-3.5 sm:p-5 flex flex-col justify-between gap-1.5 sm:gap-2.5">
    <div className="flex items-center justify-between gap-1.5">
      <span className="text-[11px] sm:text-xs font-medium text-ink-secondary truncate">{label}</span>
      <span className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-elevated border border-hairline shrink-0">
        {icon}
      </span>
    </div>
    <p className="metric-num font-display text-[17px] sm:text-2xl font-bold text-ink tracking-tight truncate">
      {value}
    </p>
    <p className="text-[10px] sm:text-xs text-ink-muted truncate">{subtext}</p>
  </div>
);

export default Expenses;
