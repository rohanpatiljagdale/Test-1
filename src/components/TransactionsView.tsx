import { useMemo, useState } from 'react';
import { ArrowDownUp, Download, Plus, Search, Trash2 } from 'lucide-react';
import {
  csvEscape,
  formatDateShort,
  formatMoney,
  getPaymentMethodLabel,
} from '../lib/format';
import type {
  CategoryRecord,
  CurrencyCode,
  EntryType,
  TransactionRecord,
} from '../types/bakery';

interface TransactionsViewProps {
  transactions: TransactionRecord[];
  categories: CategoryRecord[];
  currency: CurrencyCode;
  bakeryName: string;
  onOpenNew: (type: EntryType) => void;
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
}

type SortKey = 'date' | 'amount' | 'title' | 'category';

export function TransactionsView({
  transactions,
  categories,
  currency,
  bakeryName,
  onOpenNew,
  onEditTransaction,
  onDeleteTransaction,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | EntryType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      set.add(tx.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
        if (monthFilter && !tx.date.startsWith(monthFilter)) return false;
        if (q) {
          const hay = `${tx.title} ${tx.categoryName} ${tx.notes} ${tx.reference}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        switch (sortKey) {
          case 'date':
            cmp = a.date.localeCompare(b.date);
            break;
          case 'amount':
            cmp = a.amountCents - b.amountCents;
            break;
          case 'title':
            cmp = a.title.localeCompare(b.title);
            break;
          case 'category':
            cmp = a.categoryName.localeCompare(b.categoryName);
            break;
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [transactions, search, typeFilter, categoryFilter, monthFilter, sortKey, sortDir]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amountCents;
      else expense += tx.amountCents;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'date' || key === 'amount' ? 'desc' : 'asc');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setMonthFilter('');
  };

  const handleExportCsv = () => {
    const header = ['Date', 'Type', 'Title', 'Category', 'Payment Method', 'Reference', 'Amount', 'Currency', 'Notes'];
    const rows = filtered.map((tx) => [
      csvEscape(tx.date),
      csvEscape(tx.type),
      csvEscape(tx.title),
      csvEscape(tx.categoryName),
      csvEscape(getPaymentMethodLabel(tx.paymentMethod)),
      csvEscape(tx.reference),
      csvEscape(((tx.type === 'expense' ? -1 : 1) * tx.amountCents / 100).toFixed(2)),
      csvEscape(currency),
      csvEscape(tx.notes),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${bakeryName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'bakery'}-ledger.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const hasFilters = Boolean(search.trim() || typeFilter !== 'all' || categoryFilter !== 'all' || monthFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#EFE3D4] bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[210px] max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C6C75]" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, ref, notes..."
              aria-label="Search transactions"
              className="w-full rounded-xl border border-[#EFE3D4] bg-[#FFFBF5]/60 py-2 pl-9 pr-3 text-xs text-[#241920] placeholder:text-[#A08F98] focus:border-[#BE123C] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl bg-[#F3EAE0] p-1">
            {(['all', 'income', 'expense'] as const).map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-all whitespace-nowrap ${
                  typeFilter === val
                    ? val === 'income'
                      ? 'bg-[#059669] text-white shadow-xs'
                      : val === 'expense'
                        ? 'bg-[#E11D48] text-white shadow-xs'
                        : 'bg-white text-[#241920] shadow-xs'
                    : 'text-[#5C4D56] hover:text-[#241920]'
                }`}
              >
                {val}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-xs text-[#241920] focus:border-[#BE123C] focus:outline-none"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 font-mono text-xs text-[#241920] focus:border-[#BE123C] focus:outline-none"
          >
            <option value="">All months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#BE123C] underline underline-offset-4 hover:text-[#9F1239] whitespace-nowrap"
            >
              Reset Filters
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-xs font-semibold text-[#92400E] transition-colors hover:bg-[#FEF3C7] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filtered Summary Strip */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#EFE3D4] pb-3 text-xs text-[#5C4D56]">
        <span className="font-medium tabular-nums">{filtered.length} entries</span>
        <span aria-hidden="true" className="text-[#DECBB6]">|</span>
        <span>
          Income{' '}
          <strong className="font-mono font-semibold tabular-nums text-[#047857]">
            {formatMoney(totals.income, currency)}
          </strong>
        </span>
        <span>
          Expenses{' '}
          <strong className="font-mono font-semibold tabular-nums text-[#BE123C]">
            {formatMoney(totals.expense, currency)}
          </strong>
        </span>
        <span>
          Net{' '}
          <strong className={`font-mono font-semibold tabular-nums ${totals.net >= 0 ? 'text-[#92400E]' : 'text-[#BE123C]'}`}>
            {formatMoney(totals.net, currency, true)}
          </strong>
        </span>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#EFE3D4] bg-white shadow-xs">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#241920]">
              {transactions.length === 0 ? 'No entries in your ledger yet' : 'No entries match your filters'}
            </p>
            <p className="mt-1 text-xs text-[#5C4D56]">
              {transactions.length === 0
                ? 'Start recording daily sales and supplier receipts.'
                : 'Try adjusting your search query or clearing filters.'}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl border border-[#EFE3D4] bg-white px-4 py-2 text-xs font-semibold text-[#241920] hover:bg-[#FAF3EA] whitespace-nowrap"
                >
                  Reset Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenNew('income')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Record Entry</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-[#EFE3D4] bg-[#FAF3EA]/60 text-xs font-semibold text-[#5C4D56]">
                <tr>
                  <th className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-[#241920] whitespace-nowrap"
                    >
                      <span>Date</span>
                      <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-[#241920] whitespace-nowrap"
                    >
                      <span>Description</span>
                      <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('category')}
                      className="inline-flex items-center gap-1 hover:text-[#241920] whitespace-nowrap"
                    >
                      <span>Category</span>
                      <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center gap-1 hover:text-[#241920] whitespace-nowrap"
                    >
                      <span>Amount</span>
                      <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="w-[100px] px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EAE0]">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className="group transition-colors hover:bg-[#FFFBF5]"
                  >
                    <td
                      onClick={() => onEditTransaction(tx)}
                      className="cursor-pointer px-5 py-3 font-mono text-xs tabular-nums text-[#5C4D56] whitespace-nowrap"
                    >
                      {formatDateShort(tx.date)}
                    </td>
                    <td
                      onClick={() => onEditTransaction(tx)}
                      className="cursor-pointer px-4 py-3"
                    >
                      <p className="font-medium text-[#241920]">{tx.title}</p>
                      {(tx.reference || tx.notes) && (
                        <p className="mt-0.5 max-w-[300px] truncate text-xs text-[#7C6C75]">
                          {tx.reference ? `${tx.reference}${tx.notes ? ' · ' : ''}` : ''}
                          {tx.notes}
                        </p>
                      )}
                    </td>
                    <td
                      onClick={() => onEditTransaction(tx)}
                      className="cursor-pointer px-4 py-3 text-xs text-[#5C4D56] whitespace-nowrap"
                    >
                      {tx.categoryName}
                      <span className="mx-1.5 text-[#DECBB6]" aria-hidden="true">·</span>
                      <span className={tx.type === 'income' ? 'font-medium text-[#047857]' : 'font-medium text-[#BE123C]'}>
                        {tx.type === 'income' ? 'Income' : 'Expense'}
                      </span>
                    </td>
                    <td
                      onClick={() => onEditTransaction(tx)}
                      className="cursor-pointer px-4 py-3 text-xs text-[#7C6C75] whitespace-nowrap"
                    >
                      {getPaymentMethodLabel(tx.paymentMethod)}
                    </td>
                    <td
                      onClick={() => onEditTransaction(tx)}
                      className={`cursor-pointer px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#047857]' : 'text-[#BE123C]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'}
                      {formatMoney(tx.amountCents, currency)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {confirmDeleteId === tx.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteTransaction(tx.id);
                              setConfirmDeleteId(null);
                            }}
                            className="text-xs font-semibold text-[#BE123C] hover:underline"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs text-[#5C4D56] hover:text-[#241920]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Delete ${tx.title}`}
                          onClick={() => setConfirmDeleteId(tx.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#7C6C75] transition-colors hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
