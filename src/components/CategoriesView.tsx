import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  CHART_PALETTE_EXPENSE,
  CHART_PALETTE_INCOME,
  parseCurrencyToCents,
  SCHEMA_LIMITS,
  validateCategoryInput,
} from '../lib/validation';
import { formatMoney, formatMonthLabel } from '../lib/format';
import type {
  CategoryInput,
  CategoryRecord,
  CurrencyCode,
  EntryType,
  TransactionRecord,
} from '../types/bakery';

interface CategoriesViewProps {
  categories: CategoryRecord[];
  transactions: TransactionRecord[];
  selectedMonth: string;
  currency: CurrencyCode;
  onCreate: (input: CategoryInput) => Promise<CategoryRecord>;
  onUpdate: (
    id: string,
    updates: { name: string; monthlyBudgetCents: number; color: string },
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function CategoriesView({
  categories,
  transactions,
  selectedMonth,
  currency,
  onCreate,
  onUpdate,
  onDelete,
}: CategoriesViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRecord | null>(null);
  const [type, setType] = useState<EntryType>('expense');
  const [name, setName] = useState('');
  const [budgetRaw, setBudgetRaw] = useState('0.00');
  const [color, setColor] = useState<string>(CHART_PALETTE_EXPENSE[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const monthlyTotalsByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (!tx.date.startsWith(selectedMonth)) continue;
      map.set(tx.categoryId, (map.get(tx.categoryId) ?? 0) + tx.amountCents);
    }
    return map;
  }, [transactions, selectedMonth]);

  const openNew = (defaultType: EntryType) => {
    setEditing(null);
    setType(defaultType);
    setName('');
    setBudgetRaw('0.00');
    setColor(
      defaultType === 'income' ? CHART_PALETTE_INCOME[0] : CHART_PALETTE_EXPENSE[0],
    );
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (cat: CategoryRecord) => {
    setEditing(cat);
    setType(cat.type);
    setName(cat.name);
    setBudgetRaw((cat.monthlyBudgetCents / 100).toFixed(2));
    setColor(cat.color);
    setError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const budgetCents = parseCurrencyToCents(budgetRaw) ?? 0;
    const validationErr = validateCategoryInput({
      name,
      monthlyBudgetCents: budgetCents,
      color,
    });
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await onUpdate(editing.id, {
          name: name.trim(),
          monthlyBudgetCents: budgetCents,
          color,
        });
      } else {
        await onCreate({
          name: name.trim(),
          type,
          monthlyBudgetCents: budgetCents,
          color,
        });
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  };

  const incomeCategories = categories.filter((c) => c.type === 'income');
  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const palette = type === 'income' ? CHART_PALETTE_INCOME : CHART_PALETTE_EXPENSE;

  const renderSection = (title: string, subtitle: string, items: CategoryRecord[], entryType: EntryType) => {
    const isIncome = entryType === 'income';
    return (
      <section className="overflow-hidden rounded-2xl border border-[#EFE3D4] bg-white shadow-xs">
        <div
          className={`flex items-center justify-between border-b border-[#EFE3D4] px-6 py-4 ${
            isIncome ? 'bg-gradient-to-r from-[#ECFDF5] to-white' : 'bg-gradient-to-r from-[#FFF1F2] to-white'
          }`}
        >
          <div>
            <h2 className={`text-sm font-semibold ${isIncome ? 'text-[#065F46]' : 'text-[#9F1239]'}`}>
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-[#7C6C75]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => openNew(entryType)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
              isIncome ? 'bg-[#059669] hover:bg-[#047857]' : 'bg-[#E11D48] hover:bg-[#BE123C]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#5C4D56]">
            No {entryType} categories created yet.
          </div>
        ) : (
          <div className="divide-y divide-[#F3EAE0]">
            {items.map((cat) => {
              const actual = monthlyTotalsByCategory.get(cat.id) ?? 0;
              const budget = cat.monthlyBudgetCents;
              const pct = budget > 0 ? (actual / budget) * 100 : null;
              const isOver = entryType === 'expense' && pct !== null && pct > 100;
              const isNear = entryType === 'expense' && pct !== null && pct >= 80 && pct <= 100;

              return (
                <div key={cat.id} className="px-6 py-4 transition-colors hover:bg-[#FFFBF5]/70">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-block h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-semibold text-[#241920]">
                          {cat.name}
                        </span>
                        {isOver && (
                          <span className="text-xs font-semibold text-[#BE123C]">· Over budget</span>
                        )}
                        {isNear && (
                          <span className="text-xs font-semibold text-[#B45309]">· Near limit</span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#5C4D56]">
                        <span className="font-mono font-medium tabular-nums">
                          {formatMoney(actual, currency)} this month
                        </span>
                        {budget > 0 ? (
                          <span className="font-mono tabular-nums text-[#7C6C75]">
                            {entryType === 'expense' ? 'Budget' : 'Target'}: {formatMoney(budget, currency)} ({pct?.toFixed(0)}%)
                          </span>
                        ) : (
                          <span className="text-[#7C6C75]">
                            No monthly {entryType === 'expense' ? 'budget' : 'target'} set
                          </span>
                        )}
                      </div>

                      {budget > 0 && (
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#FAF3EA]">
                          <div
                            className="h-2 rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.min(100, pct ?? 0)}%`,
                              backgroundColor: isOver
                                ? '#E11D48'
                                : isNear
                                  ? '#F59E0B'
                                  : cat.color,
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit ${cat.name}`}
                        onClick={() => openEdit(cat)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C4D56] hover:bg-[#FAF3EA] hover:text-[#241920]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {confirmDeleteId === cat.id ? (
                        <div className="inline-flex items-center gap-1.5 pl-1">
                          <button
                            type="button"
                            onClick={() => {
                              void onDelete(cat.id);
                              setConfirmDeleteId(null);
                            }}
                            className="text-xs font-semibold text-[#BE123C] hover:underline"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs text-[#5C4D56]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Delete ${cat.name}`}
                          onClick={() => setConfirmDeleteId(cat.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7C6C75] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#5C4D56]">
          Comparing actual ledger activity against monthly limits for{' '}
          <span className="font-semibold text-[#241920]">{formatMonthLabel(selectedMonth)}</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {renderSection(
          'Expense Categories',
          'Ingredient, labor, and overhead budgets',
          expenseCategories,
          'expense',
        )}
        {renderSection(
          'Income Categories',
          'Retail, wholesale, and custom cake targets',
          incomeCategories,
          'income',
        )}
      </div>

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setFormOpen(false);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#EFE3D4] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFE3D4] bg-[#FFFBF5] px-6 py-4">
              <h2 id="cat-modal-title" className="text-base font-semibold text-[#241920]">
                {editing ? 'Edit Category' : 'New Category'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setFormOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C4D56] hover:bg-[#FAF3EA]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 px-6 py-5">
              {!editing && (
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3EAE0] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setType('expense');
                      setColor(CHART_PALETTE_EXPENSE[0]);
                    }}
                    className={`rounded-lg py-2 text-xs font-semibold whitespace-nowrap ${
                      type === 'expense' ? 'bg-[#E11D48] text-white shadow-xs' : 'text-[#5C4D56]'
                    }`}
                  >
                    Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setType('income');
                      setColor(CHART_PALETTE_INCOME[0]);
                    }}
                    className={`rounded-lg py-2 text-xs font-semibold whitespace-nowrap ${
                      type === 'income' ? 'bg-[#059669] text-white shadow-xs' : 'text-[#5C4D56]'
                    }`}
                  >
                    Income
                  </button>
                </div>
              )}

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
                  Category Name
                </span>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.categoryNameMax}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={type === 'expense' ? 'e.g., Packaging & Boxes' : 'e.g., Custom Cakes'}
                  className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
                  Monthly {type === 'expense' ? 'Budget Cap' : 'Revenue Target'} ({currency})
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={budgetRaw}
                  onChange={(e) => setBudgetRaw(e.target.value)}
                  className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#241920] focus:border-[#BE123C] focus:outline-none"
                />
              </label>

              <div>
                <span className="mb-2 block text-xs font-semibold text-[#5C4D56]">
                  Chart Color
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {palette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Select color ${hex}`}
                      onClick={() => setColor(hex)}
                      className={`h-8 w-8 rounded-full transition-transform ${
                        color === hex ? 'scale-110 ring-2 ring-[#241920] ring-offset-2' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-[#EFE3D4] pt-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-[#EFE3D4] bg-white px-4 py-2 text-sm font-medium text-[#241920] hover:bg-[#FAF3EA] whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-5 py-2 text-sm font-semibold text-white hover:brightness-105 disabled:opacity-60 whitespace-nowrap"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
