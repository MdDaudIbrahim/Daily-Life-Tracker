import React from 'react';
import { Delete, Plus, X } from 'lucide-react';
import {
  evaluateExpression,
  formatExpressionDisplay,
  normalizeExpression,
  previewExpression,
} from '../utils/calculator';
import { formatBDT } from '../utils/formatters';

interface InlineCalculatorProps {
  expression: string;
  categoryLabel: string;
  showAddToList?: boolean;
  onChange: (next: string) => void;
  onApply: (resolvedValue: number, formula: string) => void;
  onAddToList?: (resolvedValue: number, formula: string) => void;
  onClose: () => void;
}

const OPERATORS = new Set(['+', '-', '*', '/']);

const InlineCalculator: React.FC<InlineCalculatorProps> = ({
  expression,
  categoryLabel,
  showAddToList = true,
  onChange,
  onApply,
  onAddToList,
  onClose,
}) => {
  const liveResult = previewExpression(expression);
  const formattedTape = formatExpressionDisplay(expression);

  const appendDigit = (digit: string) => {
    const clean = normalizeExpression(expression);
    if (digit === '.') {
      const lastSegment = clean.split(/[+\-*/()]/).pop() || '';
      if (lastSegment.includes('.')) return;
      onChange(clean === '' || /[+\-*/(]$/.test(clean) ? `${clean}0.` : `${clean}.`);
      return;
    }

    if (digit === '00' && (clean === '' || /[+\-*/(]$/.test(clean))) {
      return;
    }

    onChange(`${clean}${digit}`);
  };

  const appendOperator = (op: '+' | '-' | '*' | '/') => {
    const clean = normalizeExpression(expression);
    if (!clean) {
      if (op === '-') onChange('-');
      return;
    }

    const lastChar = clean[clean.length - 1];
    if (OPERATORS.has(lastChar)) {
      onChange(`${clean.slice(0, -1)}${op}`);
      return;
    }

    if (lastChar === '.') {
      onChange(`${clean.slice(0, -1)}${op}`);
      return;
    }

    onChange(`${clean}${op}`);
  };

  const handleBackspace = () => {
    const clean = normalizeExpression(expression);
    onChange(clean.slice(0, -1));
  };

  const handleClear = () => {
    onChange('');
  };

  const handleEquals = () => {
    const value = evaluateExpression(expression) ?? previewExpression(expression);
    if (value === null || value < 0) return;
    onApply(value, formattedTape);
  };

  const handleAddClick = () => {
    if (!onAddToList) return;
    const value = evaluateExpression(expression) ?? previewExpression(expression);
    if (value === null || value <= 0) return;
    onAddToList(value, formattedTape);
  };

  const digitBtnClass =
    'h-11 sm:h-10 rounded-xl bg-surface dark:bg-[#2a2a2a] border border-hairline dark:border-[#3a3a3a] hover:border-hairline-strong hover:bg-subtle/70 dark:hover:bg-[#343434] active:scale-[0.97] text-sm font-mono font-semibold text-ink transition-all flex items-center justify-center select-none';

  const opBtnClass =
    'h-11 sm:h-10 rounded-xl bg-accent-soft border border-accent/25 hover:bg-accent hover:text-white active:scale-[0.97] text-base font-mono font-semibold text-accent dark:text-[#a5a9f5] transition-all flex items-center justify-center select-none';

  return (
    <div
      className="rounded-2xl bg-elevated border border-hairline p-3 space-y-2.5"
      role="region"
      aria-label="Expense calculator"
    >
      {/* Expression tape + live preview */}
      <div className="rounded-xl bg-surface border border-hairline px-3 py-2 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] text-ink-muted truncate min-h-[16px]">
            {formattedTape || 'Tap numbers or type e.g. 60 + 100 + 100'}
          </p>
          <p className="metric-num font-display text-lg font-bold text-ink leading-tight mt-0.5 truncate">
            {liveResult !== null && liveResult >= 0 ? `= ${formatBDT(liveResult)}` : '৳0.00'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
          aria-label="Hide calculator"
          title="Hide calculator"
        >
          <X size={15} />
        </button>
      </div>

      {/* 4-column tactile keypad */}
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={handleClear}
          className="h-11 sm:h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500 hover:text-white active:scale-[0.97] text-xs font-mono font-semibold text-rose-500 transition-all flex items-center justify-center select-none"
        >
          C
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          className={digitBtnClass}
          aria-label="Backspace"
          title="Backspace"
        >
          <Delete size={16} />
        </button>
        <button type="button" onClick={() => appendOperator('/')} className={opBtnClass} aria-label="Divide">
          ÷
        </button>
        <button type="button" onClick={() => appendOperator('*')} className={opBtnClass} aria-label="Multiply">
          ×
        </button>

        <button type="button" onClick={() => appendDigit('7')} className={digitBtnClass}>
          7
        </button>
        <button type="button" onClick={() => appendDigit('8')} className={digitBtnClass}>
          8
        </button>
        <button type="button" onClick={() => appendDigit('9')} className={digitBtnClass}>
          9
        </button>
        <button type="button" onClick={() => appendOperator('-')} className={opBtnClass} aria-label="Subtract">
          −
        </button>

        <button type="button" onClick={() => appendDigit('4')} className={digitBtnClass}>
          4
        </button>
        <button type="button" onClick={() => appendDigit('5')} className={digitBtnClass}>
          5
        </button>
        <button type="button" onClick={() => appendDigit('6')} className={digitBtnClass}>
          6
        </button>
        <button type="button" onClick={() => appendOperator('+')} className={opBtnClass} aria-label="Add">
          +
        </button>

        <button type="button" onClick={() => appendDigit('1')} className={digitBtnClass}>
          1
        </button>
        <button type="button" onClick={() => appendDigit('2')} className={digitBtnClass}>
          2
        </button>
        <button type="button" onClick={() => appendDigit('3')} className={digitBtnClass}>
          3
        </button>
        <button
          type="button"
          onClick={handleEquals}
          className="row-span-2 rounded-xl bg-accent hover:bg-accent-hover active:scale-[0.97] text-white text-lg font-mono font-bold transition-all flex items-center justify-center select-none shadow-xs"
          aria-label="Calculate total"
          title="Apply calculated result"
        >
          =
        </button>

        <button type="button" onClick={() => appendDigit('0')} className={digitBtnClass}>
          0
        </button>
        <button type="button" onClick={() => appendDigit('00')} className={digitBtnClass}>
          00
        </button>
        <button type="button" onClick={() => appendDigit('.')} className={digitBtnClass}>
          .
        </button>
      </div>

      {/* Quick stage action directly from calculator */}
      {showAddToList && onAddToList && (
        <button
          type="button"
          onClick={handleAddClick}
          disabled={liveResult === null || liveResult <= 0}
          className="w-full py-2.5 px-3 rounded-xl bg-surface border border-accent/35 text-accent hover:bg-accent hover:text-white disabled:opacity-45 disabled:hover:bg-surface disabled:hover:text-accent disabled:cursor-not-allowed text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
        >
          <Plus size={14} />
          <span className="truncate">
            Add to {categoryLabel}
            {liveResult !== null && liveResult > 0 ? ` (${formatBDT(liveResult)})` : ''}
          </span>
        </button>
      )}
    </div>
  );
};

export default InlineCalculator;
