import React, { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, X } from 'lucide-react';
import {
  buildExpenseReportHtml,
  downloadExpenseReportHtml,
  printExpenseReportHtml,
  type ExpenseExportOptions,
} from '../utils/expenseExport';

interface ExpenseReportModalProps {
  isOpen: boolean;
  options: ExpenseExportOptions;
  onClose: () => void;
  onPrinted?: () => void;
}

const ExpenseReportModal: React.FC<ExpenseReportModalProps> = ({
  isOpen,
  options,
  onClose,
  onPrinted,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const reportHtml = useMemo(() => {
    if (!isOpen || options.expenses.length === 0) return '';
    return buildExpenseReportHtml(options, { embedMode: true });
  }, [isOpen, options]);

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

  if (!isOpen || !reportHtml) return null;

  const handlePrint = () => {
    const frameWin = iframeRef.current?.contentWindow;
    if (frameWin) {
      frameWin.focus();
      frameWin.print();
      onPrinted?.();
      return;
    }
    const ok = printExpenseReportHtml(reportHtml);
    if (ok) onPrinted?.();
  };

  const handleDownloadHtml = () => {
    downloadExpenseReportHtml(options);
    onPrinted?.();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="surface-card w-full max-w-4xl h-[90vh] flex flex-col overflow-hidden shadow-elevated"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-preview-title"
      >
        <div className="px-4 py-3 sm:px-6 border-b border-hairline flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0">
            <h3 id="report-preview-title" className="text-base font-bold text-ink truncate">
              Expense Statement Preview
            </h3>
            <p className="text-xs text-ink-muted">
              A4 print-ready report · {options.expenses.length} transaction
              {options.expenses.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="btn-secondary text-xs py-2 px-3"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Save HTML</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="btn-primary text-xs py-2 px-3.5"
            >
              <Printer size={14} />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
              aria-label="Close statement preview"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[#e9edf2] dark:bg-[#141414] overflow-hidden">
          <iframe
            ref={iframeRef}
            title="Expense Statement Preview"
            srcDoc={reportHtml}
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ExpenseReportModal;
