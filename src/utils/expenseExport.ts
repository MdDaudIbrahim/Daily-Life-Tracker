import { format } from 'date-fns';
import type { Expense } from '../hooks/useExpenses';
import { escapeCsvCell, escapeHtml, formatBDT, getMonthKey, parseLocalDate } from './formatters';

export interface ExportWalletContext {
  hasBudget: boolean;
  initialBalance: number;
  totalTopUps: number;
  totalFunds: number;
  remaining: number;
  monthLabel: string;
}

export interface ExpenseExportOptions {
  expenses: Expense[];
  selectedMonth: string; // 'all' or 'YYYY-MM'
  categoryFilter: string; // 'all' or category name
  paymentFilter: string; // 'all' or payment method
  searchQuery: string;
  walletContext: ExportWalletContext | null;
  accountLabel?: string;
}

const REPORT_COLORS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
  '#f97316',
];

function slugifySegment(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

function buildActiveFilterLabels(options: ExpenseExportOptions): string[] {
  const filters: string[] = [];
  if (options.categoryFilter !== 'all') filters.push(`Category: ${options.categoryFilter}`);
  if (options.paymentFilter !== 'all') filters.push(`Payment: ${options.paymentFilter}`);
  if (options.searchQuery.trim()) filters.push(`Search: "${options.searchQuery.trim()}"`);
  return filters;
}

function getPeriodLabel(selectedMonth: string): string {
  if (selectedMonth === 'all') return 'All Time';
  return format(parseLocalDate(`${selectedMonth}-01`), 'MMMM yyyy');
}

function summarizeExpenses(sorted: Expense[]) {
  const totalAmount = sorted.reduce((sum, item) => sum + item.amount, 0);

  const categoryMap = new Map<string, { amount: number; count: number }>();
  const paymentMap = new Map<string, { amount: number; count: number }>();
  const monthMap = new Map<string, { amount: number; count: number }>();
  const uniqueDates = new Set<string>();

  for (const exp of sorted) {
    uniqueDates.add(exp.date);

    const prevCat = categoryMap.get(exp.category) || { amount: 0, count: 0 };
    categoryMap.set(exp.category, {
      amount: prevCat.amount + exp.amount,
      count: prevCat.count + 1,
    });

    const method = exp.payment_method || 'Cash';
    const prevPay = paymentMap.get(method) || { amount: 0, count: 0 };
    paymentMap.set(method, {
      amount: prevPay.amount + exp.amount,
      count: prevPay.count + 1,
    });

    const mKey = getMonthKey(parseLocalDate(exp.date));
    const prevMonth = monthMap.get(mKey) || { amount: 0, count: 0 };
    monthMap.set(mKey, {
      amount: prevMonth.amount + exp.amount,
      count: prevMonth.count + 1,
    });
  }

  const categories = Array.from(categoryMap.entries())
    .map(([name, info]) => ({
      name,
      amount: info.amount,
      count: info.count,
      share: totalAmount > 0 ? (info.amount / totalAmount) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const payments = Array.from(paymentMap.entries())
    .map(([name, info]) => ({
      name,
      amount: info.amount,
      count: info.count,
      share: totalAmount > 0 ? (info.amount / totalAmount) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const months = Array.from(monthMap.entries())
    .map(([monthKey, info]) => ({
      monthKey,
      label: format(parseLocalDate(`${monthKey}-01`), 'MMMM yyyy'),
      amount: info.amount,
      count: info.count,
    }))
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

  const averagePerActiveDay = uniqueDates.size > 0 ? totalAmount / uniqueDates.size : 0;
  const averagePerTransaction = sorted.length > 0 ? totalAmount / sorted.length : 0;

  return {
    totalAmount,
    categories,
    payments,
    months,
    activeDays: uniqueDates.size,
    averagePerActiveDay,
    averagePerTransaction,
  };
}

/**
 * Generates and downloads an Excel-safe UTF-8 (with BOM) CSV file including
 * transaction rows, grand total, and category/payment summaries.
 */
export function exportExpensesToCsv(options: ExpenseExportOptions): string | null {
  if (options.expenses.length === 0) return null;

  const sorted = [...options.expenses].sort(
    (a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime()
  );
  const summary = summarizeExpenses(sorted);
  const periodLabel = getPeriodLabel(options.selectedMonth);
  const activeFilters = buildActiveFilterLabels(options);

  const lines: string[][] = [
    ['Daily Life Tracker - Expense Export'],
    ['Period', periodLabel, 'Generated', format(new Date(), 'yyyy-MM-dd HH:mm')],
  ];

  if (activeFilters.length > 0) {
    lines.push(['Active Filters', activeFilters.join(' | ')]);
  }

  if (options.walletContext?.hasBudget) {
    lines.push([
      'Monthly Pool (BDT)',
      options.walletContext.totalFunds.toFixed(2),
      'Remaining Balance (BDT)',
      options.walletContext.remaining.toFixed(2),
    ]);
  }

  lines.push([]);
  lines.push(['Date', 'Day', 'Category', 'Payment Method', 'Note', 'Amount (BDT)']);

  for (const exp of sorted) {
    const parsedDate = parseLocalDate(exp.date);
    lines.push([
      format(parsedDate, 'yyyy-MM-dd'),
      format(parsedDate, 'EEEE'),
      exp.category,
      exp.payment_method || 'Cash',
      exp.note || '',
      exp.amount.toFixed(2),
    ]);
  }

  lines.push(['TOTAL', `${sorted.length} entries`, '', '', '', summary.totalAmount.toFixed(2)]);
  lines.push([]);
  lines.push(['Category Summary', 'Entries', 'Total (BDT)', 'Share (%)']);

  for (const cat of summary.categories) {
    lines.push([cat.name, String(cat.count), cat.amount.toFixed(2), `${cat.share.toFixed(1)}%`]);
  }

  lines.push([]);
  lines.push(['Payment Method Summary', 'Entries', 'Total (BDT)', 'Share (%)']);

  for (const pay of summary.payments) {
    lines.push([pay.name, String(pay.count), pay.amount.toFixed(2), `${pay.share.toFixed(1)}%`]);
  }

  // Prepend UTF-8 BOM so Microsoft Excel renders BDT (৳) and Bengali notes cleanly
  const csvBody = lines.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });

  const slugParts = ['daily-life-tracker-expenses'];
  slugParts.push(options.selectedMonth === 'all' ? 'all-time' : options.selectedMonth);
  if (options.categoryFilter !== 'all') slugParts.push(slugifySegment(options.categoryFilter));
  if (options.paymentFilter !== 'all') slugParts.push(slugifySegment(options.paymentFilter));
  slugParts.push(format(new Date(), 'yyyy-MM-dd'));

  const filename = `${slugParts.filter(Boolean).join('_')}.csv`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}

/**
 * Builds an A4-formatted HTML financial statement for in-app preview, printing, or download.
 */
export function buildExpenseReportHtml(
  options: ExpenseExportOptions,
  config?: { embedMode?: boolean }
): string {
  if (options.expenses.length === 0) return '';
  const embedMode = Boolean(config?.embedMode);

  const sorted = [...options.expenses].sort(
    (a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime()
  );
  const summary = summarizeExpenses(sorted);
  const periodLabel = getPeriodLabel(options.selectedMonth);
  const safePeriod = escapeHtml(periodLabel);
  const activeFilters = buildActiveFilterLabels(options);
  const logoUrl = `${window.location.origin}/logo-mark.png`;
  const generatedLabel = escapeHtml(format(new Date(), 'MMMM d, yyyy · h:mm a'));

  const showWalletCards = Boolean(
    options.walletContext?.hasBudget &&
      options.selectedMonth !== 'all' &&
      activeFilters.length === 0
  );

  const kpiCardsHtml = showWalletCards && options.walletContext
    ? `
      <div class="kpi">
        <div class="kpi-label">Monthly Pool</div>
        <div class="kpi-value">${escapeHtml(formatBDT(options.walletContext.totalFunds))}</div>
        <div class="kpi-sub">Initial ${escapeHtml(formatBDT(options.walletContext.initialBalance))}${
          options.walletContext.totalTopUps > 0
            ? ` + ${escapeHtml(formatBDT(options.walletContext.totalTopUps))}`
            : ''
        }</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Total Spent</div>
        <div class="kpi-value">${escapeHtml(formatBDT(summary.totalAmount))}</div>
        <div class="kpi-sub">${sorted.length} transaction${sorted.length === 1 ? '' : 's'}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Remaining Balance</div>
        <div class="kpi-value ${options.walletContext.remaining < 0 ? 'danger' : 'positive'}">${escapeHtml(
          formatBDT(options.walletContext.remaining)
        )}</div>
        <div class="kpi-sub">${
          options.walletContext.totalFunds > 0
            ? `${Math.max(
                0,
                (options.walletContext.remaining / options.walletContext.totalFunds) * 100
              ).toFixed(1)}% remaining`
            : ''
        }</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Top Category</div>
        <div class="kpi-value kpi-sm">${escapeHtml(summary.categories[0]?.name || '—')}</div>
        <div class="kpi-sub">${
          summary.categories[0]
            ? `${escapeHtml(formatBDT(summary.categories[0].amount))} (${summary.categories[0].share.toFixed(1)}%)`
            : 'No entries'
        }</div>
      </div>
    `
    : `
      <div class="kpi">
        <div class="kpi-label">Report Total Spent</div>
        <div class="kpi-value">${escapeHtml(formatBDT(summary.totalAmount))}</div>
        <div class="kpi-sub">${safePeriod}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Transactions</div>
        <div class="kpi-value">${sorted.length}</div>
        <div class="kpi-sub">Across ${summary.activeDays} active day${summary.activeDays === 1 ? '' : 's'}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Avg / Transaction</div>
        <div class="kpi-value">${escapeHtml(formatBDT(summary.averagePerTransaction))}</div>
        <div class="kpi-sub">Active day avg ${escapeHtml(formatBDT(summary.averagePerActiveDay))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Top Category</div>
        <div class="kpi-value kpi-sm">${escapeHtml(summary.categories[0]?.name || '—')}</div>
        <div class="kpi-sub">${
          summary.categories[0]
            ? `${escapeHtml(formatBDT(summary.categories[0].amount))} (${summary.categories[0].share.toFixed(1)}%)`
            : 'No entries'
        }</div>
      </div>
    `;

  const categoryRowsHtml = summary.categories
    .map((cat, idx) => {
      const color = REPORT_COLORS[idx % REPORT_COLORS.length];
      return `
        <tr>
          <td>
            <div class="cat-cell">
              <span class="dot" style="background:${color};"></span>
              <span>${escapeHtml(cat.name)}</span>
            </div>
            <div class="mini-track"><div class="mini-fill" style="width:${Math.max(4, cat.share).toFixed(1)}%;background:${color};"></div></div>
          </td>
          <td class="num muted">${cat.count}</td>
          <td class="num bold">${escapeHtml(formatBDT(cat.amount))}</td>
          <td class="num muted">${cat.share.toFixed(1)}%</td>
        </tr>
      `;
    })
    .join('');

  const paymentRowsHtml = summary.payments
    .map(
      (pay) => `
        <tr>
          <td><span class="pill">${escapeHtml(pay.name)}</span></td>
          <td class="num muted">${pay.count}</td>
          <td class="num bold">${escapeHtml(formatBDT(pay.amount))}</td>
          <td class="num muted">${pay.share.toFixed(1)}%</td>
        </tr>
      `
    )
    .join('');

  const monthlySummarySection =
    summary.months.length > 1
      ? `
        <section class="section">
          <h2>Monthly Breakdown</h2>
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th class="num">Entries</th>
                <th class="num">Total Spent</th>
                <th class="num">Share</th>
              </tr>
            </thead>
            <tbody>
              ${summary.months
                .map(
                  (m) => `
                    <tr>
                      <td class="bold">${escapeHtml(m.label)}</td>
                      <td class="num muted">${m.count}</td>
                      <td class="num bold">${escapeHtml(formatBDT(m.amount))}</td>
                      <td class="num muted">${
                        summary.totalAmount > 0 ? ((m.amount / summary.totalAmount) * 100).toFixed(1) : '0.0'
                      }%</td>
                    </tr>
                  `
                )
                .join('')}
            </tbody>
          </table>
        </section>
      `
      : '';

  const transactionRowsHtml = sorted
    .map(
      (exp) => `
        <tr>
          <td class="nowrap">${escapeHtml(format(parseLocalDate(exp.date), 'MMM d, yyyy'))}</td>
          <td><span class="cat-badge">${escapeHtml(exp.category)}</span></td>
          <td><span class="pill">${escapeHtml(exp.payment_method || 'Cash')}</span></td>
          <td class="note-cell">${escapeHtml(exp.note || '—')}</td>
          <td class="num bold nowrap">${escapeHtml(formatBDT(exp.amount))}</td>
        </tr>
      `
    )
    .join('');

  const filterBadgesHtml =
    activeFilters.length > 0
      ? `<div class="filter-row">${activeFilters
          .map((item) => `<span class="filter-chip">${escapeHtml(item)}</span>`)
          .join('')}</div>`
      : '';

  const reportHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Daily Life Tracker - Expense Statement (${safePeriod})</title>
  <style>
    @page { size: A4; margin: 14mm 15mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      color: #0f172a;
      background: #f1f5f9;
      line-height: 1.45;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      background: #0f172a;
      color: #f8fafc;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.2);
    }
    .toolbar-title { font-size: 13px; font-weight: 600; opacity: 0.92; }
    .toolbar-actions { display: flex; align-items: center; gap: 8px; }
    .tb-btn {
      border: 0;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .tb-primary { background: #4f46e5; color: #ffffff; }
    .tb-primary:hover { background: #4338ca; }
    .tb-secondary { background: rgba(255, 255, 255, 0.12); color: #f8fafc; }
    .tb-secondary:hover { background: rgba(255, 255, 255, 0.2); }

    .sheet {
      max-width: 860px;
      margin: 24px auto 40px;
      background: #ffffff;
      border-radius: 16px;
      padding: 36px 40px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
    }
    .header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      padding-bottom: 18px;
      border-bottom: 2px solid #e2e8f0;
      margin-bottom: 20px;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand-logo {
      width: 44px;
      height: 44px;
      border-radius: 11px;
      border: 1px solid #e2e8f0;
      padding: 4px;
      object-fit: contain;
      background: #ffffff;
    }
    .eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #4f46e5;
      margin-bottom: 2px;
    }
    h1 { font-size: 22px; margin: 0; letter-spacing: -0.02em; color: #0f172a; }
    .header-meta { text-align: right; font-size: 11.5px; color: #64748b; }
    .header-meta strong { color: #0f172a; display: block; font-size: 13px; margin-bottom: 2px; }

    .filter-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 18px; }
    .filter-chip {
      font-size: 11px;
      font-weight: 600;
      color: #4338ca;
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      border-radius: 999px;
      padding: 3px 10px;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 24px;
    }
    .kpi {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 12px 14px;
      background: #f8fafc;
    }
    .kpi-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #64748b;
    }
    .kpi-value {
      font-size: 17px;
      font-weight: 700;
      margin-top: 5px;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
    }
    .kpi-value.kpi-sm { font-size: 15px; }
    .kpi-value.positive { color: #059669; }
    .kpi-value.danger { color: #dc2626; }
    .kpi-sub { font-size: 10.5px; color: #64748b; margin-top: 3px; }

    .two-col {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 18px;
      margin-bottom: 24px;
    }
    .section { margin-bottom: 24px; }
    h2 {
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #334155;
      margin: 0 0 10px;
    }

    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th {
      text-align: left;
      padding: 8px 10px;
      background: #0f172a;
      color: #ffffff;
      font-weight: 600;
      font-size: 10.5px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    th:first-child { border-top-left-radius: 8px; }
    th:last-child { border-top-right-radius: 8px; }
    td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tfoot td {
      background: #eef2ff;
      border-top: 2px solid #c7d2fe;
      border-bottom: 0;
      font-weight: 700;
      color: #0f172a;
      padding: 10px;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .bold { font-weight: 600; }
    .muted { color: #64748b; }
    .nowrap { white-space: nowrap; }
    .note-cell { color: #475569; max-width: 240px; word-break: break-word; }

    .cat-cell { display: flex; align-items: center; gap: 6px; font-weight: 600; }
    .dot { width: 8px; height: 8px; border-radius: 999px; display: inline-block; flex-shrink: 0; }
    .mini-track { height: 4px; width: 100%; background: #e2e8f0; border-radius: 999px; margin-top: 4px; overflow: hidden; }
    .mini-fill { height: 100%; border-radius: 999px; }

    .cat-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 10.5px;
      font-weight: 600;
      background: #eef2ff;
      color: #4338ca;
    }
    .pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 6px;
      font-size: 10.5px;
      font-weight: 500;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      color: #334155;
      white-space: nowrap;
    }
    .footer {
      margin-top: 28px;
      padding-top: 14px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 10.5px;
      color: #64748b;
    }

    @media print {
      body { background: #ffffff; }
      .no-print { display: none !important; }
      .sheet {
        margin: 0;
        padding: 0;
        box-shadow: none;
        border-radius: 0;
        max-width: 100%;
      }
    }
  </style>
</head>
<body>
  ${
    embedMode
      ? ''
      : `<div class="toolbar no-print">
    <span class="toolbar-title">Daily Life Tracker · Expense Statement Preview (${safePeriod})</span>
    <div class="toolbar-actions">
      <button type="button" class="tb-btn tb-primary" onclick="window.print()">Print / Save as PDF</button>
      <button type="button" class="tb-btn tb-secondary" onclick="window.close()">Close</button>
    </div>
  </div>`
  }

  <main class="sheet">
    <header class="header">
      <div class="brand">
        <img class="brand-logo" src="${logoUrl}" alt="Daily Life Tracker" />
        <div>
          <div class="eyebrow">Daily Life Tracker</div>
          <h1>Expense Statement</h1>
        </div>
      </div>
      <div class="header-meta">
        <strong>${safePeriod}</strong>
        <span>Generated ${generatedLabel}</span>
        ${options.accountLabel ? `<div>${escapeHtml(options.accountLabel)}</div>` : ''}
      </div>
    </header>

    ${filterBadgesHtml}

    <section class="kpi-grid">${kpiCardsHtml}</section>

    <div class="two-col">
      <section>
        <h2>Category Breakdown</h2>
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th class="num">Qty</th>
              <th class="num">Total</th>
              <th class="num">Share</th>
            </tr>
          </thead>
          <tbody>${categoryRowsHtml}</tbody>
        </table>
      </section>

      <section>
        <h2>Payment Methods</h2>
        <table>
          <thead>
            <tr>
              <th>Method</th>
              <th class="num">Qty</th>
              <th class="num">Total</th>
              <th class="num">Share</th>
            </tr>
          </thead>
          <tbody>${paymentRowsHtml}</tbody>
        </table>
      </section>
    </div>

    ${monthlySummarySection}

    <section class="section">
      <h2>Transaction Ledger (${sorted.length})</h2>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Category</th>
            <th>Payment</th>
            <th>Note</th>
            <th class="num">Amount</th>
          </tr>
        </thead>
        <tbody>${transactionRowsHtml}</tbody>
        <tfoot>
          <tr>
            <td colspan="4">Grand Total (${sorted.length} transaction${sorted.length === 1 ? '' : 's'})</td>
            <td class="num nowrap">${escapeHtml(formatBDT(summary.totalAmount))}</td>
          </tr>
        </tfoot>
      </table>
    </section>

    <footer class="footer">
      <span>Daily Life Tracker · Personal Expense Ledger</span>
      <span>Currency: BDT (৳)</span>
    </footer>
  </main>
</body>
</html>`;

  return reportHtml;
}

export function printExpenseReportHtml(reportHtml: string): boolean {
  if (!reportHtml) return false;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (iframeDoc && iframe.contentWindow) {
    iframeDoc.open();
    iframeDoc.write(reportHtml);
    iframeDoc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 250);
    return true;
  }

  if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  return false;
}

export function downloadExpenseReportHtml(options: ExpenseExportOptions): string | null {
  const html = buildExpenseReportHtml(options, { embedMode: false });
  if (!html) return null;

  const slugParts = ['daily-life-tracker-statement'];
  slugParts.push(options.selectedMonth === 'all' ? 'all-time' : options.selectedMonth);
  if (options.categoryFilter !== 'all') slugParts.push(slugifySegment(options.categoryFilter));
  slugParts.push(format(new Date(), 'yyyy-MM-dd'));
  const filename = `${slugParts.filter(Boolean).join('_')}.html`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
