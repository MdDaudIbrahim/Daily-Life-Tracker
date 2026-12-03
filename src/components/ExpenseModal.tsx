import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calculator,
  Check,
  CreditCard,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import {
  PAYMENT_METHODS,
  type Expense,
  type ExpenseInput,
  type PaymentMethod,
} from '../hooks/useExpenses';
import {
  evaluateExpression,
  formatExpressionDisplay,
  isMathExpression,
  normalizeExpression,
  previewExpression,
} from '../utils/calculator';
import { formatBDT } from '../utils/formatters';
import InlineCalculator from './InlineCalculator';

interface StagedExpense {
  tempId: string;
  date: string;
  category: string;
  amount: number;
  paymentMethod: PaymentMethod;
  note: string;
  formula?: string;
}

interface ExpenseModalProps {
  isOpen: boolean;
  editingExpense: Expense | null;
  categories: string[];
  quickCategories: string[];
  quickAmounts: number[];
  walletRemaining: number;
  hasWalletBudget: boolean;
  onClose: () => void;
  onSaveSingle: (input: ExpenseInput) => Promise<void>;
  onSaveBatch: (inputs: ExpenseInput[]) => Promise<void>;
  onUpdate: (id: number, input: ExpenseInput) => Promise<void>;
}

const BAR_COLORS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
  '#f97316',
];

function getCategoryColor(category: string): string {
  const hash = category.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return BAR_COLORS[hash % BAR_COLORS.length];
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function extractError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return msg;
  }
  return 'Failed to save expense. Please try again.';
}

const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  editingExpense,
  categories,
  quickCategories,
  quickAmounts,
  walletRemaining,
  hasWalletBudget,
  onClose,
  onSaveSingle,
  onSaveBatch,
  onUpdate,
}) => {
  const amountInputRef = useRef<HTMLInputElement>(null);

  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [category, setCategory] = useState('Food');
  const [customCategory, setCustomCategory] = useState('');
  const [amountExpr, setAmountExpr] = useState('');
  const [lastFormula, setLastFormula] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [note, setNote] = useState('');

  const [showCalculator, setShowCalculator] = useState(false);
  const [stagedItems, setStagedItems] = useState<StagedExpense[]>([]);
  const [autoMerge, setAutoMerge] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isEditMode = Boolean(editingExpense);

  // Reset form cleanly when opening modal or switching edit target
  useEffect(() => {
    if (!isOpen) return;

    setFormError(null);
    setSubmitting(false);
    setShowCalculator(false);
    setStagedItems([]);
    setLastFormula('');

    if (editingExpense) {
      const isPreset =
        categories.includes(editingExpense.category) &&
        editingExpense.category !== 'Other (Custom)';
      setDate(editingExpense.date);
      setCategory(isPreset ? editingExpense.category : 'Other (Custom)');
      setCustomCategory(isPreset ? '' : editingExpense.category);
      setAmountExpr(String(editingExpense.amount));
      setPaymentMethod(editingExpense.payment_method || 'Cash');
      setNote(editingExpense.note || '');
    } else {
      setDate(format(new Date(), 'yyyy-MM-dd'));
      setCategory('Food');
      setCustomCategory('');
      setAmountExpr('');
      setPaymentMethod('Cash');
      setNote('');
    }
  }, [categories, editingExpense, isOpen]);

  // Body scroll lock & Escape dismissal
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow || '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const resolvedCategory =
    category === 'Other (Custom)' ? customCategory.trim() || 'Custom' : category;

  const liveAmount = useMemo(() => previewExpression(amountExpr), [amountExpr]);
  const hasMathInInput = useMemo(() => isMathExpression(amountExpr), [amountExpr]);

  const availableFormula = useMemo(() => {
    if (hasMathInInput) return formatExpressionDisplay(amountExpr);
    return lastFormula;
  }, [amountExpr, hasMathInInput, lastFormula]);

  const stagedTotal = useMemo(
    () => roundMoney(stagedItems.reduce((sum, item) => sum + item.amount, 0)),
    [stagedItems]
  );

  const activeValidAmount = liveAmount !== null && liveAmount > 0 ? liveAmount : 0;
  const combinedTotal = isEditMode
    ? activeValidAmount
    : roundMoney(stagedTotal + activeValidAmount);

  const totalItemsToSave = isEditMode
    ? 1
    : stagedItems.length + (activeValidAmount > 0 ? 1 : 0);

  const maxStagedAmount = useMemo(
    () => stagedItems.reduce((max, item) => Math.max(max, item.amount), 0),
    [stagedItems]
  );

  const stagedCategoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of stagedItems) {
      map.set(item.category, (map.get(item.category) || 0) + item.amount);
    }
    return map;
  }, [stagedItems]);

  const projectedBalance = hasWalletBudget
    ? roundMoney(walletRemaining - combinedTotal)
    : null;

  const buildStagedListWithEntry = (
    list: StagedExpense[],
    entry: Omit<StagedExpense, 'tempId'>
  ): StagedExpense[] => {
    if (autoMerge) {
      const matchIdx = list.findIndex(
        (item) =>
          item.category === entry.category &&
          item.paymentMethod === entry.paymentMethod &&
          item.date === entry.date
      );
      if (matchIdx >= 0) {
        return list.map((item, idx) => {
          if (idx !== matchIdx) return item;
          const prevFormula = item.formula || String(item.amount);
          const nextFormula = entry.formula || String(entry.amount);
          const mergedNote = [item.note, entry.note].filter(Boolean).join(' · ');
          return {
            ...item,
            amount: roundMoney(item.amount + entry.amount),
            note: mergedNote.slice(0, 140),
            formula: `${prevFormula} + ${nextFormula}`,
          };
        });
      }
    }

    return [
      ...list,
      {
        ...entry,
        tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      },
    ];
  };

  const stageEntry = (overrideAmount?: number, overrideFormula?: string) => {
    setFormError(null);

    const parsed =
      overrideAmount !== undefined
        ? overrideAmount
        : evaluateExpression(amountExpr) ?? previewExpression(amountExpr);

    if (parsed === null || parsed <= 0) {
      setFormError('Enter a valid positive amount before adding to the list.');
      return;
    }

    const finalCategory =
      category === 'Other (Custom)' ? customCategory.trim() : category;
    if (!finalCategory) {
      setFormError('Please enter a custom category name.');
      return;
    }

    const rawFormula =
      overrideFormula ||
      (hasMathInInput ? formatExpressionDisplay(amountExpr) : lastFormula) ||
      '';
    const formulaUsed = /[+\-×÷]/.test(rawFormula) ? rawFormula : undefined;

    setStagedItems((prev) =>
      buildStagedListWithEntry(prev, {
        date,
        category: finalCategory,
        amount: roundMoney(parsed),
        paymentMethod,
        note: note.trim(),
        formula: formulaUsed,
      })
    );

    setAmountExpr('');
    setLastFormula('');
    setNote('');
    amountInputRef.current?.focus();
  };

  const handleEditStagedItem = (item: StagedExpense) => {
    const isPreset =
      categories.includes(item.category) && item.category !== 'Other (Custom)';
    setDate(item.date);
    setCategory(isPreset ? item.category : 'Other (Custom)');
    setCustomCategory(isPreset ? '' : item.category);
    setAmountExpr(String(item.amount));
    setLastFormula(item.formula || '');
    setPaymentMethod(item.paymentMethod);
    setNote(item.note);
    setStagedItems((prev) => prev.filter((x) => x.tempId !== item.tempId));
    setFormError(null);
    amountInputRef.current?.focus();
  };

  const handleRemoveStagedItem = (tempId: string) => {
    setStagedItems((prev) => prev.filter((x) => x.tempId !== tempId));
  };

  const handleQuickAmount = (amt: number) => {
    setFormError(null);
    const clean = normalizeExpression(amountExpr);

    if (!clean) {
      setAmountExpr(String(amt));
      return;
    }

    if (showCalculator || hasMathInInput) {
      const nextExpr = /[+\-*/]$/.test(clean) ? `${clean}${amt}` : `${clean}+${amt}`;
      setAmountExpr(nextExpr);
      return;
    }

    const current = evaluateExpression(clean) ?? 0;
    setAmountExpr(String(roundMoney(current + amt)));
  };

  const handleApplyCalculator = (resolvedValue: number, formula: string) => {
    setAmountExpr(String(resolvedValue));
    if (formula && /[+\-×÷]/.test(formula)) {
      setLastFormula(formula);
    }
    setFormError(null);
  };

  const handleAmountKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && hasMathInInput) {
      e.preventDefault();
      const val = evaluateExpression(amountExpr) ?? previewExpression(amountExpr);
      if (val !== null && val >= 0) {
        handleApplyCalculator(val, formatExpressionDisplay(amountExpr));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isEditMode && editingExpense) {
      const parsed = evaluateExpression(amountExpr) ?? previewExpression(amountExpr);
      if (parsed === null || parsed <= 0) {
        setFormError('Please enter a valid positive amount.');
        return;
      }
      const finalCategory =
        category === 'Other (Custom)' ? customCategory.trim() : category;
      if (!finalCategory) {
        setFormError('Please enter a custom category name.');
        return;
      }

      try {
        setSubmitting(true);
        await onUpdate(editingExpense.id, {
          date,
          category: finalCategory,
          amount: roundMoney(parsed),
          payment_method: paymentMethod,
          note: note.trim(),
        });
        onClose();
      } catch (err: unknown) {
        setFormError(extractError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Build final list for Add mode (staged items + active composer input if valid)
    let entriesToSave = [...stagedItems];

    if (amountExpr.trim()) {
      const parsed = evaluateExpression(amountExpr) ?? previewExpression(amountExpr);
      if (parsed === null || parsed <= 0) {
        setFormError('Please enter a valid positive amount.');
        return;
      }
      const finalCategory =
        category === 'Other (Custom)' ? customCategory.trim() : category;
      if (!finalCategory) {
        setFormError('Please enter a custom category name.');
        return;
      }
      const activeFormulaCandidate = hasMathInInput
        ? formatExpressionDisplay(amountExpr)
        : lastFormula || '';
      entriesToSave = buildStagedListWithEntry(entriesToSave, {
        date,
        category: finalCategory,
        amount: roundMoney(parsed),
        paymentMethod,
        note: note.trim(),
        formula: /[+\-×÷]/.test(activeFormulaCandidate) ? activeFormulaCandidate : undefined,
      });
    }

    if (entriesToSave.length === 0) {
      setFormError('Enter an amount or add at least one category to save.');
      return;
    }

    const payloads: ExpenseInput[] = entriesToSave.map((item) => ({
      date: item.date,
      category: item.category,
      amount: item.amount,
      payment_method: item.paymentMethod,
      note: item.note,
    }));

    try {
      setSubmitting(true);
      if (payloads.length === 1) {
        await onSaveSingle(payloads[0]);
      } else {
        await onSaveBatch(payloads);
      }
      onClose();
    } catch (err: unknown) {
      setFormError(extractError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const isWideLayout = !isEditMode && stagedItems.length > 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`surface-card w-full ${
          isWideLayout ? 'max-w-4xl' : 'max-w-lg'
        } shadow-elevated max-h-[92vh] flex flex-col overflow-hidden transition-all duration-200`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-modal-title"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-hairline flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 id="expense-modal-title" className="text-lg font-bold text-ink leading-tight">
              {isEditMode ? 'Edit Expense' : 'Add New Expense'}
            </h3>
            {!isEditMode && (
              <p className="text-xs text-ink-muted mt-0.5 truncate">
                Log one expense or calculate and stage multiple categories together
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          id="expense-composer-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 overflow-y-auto p-5 sm:p-6"
        >
          {formError && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
              {formError}
            </div>
          )}

          <div
            className={`grid grid-cols-1 gap-6 ${
              isWideLayout ? 'lg:grid-cols-12' : ''
            }`}
          >
            {/* Left / Primary Composer Pane */}
            <div className={`space-y-4 ${isWideLayout ? 'lg:col-span-7' : ''}`}>
              {/* Date + Amount + Calculator Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label
                    htmlFor="exp-date"
                    className="block text-xs font-medium text-ink-secondary mb-1.5"
                  >
                    Date
                  </label>
                  <input
                    id="exp-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>

                <div className="sm:col-span-7">
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <label htmlFor="exp-amt" className="text-xs font-medium text-ink-secondary">
                      Amount (BDT ৳)
                    </label>
                    {hasMathInInput && liveAmount !== null && liveAmount >= 0 && (
                      <span className="metric-num font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        = {formatBDT(liveAmount)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      ref={amountInputRef}
                      id="exp-amt"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={amountExpr}
                      onChange={(e) => {
                        const filtered = e.target.value.replace(/[^0-9.+\-*/×÷−(),\s]/g, '');
                        setAmountExpr(filtered);
                        if (!filtered) setLastFormula('');
                        setFormError(null);
                      }}
                      onKeyDown={handleAmountKeyDown}
                      className="input-field font-mono flex-1 min-w-0"
                      placeholder="0.00 or 60+100+100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCalculator((prev) => !prev)}
                      aria-expanded={showCalculator}
                      aria-label={showCalculator ? 'Hide calculator' : 'Open calculator'}
                      title={showCalculator ? 'Hide calculator' : 'Expand calculator'}
                      className={`shrink-0 h-[38px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-all ${
                        showCalculator
                          ? 'bg-accent text-white border-accent shadow-xs'
                          : 'bg-elevated border-hairline text-ink-secondary hover:text-ink hover:border-hairline-strong'
                      }`}
                    >
                      <Calculator size={15} />
                      <span className="hidden xs:inline sm:inline">Calc</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Category Pills (always reachable above calculator for zero-scroll switching) */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {quickCategories.map((quickCat) => {
                    const isSelected = category === quickCat;
                    const stagedAmt = stagedCategoryCounts.get(quickCat);
                    return (
                      <button
                        key={quickCat}
                        type="button"
                        onClick={() => setCategory(quickCat)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                          isSelected
                            ? 'bg-accent text-white border-accent'
                            : 'bg-elevated border-hairline text-ink-secondary hover:text-ink'
                        }`}
                      >
                        <span>{quickCat}</span>
                        {stagedAmt !== undefined && (
                          <span
                            className={`font-mono text-[10px] px-1 rounded-full ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-accent-soft text-accent'
                            }`}
                          >
                            ৳{stagedAmt}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Amount Chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {quickAmounts.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleQuickAmount(amt)}
                      className="px-2.5 py-1 rounded-lg font-mono text-[11px] bg-elevated border border-hairline hover:border-accent/40 text-ink-secondary hover:text-accent transition-colors"
                    >
                      +৳{amt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Expandable Inline Calculator */}
              {showCalculator && (
                <InlineCalculator
                  expression={amountExpr}
                  categoryLabel={resolvedCategory}
                  showAddToList={!isEditMode}
                  onChange={(next) => {
                    setAmountExpr(next);
                    if (!next) setLastFormula('');
                    setFormError(null);
                  }}
                  onApply={handleApplyCalculator}
                  onAddToList={
                    !isEditMode
                      ? (val, formula) => stageEntry(val, formula)
                      : undefined
                  }
                  onClose={() => setShowCalculator(false)}
                />
              )}

              {/* Full Category Dropdown */}
              <div>
                <label
                  htmlFor="exp-cat"
                  className="block text-xs font-medium text-ink-secondary mb-1.5"
                >
                  All Categories
                </label>
                <select
                  id="exp-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input-field"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {category === 'Other (Custom)' && (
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
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    className="input-field"
                    placeholder="e.g. Books, Coffee, Freelance tools"
                  />
                </div>
              )}

              {/* Payment Method */}
              <div>
                <span className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Payment Method
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {PAYMENT_METHODS.map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-medium border transition-colors ${
                        paymentMethod === pm
                          ? 'bg-accent-soft border-accent/40 text-accent'
                          : 'bg-elevated border-hairline text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Note + 1-Tap Formula Chip */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="exp-note" className="text-xs font-medium text-ink-secondary">
                    Note (optional)
                  </label>
                  {availableFormula && note.trim() !== availableFormula && (
                    <button
                      type="button"
                      onClick={() =>
                        setNote((prev) =>
                          prev.trim()
                            ? `${prev.trim()} (${availableFormula})`.slice(0, 140)
                            : availableFormula.slice(0, 140)
                        )
                      }
                      className="text-[11px] font-mono text-accent hover:underline truncate max-w-[230px]"
                      title={`Stamp "${availableFormula}" into note`}
                    >
                      + Use &ldquo;{availableFormula}&rdquo;
                    </button>
                  )}
                </div>
                <input
                  id="exp-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="input-field"
                  placeholder="e.g. Lunch at campus, Pathao bike ride"
                  maxLength={140}
                />
              </div>

              {/* Add to Multi-Category List CTA (Add mode) */}
              {!isEditMode && (
                <button
                  type="button"
                  onClick={() => stageEntry()}
                  disabled={activeValidAmount <= 0}
                  className="w-full py-2.5 px-3 rounded-xl border border-dashed border-accent/45 bg-accent-soft/60 hover:bg-accent-soft text-accent disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                >
                  <Plus size={15} />
                  <span>
                    Add to Category List
                    {activeValidAmount > 0 ? ` · ${resolvedCategory} (${formatBDT(activeValidAmount)})` : ''}
                  </span>
                </button>
              )}
            </div>

            {/* Right Pane (Desktop) / Stacked Section (Mobile): Staged Category Bars */}
            {isWideLayout && (
              <div className="lg:col-span-5 lg:self-start lg:sticky lg:top-0 flex flex-col rounded-2xl bg-elevated/75 border border-hairline p-4 space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers size={15} className="text-accent shrink-0" />
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-ink">
                        Category Breakdown ({stagedItems.length})
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStagedItems([])}
                      className="text-[11px] text-ink-muted hover:text-rose-500 transition-colors"
                    >
                      Clear
                    </button>
                  </div>

                  {/* Auto-merge same category toggle */}
                  <button
                    type="button"
                    onClick={() => setAutoMerge((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-surface border border-hairline text-[11px] text-ink-secondary hover:border-hairline-strong transition-colors"
                  >
                    <span>Combine matching categories</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                        autoMerge
                          ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                          : 'bg-subtle text-ink-muted'
                      }`}
                    >
                      {autoMerge && <Check size={10} />}
                      {autoMerge ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  {/* Category Bars List */}
                  <div className="space-y-2 max-h-[310px] overflow-y-auto pr-0.5">
                    {stagedItems.map((item) => {
                      const barColor = getCategoryColor(item.category);
                      const widthPct =
                        maxStagedAmount > 0
                          ? Math.max(10, Math.round((item.amount / maxStagedAmount) * 100))
                          : 100;

                      return (
                        <div
                          key={item.tempId}
                          className="rounded-xl bg-surface border border-hairline p-3 space-y-2 hover:border-hairline-strong transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: barColor }}
                                />
                                <span className="text-xs font-semibold text-ink truncate">
                                  {item.category}
                                </span>
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-elevated border border-hairline font-mono text-[10px] text-ink-muted">
                                  <CreditCard size={9} />
                                  {item.paymentMethod}
                                </span>
                              </div>
                              {(item.note || item.formula) && (
                                <p className="text-[11px] text-ink-muted truncate mt-1 font-mono">
                                  {item.note || item.formula}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <span className="metric-num font-mono text-xs font-bold text-ink mr-0.5">
                                {formatBDT(item.amount)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleEditStagedItem(item)}
                                className="p-1 rounded-md text-ink-muted hover:text-accent hover:bg-subtle transition-colors"
                                aria-label={`Edit staged ${item.category}`}
                                title="Edit item"
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveStagedItem(item.tempId)}
                                className="p-1 rounded-md text-ink-muted hover:text-rose-500 hover:bg-subtle transition-colors"
                                aria-label={`Remove staged ${item.category}`}
                                title="Remove item"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          {/* Proportional Category Bar */}
                          <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Live Batch Total & Wallet Balance Impact */}
                <div className="pt-3 border-t border-hairline space-y-2">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-ink-secondary">
                      Queued total ({stagedItems.length} {stagedItems.length === 1 ? 'item' : 'items'})
                    </span>
                    <span className="metric-num font-mono text-sm font-bold text-ink">
                      {formatBDT(stagedTotal)}
                    </span>
                  </div>

                  {activeValidAmount > 0 && (
                    <div className="flex items-baseline justify-between text-[11px] text-ink-muted">
                      <span>+ Current input ({resolvedCategory})</span>
                      <span className="metric-num font-mono">+{formatBDT(activeValidAmount)}</span>
                    </div>
                  )}

                  {projectedBalance !== null && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-surface border border-hairline text-[11px]">
                      <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                        <Wallet size={12} className="text-accent" />
                        Wallet after save
                      </span>
                      <span
                        className={`metric-num font-mono font-semibold ${
                          projectedBalance < 0
                            ? 'text-rose-500'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {formatBDT(projectedBalance)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 sm:px-6 border-t border-hairline bg-elevated/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          {!isEditMode && hasWalletBudget && combinedTotal > 0 && !isWideLayout ? (
            <p className="text-[11px] text-ink-muted font-mono">
              Wallet left after save:{' '}
              <strong
                className={
                  (projectedBalance ?? 0) < 0
                    ? 'text-rose-500'
                    : 'text-emerald-600 dark:text-emerald-400'
                }
              >
                {formatBDT(projectedBalance ?? 0)}
              </strong>
            </p>
          ) : (
            <span className="hidden sm:inline text-[11px] text-ink-muted">
              {!isEditMode && totalItemsToSave > 1
                ? `${totalItemsToSave} categorized entries will be added to your ledger`
                : 'Saved entries update wallet & charts immediately'}
            </span>
          )}

          <div className="flex gap-2.5 sm:ml-auto w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary flex-1 sm:flex-initial sm:px-5"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="expense-composer-form"
              disabled={submitting || (!isEditMode && totalItemsToSave === 0)}
              className="btn-primary flex-1 sm:flex-initial sm:px-6"
            >
              {submitting
                ? 'Saving...'
                : isEditMode
                  ? 'Update Expense'
                  : totalItemsToSave > 1
                    ? `Save ${totalItemsToSave} Expenses (${formatBDT(combinedTotal)})`
                    : 'Save Expense'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ExpenseModal;
