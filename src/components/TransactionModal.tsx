import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  CHART_PALETTE_EXPENSE,
  CHART_PALETTE_INCOME,
  PAYMENT_METHODS,
  parseCurrencyToCents,
  SCHEMA_LIMITS,
  validateTransactionInput,
} from '../lib/validation';
import { getTodayISO } from '../lib/format';
import type {
  CategoryInput,
  CategoryRecord,
  CurrencyCode,
  EntryType,
  PaymentMethod,
  TransactionInput,
  TransactionRecord,
} from '../types/bakery';

interface TransactionModalProps {
  open: boolean;
  initialType?: EntryType;
  editing: TransactionRecord | null;
  categories: CategoryRecord[];
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (input: TransactionInput, editingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onQuickCreateCategory: (input: CategoryInput) => Promise<CategoryRecord>;
}

export function TransactionModal({
  open,
  initialType = 'income',
  editing,
  categories,
  currency,
  onClose,
  onSave,
  onDelete,
  onQuickCreateCategory,
}: TransactionModalProps) {
  const [type, setType] = useState<EntryType>(initialType);
  const [amountRaw, setAmountRaw] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const matchingCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    setAddingCategory(false);
    setNewCategoryName('');

    if (editing) {
      setType(editing.type);
      setAmountRaw((editing.amountCents / 100).toFixed(2));
      setTitle(editing.title);
      setCategoryId(editing.categoryId);
      setDate(editing.date);
      setPaymentMethod(editing.paymentMethod);
      setReference(editing.reference);
      setNotes(editing.notes);
    } else {
      setType(initialType);
      setAmountRaw('');
      setTitle('');
      const firstMatch = categories.find((c) => c.type === initialType);
      setCategoryId(firstMatch?.id ?? '');
      setDate(getTodayISO());
      setPaymentMethod(initialType === 'income' ? 'card' : 'transfer');
      setReference('');
      setNotes('');
    }
  }, [open, editing, initialType, categories]);

  const handleTypeChange = (nextType: EntryType) => {
    setType(nextType);
    setError(null);
    setAddingCategory(false);
    const matches = categories.filter((c) => c.type === nextType);
    if (!matches.some((c) => c.id === categoryId)) {
      setCategoryId(matches[0]?.id ?? '');
    }
  };

  const handleQuickAddCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setError('Enter a name for the new category.');
      return;
    }
    setCreatingCat(true);
    setError(null);
    try {
      const palette = type === 'income' ? CHART_PALETTE_INCOME : CHART_PALETTE_EXPENSE;
      const color = palette[matchingCategories.length % palette.length];
      const created = await onQuickCreateCategory({
        name: trimmed.slice(0, SCHEMA_LIMITS.categoryNameMax),
        type,
        monthlyBudgetCents: 0,
        color,
      });
      setCategoryId(created.id);
      setNewCategoryName('');
      setAddingCategory(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create category.');
    } finally {
      setCreatingCat(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const amountCents = parseCurrencyToCents(amountRaw);
    const selectedCategory = matchingCategories.find((c) => c.id === categoryId);
    const resolvedCategoryName =
      selectedCategory?.name ??
      (editing && editing.categoryId === categoryId ? editing.categoryName : '');

    const validationError = validateTransactionInput({
      title,
      amountCents,
      categoryId,
      categoryName: resolvedCategoryName,
      date,
      notes,
      reference,
      type,
    });

    if (validationError || amountCents === null) {
      setError(validationError ?? 'Enter a valid amount.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          type,
          amountCents,
          categoryId,
          categoryName: resolvedCategoryName,
          title: title.trim(),
          notes: notes.trim(),
          paymentMethod,
          date,
          reference: reference.trim(),
        },
        editing?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete(editing.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete entry.');
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#EFE3D4] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#EFE3D4] bg-[#FFFBF5] px-6 py-4">
          <h2 id="tx-modal-title" className="text-base font-semibold text-[#241920]">
            {editing ? 'Edit Ledger Entry' : 'Record Entry'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C4D56] transition-colors hover:bg-[#FAF3EA] hover:text-[#241920]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 px-6 py-5">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3EAE0] p-1">
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`rounded-lg py-2 text-sm font-semibold transition-all whitespace-nowrap ${
                type === 'income'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-[#5C4D56] hover:text-[#241920]'
              }`}
            >
              Income
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`rounded-lg py-2 text-sm font-semibold transition-all whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-[#E11D48] text-white shadow-xs'
                  : 'text-[#5C4D56] hover:text-[#241920]'
              }`}
            >
              Expense
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
                Amount ({currency === 'INR' ? '₹' : currency})
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amountRaw}
                onChange={(e) => setAmountRaw(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#241920] placeholder:text-[#A08F98] focus:border-[#BE123C] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
                Date
              </span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#241920] focus:border-[#BE123C] focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
              Description
            </span>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.titleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === 'income'
                  ? 'e.g., Saturday cake & puff counter sales'
                  : 'e.g., 50 kg bread flour & butter delivery'
              }
              className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] placeholder:text-[#A08F98] focus:border-[#BE123C] focus:outline-none"
            />
          </label>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#5C4D56]">Category</span>
              <button
                type="button"
                onClick={() => setAddingCategory((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#BE123C] hover:underline whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{addingCategory ? 'Cancel' : 'New category'}</span>
              </button>
            </div>

            {addingCategory ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.categoryNameMax}
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder={type === 'income' ? 'e.g., Catering' : 'e.g., Packaging'}
                  className="flex-1 rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleQuickAddCategory()}
                  disabled={creatingCat}
                  className="rounded-xl bg-[#BE123C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9F1239] disabled:opacity-60 whitespace-nowrap"
                >
                  {creatingCat ? 'Adding...' : 'Add'}
                </button>
              </div>
            ) : (
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
              >
                {matchingCategories.length === 0 && (
                  <option value="">Create a category first using + New category</option>
                )}
                {editing &&
                  editing.type === type &&
                  !matchingCategories.some((c) => c.id === editing.categoryId) && (
                    <option value={editing.categoryId}>{editing.categoryName} (archived)</option>
                  )}
                {matchingCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
                Payment Method
              </span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
                Reference (optional)
              </span>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.referenceMax}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="UPI-1042"
                className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 font-mono text-sm text-[#241920] placeholder:text-[#A08F98] focus:border-[#BE123C] focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
              Notes (optional)
            </span>
            <textarea
              rows={2}
              maxLength={SCHEMA_LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Supplier details, batch count, or receipt note."
              className="w-full resize-none rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] placeholder:text-[#A08F98] focus:border-[#BE123C] focus:outline-none"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-[#EFE3D4] pt-4">
            <div>
              {editing && (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDelete()}
                      disabled={saving}
                      className="rounded-xl bg-[#BE123C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#9F1239] disabled:opacity-60 whitespace-nowrap"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2 py-2 text-xs text-[#5C4D56] hover:text-[#241920] whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#BE123C] hover:bg-[#FFF1F2] whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl border border-[#EFE3D4] bg-white px-4 py-2 text-sm font-medium text-[#241920] transition-colors hover:bg-[#FAF3EA] whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || addingCategory}
                className="rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-5 py-2 text-sm font-semibold text-white transition-transform hover:brightness-105 disabled:opacity-60 whitespace-nowrap"
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Entry'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
