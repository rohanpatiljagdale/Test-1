import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  formatCompactMoney,
  formatDateShort,
  formatMoney,
  formatMonthLabel,
  getPaymentMethodLabel,
  shiftMonthKey,
} from '../lib/format';
import { CHART_PALETTE_EXPENSE } from '../lib/validation';
import type {
  BakeryProfile,
  CategoryRecord,
  EntryType,
  TransactionRecord,
} from '../types/bakery';

const EMPTY_IMAGE = '/src/assets/images/bakery_ingredients_still_1798525192994.jpg';

interface OverviewViewProps {
  profile: BakeryProfile | null;
  transactions: TransactionRecord[];
  categories: CategoryRecord[];
  selectedMonth: string;
  onMonthChange: (next: string) => void;
  loading: boolean;
  onOpenNew: (type: EntryType) => void;
  onEditTransaction: (tx: TransactionRecord) => void;
  onViewAllTransactions: () => void;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

export function OverviewView({
  profile,
  transactions,
  categories,
  selectedMonth,
  onMonthChange,
  loading,
  onOpenNew,
  onEditTransaction,
  onViewAllTransactions,
  onSeedSampleData,
  seeding,
}: OverviewViewProps) {
  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [imgFailed, setImgFailed] = useState(false);

  const currency = profile?.currency ?? 'INR';

  const scopedTransactions = useMemo(() => {
    if (scope === 'all') return transactions;
    return transactions.filter((t) => t.date.startsWith(selectedMonth));
  }, [transactions, selectedMonth, scope]);

  const prevMonthKey = useMemo(() => shiftMonthKey(selectedMonth, -1), [selectedMonth]);

  const stats = useMemo(() => {
    let incomeCents = 0;
    let expenseCents = 0;
    for (const tx of scopedTransactions) {
      if (tx.type === 'income') incomeCents += tx.amountCents;
      else expenseCents += tx.amountCents;
    }
    const netCents = incomeCents - expenseCents;
    const marginPct = incomeCents > 0 ? (netCents / incomeCents) * 100 : null;

    let prevIncomeCents = 0;
    let prevExpenseCents = 0;
    if (scope === 'month') {
      for (const tx of transactions) {
        if (!tx.date.startsWith(prevMonthKey)) continue;
        if (tx.type === 'income') prevIncomeCents += tx.amountCents;
        else prevExpenseCents += tx.amountCents;
      }
    }

    const goalCents = profile?.monthlyGoalCents ?? 0;
    const goalPct = scope === 'month' && goalCents > 0 ? Math.min(100, (incomeCents / goalCents) * 100) : null;

    return {
      incomeCents,
      expenseCents,
      netCents,
      marginPct,
      prevIncomeCents,
      prevExpenseCents,
      goalCents,
      goalPct,
    };
  }, [scopedTransactions, transactions, prevMonthKey, scope, profile?.monthlyGoalCents]);

  const chartData = useMemo(() => {
    const months: string[] = [];
    for (let i = -5; i <= 0; i++) {
      months.push(shiftMonthKey(selectedMonth, i));
    }
    return months.map((key) => {
      let inc = 0;
      let exp = 0;
      for (const tx of transactions) {
        if (!tx.date.startsWith(key)) continue;
        if (tx.type === 'income') inc += tx.amountCents;
        else exp += tx.amountCents;
      }
      const [y, m] = key.split('-').map(Number);
      const label = new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short' });
      return {
        monthKey: key,
        month: label,
        income: inc / 100,
        expense: exp / 100,
      };
    });
  }, [transactions, selectedMonth]);

  const expenseBreakdown = useMemo(() => {
    const totals = new Map<string, { name: string; cents: number; color: string }>();
    const catColor = new Map<string, string>();
    for (const c of categories) {
      catColor.set(c.id, c.color);
    }

    let total = 0;
    let colorIdx = 0;
    for (const tx of scopedTransactions) {
      if (tx.type !== 'expense') continue;
      total += tx.amountCents;
      const existing = totals.get(tx.categoryId);
      if (existing) {
        existing.cents += tx.amountCents;
      } else {
        const assignedColor =
          catColor.get(tx.categoryId) ??
          CHART_PALETTE_EXPENSE[colorIdx % CHART_PALETTE_EXPENSE.length];
        colorIdx += 1;
        totals.set(tx.categoryId, {
          name: tx.categoryName,
          cents: tx.amountCents,
          color: assignedColor,
        });
      }
    }

    const rows = Array.from(totals.values()).sort((a, b) => b.cents - a.cents);
    return { total, rows };
  }, [scopedTransactions, categories]);

  const recentEntries = scopedTransactions.slice(0, 6);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-[124px] animate-pulse rounded-2xl border border-[#EFE3D4] bg-white" />
          ))}
        </div>
        <div className="h-[340px] animate-pulse rounded-2xl border border-[#EFE3D4] bg-white" />
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-[#EFE3D4] bg-white shadow-xs lg:grid-cols-12">
        <div className="flex flex-col justify-center bg-gradient-to-br from-[#FFFBF5] via-white to-[#FFF1F2]/60 p-8 lg:col-span-6 lg:p-10">
          <p className="text-xs font-semibold text-[#B45309]">Empty ledger</p>
          <h2 className="font-display mt-2 text-2xl font-semibold text-[#241920] sm:text-3xl [text-wrap:balance]">
            Start tracking your bakery cash flow in ₹
          </h2>
          <p className="mt-3 max-w-[44ch] text-sm leading-relaxed text-[#5C4D56]">
            Record your first counter sale or ingredient receipt to unlock vibrant profit cards, donut breakdowns, and six-month cash flow charts.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenNew('income')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-transform hover:brightness-105 whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Record First Entry</span>
            </button>
            {!profile?.hasSeeded && (
              <button
                type="button"
                onClick={() => void onSeedSampleData()}
                disabled={seeding}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-5 py-2.5 text-sm font-semibold text-[#92400E] transition-colors hover:bg-[#FEF3C7] disabled:opacity-60 whitespace-nowrap"
              >
                {seeding ? 'Loading Sample Data...' : 'Load Sample Rupee Data'}
              </button>
            )}
          </div>
          {!profile?.hasSeeded && (
            <p className="mt-3 text-xs text-[#7C6C75]">
              Adds 4 starter categories and 6 Indian bakery entries in ₹ you can edit or delete anytime.
            </p>
          )}
        </div>
        <div className="min-h-[260px] border-t border-[#EFE3D4] bg-[#FAF3EA] lg:col-span-6 lg:border-l lg:border-t-0">
          {!imgFailed ? (
            <img
              src={EMPTY_IMAGE}
              alt="Organic bread flour, cultured butter, wooden bench scraper, and brass kitchen scale on a pale stone table"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-8 text-sm text-[#5C4D56]">
              Crumb Ledger
            </div>
          )}
        </div>
      </div>
    );
  }

  const incomeDelta = stats.prevIncomeCents > 0
    ? ((stats.incomeCents - stats.prevIncomeCents) / stats.prevIncomeCents) * 100
    : null;
  const expenseDelta = stats.prevExpenseCents > 0
    ? ((stats.expenseCents - stats.prevExpenseCents) / stats.prevExpenseCents) * 100
    : null;

  return (
    <div className="space-y-6">
      {/* Period Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-xl bg-[#F3EAE0] p-1">
            <button
              type="button"
              onClick={() => setScope('month')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                scope === 'month' ? 'bg-white text-[#241920] shadow-xs' : 'text-[#5C4D56] hover:text-[#241920]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                scope === 'all' ? 'bg-white text-[#241920] shadow-xs' : 'text-[#5C4D56] hover:text-[#241920]'
              }`}
            >
              All Time
            </button>
          </div>

          {scope === 'month' && (
            <div className="inline-flex items-center rounded-xl border border-[#EFE3D4] bg-white shadow-xs">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => onMonthChange(shiftMonthKey(selectedMonth, -1))}
                className="flex h-9 w-9 items-center justify-center rounded-l-xl text-[#5C4D56] transition-colors hover:bg-[#FAF3EA] hover:text-[#241920]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[136px] px-2 text-center text-xs font-semibold text-[#241920] whitespace-nowrap">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => onMonthChange(shiftMonthKey(selectedMonth, 1))}
                className="flex h-9 w-9 items-center justify-center rounded-r-xl text-[#5C4D56] transition-colors hover:bg-[#FAF3EA] hover:text-[#241920]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenNew('expense')}
            className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2 text-xs font-semibold text-[#BE123C] transition-colors hover:bg-[#FFE4E6] whitespace-nowrap"
          >
            + Expense
          </button>
          <button
            type="button"
            onClick={() => onOpenNew('income')}
            className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2 text-xs font-semibold text-[#047857] transition-colors hover:bg-[#D1FAE5] whitespace-nowrap"
          >
            + Income
          </button>
        </div>
      </div>

      {/* 4-Column Vibrant KPI Cards */}
      <section aria-label="Financial summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#A7F3D0] bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5]/70 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#065F46]">Total Income</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#059669] text-white">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-[#047857]">
            {formatMoney(stats.incomeCents, currency)}
          </p>
          <p className="mt-1.5 text-xs text-[#065F46]/80 tabular-nums">
            {scope === 'month' && incomeDelta !== null
              ? `${incomeDelta >= 0 ? '+' : '−'}${Math.abs(incomeDelta).toFixed(1)}% vs prior month`
              : `${scopedTransactions.filter((t) => t.type === 'income').length} income entries`}
          </p>
        </div>

        <div className="rounded-2xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] to-[#FFE4E6]/75 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#9F1239]">Total Expenses</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E11D48] text-white">
              <TrendingDown className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-[#BE123C]">
            {formatMoney(stats.expenseCents, currency)}
          </p>
          <p className="mt-1.5 text-xs text-[#9F1239]/80 tabular-nums">
            {scope === 'month' && expenseDelta !== null
              ? `${expenseDelta >= 0 ? '+' : '−'}${Math.abs(expenseDelta).toFixed(1)}% vs prior month`
              : `${scopedTransactions.filter((t) => t.type === 'expense').length} expense entries`}
          </p>
        </div>

        <div className="rounded-2xl border border-[#FDE68A] bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7]/80 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#92400E]">Net Profit</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D97706] text-white">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p
            className={`mt-3 font-mono text-2xl font-semibold tabular-nums ${
              stats.netCents >= 0 ? 'text-[#78350F]' : 'text-[#BE123C]'
            }`}
          >
            {formatMoney(stats.netCents, currency, true)}
          </p>
          <p className="mt-1.5 text-xs text-[#92400E]/85">
            {stats.netCents >= 0 ? 'Profitable period' : 'Operating deficit'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#EEF2FF] to-[#E0E7FF]/80 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#3730A3]">
              {stats.goalPct !== null ? 'Margin & Goal' : 'Profit Margin'}
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5] text-white">
              <Target className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-[#312E81]">
            {stats.marginPct !== null ? `${stats.marginPct.toFixed(1)}%` : '—'}
          </p>
          {stats.goalPct !== null ? (
            <div className="mt-2">
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/80">
                <div
                  className="h-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] transition-all duration-300"
                  style={{ width: `${stats.goalPct}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-[#3730A3]/85 tabular-nums">
                {stats.goalPct.toFixed(0)}% of {formatCompactMoney(stats.goalCents, currency)} goal
              </p>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-[#3730A3]/85">Net share of revenue</p>
          )}
        </div>
      </section>

      {/* Chart + Expense Donut Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#EFE3D4] bg-white p-6 shadow-xs lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#241920]">
                Six-Month Income vs Expenses
              </h2>
              <p className="mt-0.5 text-xs text-[#7C6C75]">
                Grouped cash flow ending {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-[#5C4D56]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#059669]" aria-hidden="true" />
                <span>Income</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#E11D48]" aria-hidden="true" />
                <span>Expenses</span>
              </span>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 4, left: 4, bottom: 0 }}
                barGap={6}
              >
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" />
                    <stop offset="100%" stopColor="#047857" />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FB7185" />
                    <stop offset="100%" stopColor="#BE123C" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#F3EAE0" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#5C4D56', fontSize: 12 }}
                  axisLine={{ stroke: '#EFE3D4' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#7C6C75', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                  tickFormatter={(val: number) => formatCompactMoney(val * 100, currency)}
                />
                <Tooltip
                  cursor={{ fill: '#FFFBF5' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #EFE3D4',
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono, monospace',
                    boxShadow: '0 4px 12px rgba(36, 25, 32, 0.08)',
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    const num = typeof value === 'number' ? value : Number(value ?? 0);
                    return [
                      formatMoney(Math.round(num * 100), currency),
                      name === 'income' ? 'Income' : 'Expenses',
                    ];
                  }}
                />
                <Bar dataKey="income" name="income" fill="url(#incomeGrad)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expense" name="expense" fill="url(#expenseGrad)" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="flex flex-col rounded-2xl border border-[#EFE3D4] bg-white p-6 shadow-xs lg:col-span-5">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-[#241920]">Expense Breakdown</h2>
            <p className="mt-0.5 text-xs text-[#7C6C75]">
              {scope === 'month' ? formatMonthLabel(selectedMonth) : 'All recorded periods'}
            </p>
          </div>

          {expenseBreakdown.rows.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <p className="text-sm text-[#5C4D56]">No expenses in this period.</p>
              <button
                type="button"
                onClick={() => onOpenNew('expense')}
                className="mt-3 text-xs font-semibold text-[#BE123C] underline underline-offset-4 hover:text-[#9F1239]"
              >
                Log an expense
              </button>
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-1 items-center gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown.rows}
                      dataKey="cents"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {expenseBreakdown.rows.map((row) => (
                        <Cell key={row.name} fill={row.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #EFE3D4',
                        borderRadius: '12px',
                        fontSize: '12px',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                      formatter={(val: unknown) =>
                        formatMoney(typeof val === 'number' ? val : Number(val ?? 0), currency)
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-3">
                {expenseBreakdown.rows.slice(0, 5).map((row) => {
                  const share = expenseBreakdown.total > 0 ? (row.cents / expenseBreakdown.total) * 100 : 0;
                  return (
                    <div key={row.name}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[#241920]">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: row.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{row.name}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[#5C4D56] shrink-0">
                          {share.toFixed(0)}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#FAF3EA]">
                        <div
                          className="h-1.5 rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(4, share)}%`,
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Recent Entries Table */}
      <section className="overflow-hidden rounded-2xl border border-[#EFE3D4] bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-[#EFE3D4] px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[#241920]">Recent Entries</h2>
            <p className="mt-0.5 text-xs text-[#7C6C75]">
              Click any row to edit details or remove it.
            </p>
          </div>
          <button
            type="button"
            onClick={onViewAllTransactions}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#BE123C] transition-colors hover:text-[#9F1239] whitespace-nowrap shrink-0"
          >
            <span>View Full Ledger</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-[#5C4D56]">
              No entries recorded for {formatMonthLabel(selectedMonth)}.
            </p>
            <button
              type="button"
              onClick={() => onOpenNew('income')}
              className="mt-3 text-xs font-semibold text-[#BE123C] underline underline-offset-4 hover:text-[#9F1239]"
            >
              Add entry for this month
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-[#EFE3D4] bg-[#FAF3EA]/60 text-xs font-semibold text-[#5C4D56]">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EAE0]">
                {recentEntries.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => onEditTransaction(tx)}
                    className="cursor-pointer transition-colors hover:bg-[#FFFBF5]"
                  >
                    <td className="px-6 py-3 font-mono text-xs tabular-nums text-[#5C4D56] whitespace-nowrap">
                      {formatDateShort(tx.date)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-[#241920]">{tx.title}</span>
                      {tx.reference && (
                        <span className="ml-2 font-mono text-xs text-[#7C6C75]">
                          {tx.reference}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5C4D56] whitespace-nowrap">
                      {tx.categoryName}
                      <span className="mx-1.5 text-[#DECBB6]" aria-hidden="true">·</span>
                      <span className={tx.type === 'income' ? 'font-medium text-[#047857]' : 'font-medium text-[#BE123C]'}>
                        {tx.type === 'income' ? 'Income' : 'Expense'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#7C6C75] whitespace-nowrap">
                      {getPaymentMethodLabel(tx.paymentMethod)}
                    </td>
                    <td
                      className={`px-6 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#047857]' : 'text-[#BE123C]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'}
                      {formatMoney(tx.amountCents, currency)}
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
